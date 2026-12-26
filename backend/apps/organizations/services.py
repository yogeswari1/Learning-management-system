"""Domain services for Team Plan seats, invitations, course access, and lifecycle."""

from __future__ import annotations

import calendar
import hashlib
import logging
import secrets
from datetime import timedelta

from django.conf import settings
from django.core.mail import EmailMultiAlternatives
from django.db import transaction
from django.template.loader import render_to_string
from django.utils import timezone
from rest_framework.exceptions import PermissionDenied, ValidationError

from apps.enrollments.models import Enrollment as LegacyEnrollment
from apps.lms.models import Course, CourseEnrollment

from .models import (
    Organization,
    OrganizationMembership,
    TeamCourseAssignment,
    TeamInvitation,
    TeamSubscription,
    TeamSubscriptionPayment,
)
from .permissions import can_manage_role, get_user_org_role

logger = logging.getLogger(__name__)


def add_months(value, months: int):
    """Calendar-aware month addition preserving end-of-month clamping."""
    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    last_day = calendar.monthrange(year, month)[1]
    return value.replace(
        year=year,
        month=month,
        day=min(value.day, last_day),
    )


def get_team_period_end(started_at, billing_interval: str):
    """Calculate Team Plan period end using calendar-aware arithmetic."""
    if billing_interval == TeamSubscription.BillingInterval.MONTHLY:
        return add_months(started_at, 1)
    if billing_interval == TeamSubscription.BillingInterval.YEARLY:
        return add_months(started_at, 12)
    raise ValidationError("Unsupported subscription billing interval.")


def get_latest_subscription(organization: Organization) -> TeamSubscription | None:
    """Return the active subscription if valid, otherwise the latest subscription."""
    now = timezone.now()
    active = (
        organization.team_subscriptions.filter(status=TeamSubscription.Status.ACTIVE)
        .order_by("-created_at")
        .first()
    )
    if active is not None:
        if active.current_period_end and active.current_period_end <= now:
            active.status = TeamSubscription.Status.EXPIRED
            active.save(update_fields=["status", "updated_at"])
        else:
            return active

    return organization.team_subscriptions.order_by("-created_at").first()


def get_active_subscription(organization: Organization) -> TeamSubscription | None:
    """Return an active, non-expired TeamSubscription for the organization."""
    now = timezone.now()
    sub = (
        organization.team_subscriptions.filter(status=TeamSubscription.Status.ACTIVE)
        .order_by("-created_at")
        .first()
    )
    if sub is None:
        return None
    if sub.current_period_end and sub.current_period_end <= now:
        sub.status = TeamSubscription.Status.EXPIRED
        sub.save(update_fields=["status", "updated_at"])
        return None
    return sub


def is_subscription_currently_active(subscription: TeamSubscription | None) -> bool:
    """Check whether a subscription is currently active and unexpired."""
    if subscription is None:
        return False
    if subscription.status != TeamSubscription.Status.ACTIVE:
        return False
    if subscription.current_period_end and subscription.current_period_end <= timezone.now():
        return False
    return True


def expire_stale_invitations(organization: Organization | None = None) -> int:
    """Mark overdue pending invitations as expired (idempotent)."""
    qs = TeamInvitation.objects.filter(
        status=TeamInvitation.Status.PENDING,
        expires_at__lte=timezone.now(),
    )
    if organization is not None:
        qs = qs.filter(organization=organization)
    return qs.update(
        status=TeamInvitation.Status.EXPIRED,
        updated_at=timezone.now(),
    )


def get_seat_summary(organization: Organization) -> dict:
    """Compute authoritative seat utilization metrics for an organization."""
    expire_stale_invitations(organization)
    subscription = get_latest_subscription(organization)

    total_seats = subscription.seat_count if subscription else 0
    active_members = organization.memberships.filter(
        status=OrganizationMembership.Status.ACTIVE
    ).count()
    pending_invitations = organization.team_invitations.filter(
        status=TeamInvitation.Status.PENDING,
        expires_at__gt=timezone.now(),
    ).count()
    reserved_seats = active_members + pending_invitations
    available_seats = max(total_seats - reserved_seats, 0)
    utilization_percent = (
        round(min((reserved_seats / total_seats) * 100, 100.0), 1)
        if total_seats > 0
        else 0.0
    )

    return {
        "total_seats": total_seats,
        "active_members": active_members,
        "pending_invitations": pending_invitations,
        "reserved_seats": reserved_seats,
        "available_seats": available_seats,
        "utilization_percent": utilization_percent,
        "subscription_status": subscription.status if subscription else None,
        "is_subscription_active": is_subscription_currently_active(subscription),
    }


def generate_invitation_token() -> tuple[str, str]:
    """Generate a cryptographically secure token and return (raw_token, sha256_hash)."""
    raw = secrets.token_urlsafe(32)
    return raw, hash_invitation_token(raw)


def hash_invitation_token(raw_token: str) -> str:
    """Hash a raw invitation token using SHA-256."""
    return hashlib.sha256(raw_token.strip().encode("utf-8")).hexdigest()


def get_invitation_expiry_days() -> int:
    return max(int(getattr(settings, "TEAM_INVITATION_EXPIRY_DAYS", 7)), 1)


def build_invitation_url(raw_token: str) -> str:
    frontend_url = getattr(settings, "FRONTEND_URL", "http://localhost:5173").rstrip("/")
    return f"{frontend_url}/learn/team-invitations/accept/{raw_token}"


def is_smtp_email_configured() -> bool:
    """Return True only when a real non-console email backend is configured."""
    backend = getattr(settings, "EMAIL_BACKEND", "")
    if backend in {
        "django.core.mail.backends.console.EmailBackend",
        "django.core.mail.backends.locmem.EmailBackend",
        "django.core.mail.backends.dummy.EmailBackend",
    }:
        return False
    if backend == "django.core.mail.backends.smtp.EmailBackend":
        return bool(getattr(settings, "EMAIL_HOST", "").strip())
    return bool(backend)


def mask_email(email: str) -> str:
    """Partially mask an email address for public invitation metadata."""
    email = (email or "").strip()
    if "@" not in email:
        return "***"
    local, domain = email.split("@", 1)
    if len(local) <= 2:
        masked_local = local[0] + "*" if local else "*"
    else:
        masked_local = f"{local[0]}{'*' * min(len(local) - 2, 4)}{local[-1]}"
    return f"{masked_local}@{domain}"


def send_team_invitation_email(
    invitation: TeamInvitation,
    raw_token: str,
) -> dict:
    """Attempt to deliver an invitation email and report delivery status honestly."""
    invite_url = build_invitation_url(raw_token)
    smtp_configured = is_smtp_email_configured()

    if not smtp_configured:
        return {
            "email_sent": False,
            "email_configured": False,
            "email_message": (
                "Email delivery is not configured in this environment "
                "(SMTP settings missing). Share the invitation link manually "
                "or configure EMAIL_HOST, EMAIL_PORT, EMAIL_HOST_USER, "
                "EMAIL_HOST_PASSWORD, and DEFAULT_FROM_EMAIL."
            ),
            "invite_url": invite_url,
        }

    context = {
        "organization_name": invitation.organization.name,
        "role_label": invitation.get_role_display(),
        "invited_by_name": (
            invitation.invited_by.full_name
            if invitation.invited_by and invitation.invited_by.full_name
            else (invitation.invited_by.email if invitation.invited_by else "Your team admin")
        ),
        "invited_email": invitation.email,
        "invite_url": invite_url,
        "expires_at": invitation.expires_at,
        "expiry_days": get_invitation_expiry_days(),
    }

    subject = f"You're invited to join {invitation.organization.name} on HRX Learning"
    text_body = render_to_string(
        "organizations/emails/team_invitation.txt",
        context,
    )
    html_body = render_to_string(
        "organizations/emails/team_invitation.html",
        context,
    )

    try:
        message = EmailMultiAlternatives(
            subject=subject,
            body=text_body,
            from_email=getattr(settings, "DEFAULT_FROM_EMAIL", "noreply@hrxlearning.local"),
            to=[invitation.email],
        )
        message.attach_alternative(html_body, "text/html")
        sent_count = message.send(fail_silently=False)
        if sent_count > 0:
            return {
                "email_sent": True,
                "email_configured": True,
                "email_message": f"Invitation email sent to {invitation.email}.",
                "invite_url": None,
            }
        return {
            "email_sent": False,
            "email_configured": True,
            "email_message": "Email server accepted the request but reported zero messages sent.",
            "invite_url": invite_url,
        }
    except Exception:
        logger.exception("Failed to send team invitation email to %s", invitation.email)
        return {
            "email_sent": False,
            "email_configured": True,
            "email_message": (
                "Invitation was created, but email delivery failed. "
                "Verify SMTP configuration and try resending."
            ),
            "invite_url": invite_url,
        }


def create_team_invitation(
    *,
    organization: Organization,
    actor,
    email: str,
    role: str,
) -> tuple[TeamInvitation, dict]:
    """Create a pending TeamInvitation with transaction-safe seat reservation."""
    normalized_email = email.strip().lower()
    actor_role = get_user_org_role(actor, organization)

    if role == OrganizationMembership.Role.OWNER:
        raise ValidationError({"role": "Owner role cannot be assigned through invitations."})

    if not can_manage_role(actor_role, role):
        raise PermissionDenied("You do not have permission to invite users with this role.")

    with transaction.atomic():
        org = Organization.objects.select_for_update().get(pk=organization.pk)
        subscription = (
            org.team_subscriptions.select_for_update()
            .filter(status=TeamSubscription.Status.ACTIVE)
            .order_by("-created_at")
            .first()
        )

        if subscription is None or not is_subscription_currently_active(subscription):
            raise ValidationError(
                {"detail": "An active Team Plan subscription is required to invite members."}
            )

        expire_stale_invitations(org)

        if org.memberships.filter(
            email__iexact=normalized_email,
            status=OrganizationMembership.Status.ACTIVE,
        ).exists():
            raise ValidationError(
                {"email": "This email already belongs to an active organization member."}
            )

        if org.team_invitations.filter(
            email__iexact=normalized_email,
            status=TeamInvitation.Status.PENDING,
            expires_at__gt=timezone.now(),
        ).exists():
            raise ValidationError(
                {"email": "A pending invitation already exists for this email address."}
            )

        active_members = org.memberships.filter(
            status=OrganizationMembership.Status.ACTIVE
        ).count()
        pending_invitations = org.team_invitations.filter(
            status=TeamInvitation.Status.PENDING,
            expires_at__gt=timezone.now(),
        ).count()

        if active_members + pending_invitations >= subscription.seat_count:
            raise ValidationError(
                {
                    "detail": (
                        f"All {subscription.seat_count} seats are currently occupied or reserved "
                        f"({active_members} active, {pending_invitations} pending). "
                        "Remove a member or cancel a pending invitation first."
                    )
                }
            )

        raw_token, token_hash = generate_invitation_token()
        now = timezone.now()
        expires_at = now + timedelta(days=get_invitation_expiry_days())

        invitation = TeamInvitation.objects.create(
            organization=org,
            email=normalized_email,
            role=role,
            token_hash=token_hash,
            invited_by=actor,
            status=TeamInvitation.Status.PENDING,
            expires_at=expires_at,
            last_sent_at=now,
            send_count=1,
        )

    delivery = send_team_invitation_email(invitation, raw_token)
    return invitation, delivery


def resend_team_invitation(
    *,
    organization: Organization,
    invitation_id,
    actor,
) -> tuple[TeamInvitation, dict]:
    """Rotate token and expiry for a pending invitation and attempt re-delivery."""
    actor_role = get_user_org_role(actor, organization)

    with transaction.atomic():
        org = Organization.objects.select_for_update().get(pk=organization.pk)
        subscription = (
            org.team_subscriptions.select_for_update()
            .filter(status=TeamSubscription.Status.ACTIVE)
            .order_by("-created_at")
            .first()
        )
        if subscription is None or not is_subscription_currently_active(subscription):
            raise ValidationError(
                {"detail": "An active Team Plan subscription is required to resend invitations."}
            )

        invitation = (
            TeamInvitation.objects.select_for_update()
            .filter(pk=invitation_id, organization=org)
            .first()
        )
        if invitation is None:
            raise ValidationError({"detail": "Invitation not found."})

        if not can_manage_role(actor_role, invitation.role):
            raise PermissionDenied("You do not have permission to resend this invitation.")

        if invitation.status == TeamInvitation.Status.ACCEPTED:
            raise ValidationError({"detail": "This invitation has already been accepted."})
        if invitation.status == TeamInvitation.Status.CANCELLED:
            raise ValidationError({"detail": "Cancelled invitations cannot be resent."})

        if org.memberships.filter(
            email__iexact=invitation.email,
            status=OrganizationMembership.Status.ACTIVE,
        ).exists():
            raise ValidationError(
                {"detail": "This user is already an active member of your organization."}
            )

        # If previously expired or declined, re-check seat availability before reserving again.
        if invitation.status != TeamInvitation.Status.PENDING:
            active_members = org.memberships.filter(
                status=OrganizationMembership.Status.ACTIVE
            ).count()
            pending_invitations = org.team_invitations.filter(
                status=TeamInvitation.Status.PENDING,
                expires_at__gt=timezone.now(),
            ).count()
            if active_members + pending_invitations >= subscription.seat_count:
                raise ValidationError(
                    {"detail": "No available seats remaining to resend this invitation."}
                )

        raw_token, token_hash = generate_invitation_token()
        now = timezone.now()
        invitation.token_hash = token_hash
        invitation.status = TeamInvitation.Status.PENDING
        invitation.expires_at = now + timedelta(days=get_invitation_expiry_days())
        invitation.last_sent_at = now
        invitation.send_count += 1
        invitation.save(
            update_fields=[
                "token_hash",
                "status",
                "expires_at",
                "last_sent_at",
                "send_count",
                "updated_at",
            ]
        )

    delivery = send_team_invitation_email(invitation, raw_token)
    return invitation, delivery


def cancel_team_invitation(
    *,
    organization: Organization,
    invitation_id,
    actor,
) -> TeamInvitation:
    """Cancel a pending invitation, immediately releasing its reserved seat."""
    actor_role = get_user_org_role(actor, organization)

    with transaction.atomic():
        invitation = (
            TeamInvitation.objects.select_for_update()
            .filter(pk=invitation_id, organization=organization)
            .first()
        )
        if invitation is None:
            raise ValidationError({"detail": "Invitation not found."})

        if not can_manage_role(actor_role, invitation.role):
            raise PermissionDenied("You do not have permission to cancel this invitation.")

        if invitation.status != TeamInvitation.Status.PENDING:
            raise ValidationError({"detail": "Only pending invitations can be cancelled."})

        invitation.status = TeamInvitation.Status.CANCELLED
        invitation.cancelled_at = timezone.now()
        invitation.save(update_fields=["status", "cancelled_at", "updated_at"])
        return invitation


def get_invitation_by_raw_token(raw_token: str) -> TeamInvitation | None:
    """Look up a TeamInvitation by hashing the provided raw token."""
    if not raw_token or not raw_token.strip():
        return None
    token_hash = hash_invitation_token(raw_token)
    return (
        TeamInvitation.objects.select_related("organization")
        .filter(token_hash=token_hash)
        .first()
    )


def accept_team_invitation(*, raw_token: str, user) -> OrganizationMembership:
    """Atomically accept a single-use invitation and activate membership."""
    token_hash = hash_invitation_token(raw_token)

    with transaction.atomic():
        invitation = (
            TeamInvitation.objects.select_for_update()
            .select_related("organization")
            .filter(token_hash=token_hash)
            .first()
        )
        if invitation is None:
            raise ValidationError({"detail": "This invitation link is invalid."})

        org = Organization.objects.select_for_update().get(pk=invitation.organization_id)
        now = timezone.now()

        if invitation.status == TeamInvitation.Status.ACCEPTED:
            raise ValidationError({"detail": "This invitation has already been accepted."})
        if invitation.status == TeamInvitation.Status.CANCELLED:
            raise ValidationError({"detail": "This invitation has been cancelled."})
        if invitation.status == TeamInvitation.Status.DECLINED:
            raise ValidationError({"detail": "This invitation has already been declined."})
        if invitation.status == TeamInvitation.Status.EXPIRED or invitation.expires_at <= now:
            if invitation.status == TeamInvitation.Status.PENDING:
                invitation.status = TeamInvitation.Status.EXPIRED
                invitation.save(update_fields=["status", "updated_at"])
            raise ValidationError({"detail": "This invitation has expired."})

        if user.email.strip().lower() != invitation.email.strip().lower():
            raise PermissionDenied(
                "This invitation was sent to a different email address. "
                "Please sign in with the invited email account."
            )

        subscription = (
            org.team_subscriptions.select_for_update()
            .filter(status=TeamSubscription.Status.ACTIVE)
            .order_by("-created_at")
            .first()
        )
        if subscription is None or not is_subscription_currently_active(subscription):
            raise ValidationError(
                {"detail": "This organization's Team Plan subscription is not currently active."}
            )

        # Ensure an existing active membership is never duplicated.
        existing = (
            OrganizationMembership.objects.select_for_update(of=("self",))
            .filter(organization=org, email__iexact=invitation.email)
            .first()
        )
        if existing and existing.status == OrganizationMembership.Status.ACTIVE:
            raise ValidationError(
                {"detail": "You are already an active member of this organization."}
            )

        # The pending invitation itself already reserves this seat; double-check total active < seat_count.
        active_members = org.memberships.filter(
            status=OrganizationMembership.Status.ACTIVE
        ).count()
        if active_members >= subscription.seat_count:
            raise ValidationError(
                {"detail": "This organization currently has no available seats."}
            )

        if existing:
            existing.user = user
            existing.role = invitation.role
            existing.status = OrganizationMembership.Status.ACTIVE
            existing.joined_at = now
            existing.save(update_fields=["user", "role", "status", "joined_at", "updated_at"])
            membership = existing
        else:
            membership = OrganizationMembership.objects.create(
                organization=org,
                user=user,
                email=invitation.email.strip().lower(),
                role=invitation.role,
                status=OrganizationMembership.Status.ACTIVE,
                joined_at=now,
            )

        invitation.status = TeamInvitation.Status.ACCEPTED
        invitation.accepted_at = now
        invitation.accepted_by = user
        invitation.save(update_fields=["status", "accepted_at", "accepted_by", "updated_at"])
        return membership


def decline_team_invitation(*, raw_token: str, user) -> TeamInvitation:
    """Decline a pending invitation and release its reserved seat."""
    token_hash = hash_invitation_token(raw_token)

    with transaction.atomic():
        invitation = (
            TeamInvitation.objects.select_for_update()
            .filter(token_hash=token_hash)
            .first()
        )
        if invitation is None:
            raise ValidationError({"detail": "This invitation link is invalid."})

        now = timezone.now()
        if invitation.status == TeamInvitation.Status.EXPIRED or invitation.expires_at <= now:
            if invitation.status == TeamInvitation.Status.PENDING:
                invitation.status = TeamInvitation.Status.EXPIRED
                invitation.save(update_fields=["status", "updated_at"])
            raise ValidationError({"detail": "This invitation has expired."})

        if invitation.status != TeamInvitation.Status.PENDING:
            raise ValidationError({"detail": f"This invitation is already {invitation.status}."})

        if user.email.strip().lower() != invitation.email.strip().lower():
            raise PermissionDenied(
                "This invitation was sent to a different email address."
            )

        invitation.status = TeamInvitation.Status.DECLINED
        invitation.declined_at = now
        invitation.save(update_fields=["status", "declined_at", "updated_at"])
        return invitation


def _revoke_team_assignment_and_enrollment(
    assignment: TeamCourseAssignment,
    actor,
    now,
) -> None:
    """Revoke a team assignment and cancel ONLY team-sourced enrollments."""
    assignment.status = TeamCourseAssignment.Status.REVOKED
    assignment.revoked_at = now
    assignment.revoked_by = actor
    assignment.save(update_fields=["status", "revoked_at", "revoked_by", "updated_at"])

    enrollment = assignment.enrollment
    if enrollment is None:
        return

    # Never touch individual course purchases or legacy enrollments.
    if enrollment.access_source != CourseEnrollment.AccessSource.TEAM:
        return

    has_other_active_team_access = TeamCourseAssignment.objects.filter(
        course_id=assignment.course_id,
        membership__user_id=assignment.membership.user_id,
        membership__status=OrganizationMembership.Status.ACTIVE,
        organization__status=Organization.Status.ACTIVE,
        team_subscription__status=TeamSubscription.Status.ACTIVE,
        status=TeamCourseAssignment.Status.ACTIVE,
    ).exclude(pk=assignment.pk).exists()

    if not has_other_active_team_access and enrollment.status != CourseEnrollment.Status.CANCELLED:
        enrollment.status = CourseEnrollment.Status.CANCELLED
        enrollment.save(update_fields=["status", "updated_at"])


def remove_organization_member(
    *,
    organization: Organization,
    membership_id,
    actor,
) -> OrganizationMembership:
    """Remove an active member, release their seat, and revoke team course access."""
    actor_role = get_user_org_role(actor, organization)

    with transaction.atomic():
        org = Organization.objects.select_for_update().get(pk=organization.pk)
        membership = (
            OrganizationMembership.objects.select_for_update(of=("self",))
            .filter(pk=membership_id, organization=org)
            .first()
        )
        if membership is None:
            raise ValidationError({"detail": "Member not found."})

        if membership.status != OrganizationMembership.Status.ACTIVE:
            raise ValidationError({"detail": "This member is not currently active."})

        if membership.role == OrganizationMembership.Role.OWNER:
            active_owners = org.memberships.filter(
                role=OrganizationMembership.Role.OWNER,
                status=OrganizationMembership.Status.ACTIVE,
            ).count()
            if active_owners <= 1:
                raise ValidationError(
                    {"detail": "The organization owner cannot be removed while they are the only owner."}
                )
            raise PermissionDenied("Organization owners cannot be removed through this endpoint.")

        if not can_manage_role(actor_role, membership.role):
            raise PermissionDenied("You do not have permission to remove this member.")

        now = timezone.now()
        membership.status = OrganizationMembership.Status.REMOVED
        membership.save(update_fields=["status", "updated_at"])

        active_assignments = TeamCourseAssignment.objects.select_for_update(of=("self",)).select_related(
            "enrollment", "membership"
        ).filter(
            organization=org,
            membership=membership,
            status=TeamCourseAssignment.Status.ACTIVE,
        )
        for assignment in active_assignments:
            _revoke_team_assignment_and_enrollment(assignment, actor, now)

        return membership


def assign_course_to_member(
    *,
    organization: Organization,
    membership_id,
    course_id,
    actor,
) -> TeamCourseAssignment:
    """Assign an eligible published LMS course to an active organization member."""
    with transaction.atomic():
        org = Organization.objects.select_for_update().get(pk=organization.pk)
        subscription = (
            org.team_subscriptions.select_for_update()
            .filter(status=TeamSubscription.Status.ACTIVE)
            .order_by("-created_at")
            .first()
        )
        if subscription is None or not is_subscription_currently_active(subscription):
            raise ValidationError(
                {"detail": "An active Team Plan subscription is required to assign courses."}
            )

        membership = (
            OrganizationMembership.objects.select_for_update(of=("self",))
            .select_related("user")
            .filter(
                pk=membership_id,
                organization=org,
                status=OrganizationMembership.Status.ACTIVE,
            )
            .first()
        )
        if membership is None or membership.user is None:
            raise ValidationError(
                {"membership_id": "Selected member is not an active organization member."}
            )

        course = Course.objects.filter(
            pk=course_id,
            status=Course.Status.PUBLISHED,
            is_subscription_eligible=True,
        ).first()
        if course is None:
            raise ValidationError(
                {"course_id": "Selected course is not published or eligible for Team Plan assignment."}
            )

        if TeamCourseAssignment.objects.filter(
            organization=org,
            membership=membership,
            course=course,
            status=TeamCourseAssignment.Status.ACTIVE,
        ).exists():
            raise ValidationError(
                {"detail": "This course is already assigned to the selected member."}
            )

        user = membership.user
        # Check for existing individual purchase in LMS or legacy enrollments first.
        existing_enrollment = CourseEnrollment.objects.filter(
            course=course,
            learner_email__iexact=user.email,
        ).first()

        has_legacy_individual = LegacyEnrollment.objects.filter(
            course_id=course.id,
            learner=user,
            status__in=[
                LegacyEnrollment.Status.ACTIVE,
                LegacyEnrollment.Status.COMPLETED,
            ],
        ).exists()

        if existing_enrollment is not None:
            # Preserve individual purchases untouched!
            if existing_enrollment.access_source == CourseEnrollment.AccessSource.TEAM:
                if existing_enrollment.status == CourseEnrollment.Status.CANCELLED:
                    existing_enrollment.status = CourseEnrollment.Status.ACTIVE
                    existing_enrollment.learner = user
                    existing_enrollment.save(update_fields=["status", "learner", "updated_at"])
            enrollment_to_link = existing_enrollment
        elif has_legacy_individual:
            # Do not create a competing team enrollment if learner purchased via legacy store.
            enrollment_to_link = None
        else:
            enrollment_to_link = CourseEnrollment.objects.create(
                course=course,
                learner=user,
                learner_name=user.full_name or user.email,
                learner_email=user.email.strip().lower(),
                amount_paid=0,
                access_source=CourseEnrollment.AccessSource.TEAM,
                status=CourseEnrollment.Status.ACTIVE,
            )

        assignment = TeamCourseAssignment.objects.create(
            organization=org,
            team_subscription=subscription,
            course=course,
            membership=membership,
            enrollment=enrollment_to_link,
            assigned_by=actor,
            status=TeamCourseAssignment.Status.ACTIVE,
        )
        return assignment


def revoke_team_course_assignment(
    *,
    organization: Organization,
    assignment_id,
    actor,
) -> TeamCourseAssignment:
    """Revoke a course assignment without affecting individual enrollments."""
    with transaction.atomic():
        assignment = (
            TeamCourseAssignment.objects.select_for_update(of=("self",))
            .select_related("enrollment", "membership")
            .filter(
                pk=assignment_id,
                organization=organization,
                status=TeamCourseAssignment.Status.ACTIVE,
            )
            .first()
        )
        if assignment is None:
            raise ValidationError({"detail": "Active course assignment not found."})

        _revoke_team_assignment_and_enrollment(assignment, actor, timezone.now())
        return assignment


def has_active_team_course_access(user, course_id) -> bool:
    """Return True if user has valid, non-expired Team Plan access to the course."""
    now = timezone.now()
    return TeamCourseAssignment.objects.filter(
        course_id=course_id,
        course__status=Course.Status.PUBLISHED,
        membership__user=user,
        membership__status=OrganizationMembership.Status.ACTIVE,
        organization__status=Organization.Status.ACTIVE,
        team_subscription__status=TeamSubscription.Status.ACTIVE,
        team_subscription__current_period_end__gt=now,
        status=TeamCourseAssignment.Status.ACTIVE,
    ).exists()


def request_team_subscription_renewal(
    *,
    organization: Organization,
    actor,
    seat_count: int | None = None,
    billing_interval: str | None = None,
) -> TeamSubscription:
    """Create a renewal TeamSubscription reusing the manual pricing/payment workflow."""
    if organization.owner_id != actor.id:
        raise PermissionDenied("Only the organization owner can request a renewal.")

    with transaction.atomic():
        org = Organization.objects.select_for_update().get(pk=organization.pk)
        latest = org.team_subscriptions.select_for_update().order_by("-created_at").first()

        if latest is None:
            raise ValidationError({"detail": "No existing Team Plan subscription found."})

        if latest.status in {
            TeamSubscription.Status.PENDING_PRICING,
            TeamSubscription.Status.PENDING_PAYMENT,
            TeamSubscription.Status.PENDING_APPROVAL,
        }:
            raise ValidationError(
                {"detail": "A Team Plan subscription or renewal request is already in progress."}
            )

        now = timezone.now()
        if latest.status == TeamSubscription.Status.ACTIVE and latest.current_period_end and latest.current_period_end <= now:
            latest.status = TeamSubscription.Status.EXPIRED
            latest.save(update_fields=["status", "updated_at"])

        active_members = org.memberships.filter(
            status=OrganizationMembership.Status.ACTIVE
        ).count()
        chosen_seats = seat_count if seat_count is not None else latest.seat_count
        if chosen_seats < 2 or chosen_seats > 50:
            raise ValidationError({"seat_count": "Seat count must be between 2 and 50."})
        if chosen_seats < active_members:
            raise ValidationError(
                {
                    "seat_count": (
                        f"Cannot renew with {chosen_seats} seats because "
                        f"{active_members} active members are currently enrolled."
                    )
                }
            )

        chosen_interval = billing_interval or latest.billing_interval
        if chosen_interval not in {
            TeamSubscription.BillingInterval.MONTHLY,
            TeamSubscription.BillingInterval.YEARLY,
        }:
            raise ValidationError({"billing_interval": "Choose monthly or yearly billing."})

        # Preserve prior agreed per-seat pricing if available and unchanged; otherwise pending pricing.
        can_reuse_quote = (
            latest.price_per_seat is not None
            and latest.billing_interval == chosen_interval
            and latest.agreed_amount is not None
        )
        if can_reuse_quote:
            new_status = TeamSubscription.Status.PENDING_PAYMENT
            price_per_seat = latest.price_per_seat
            agreed_amount = price_per_seat * chosen_seats
        else:
            new_status = TeamSubscription.Status.PENDING_PRICING
            price_per_seat = None
            agreed_amount = None

        renewal = TeamSubscription.objects.create(
            organization=org,
            seat_count=chosen_seats,
            billing_interval=chosen_interval,
            price_per_seat=price_per_seat,
            agreed_amount=agreed_amount,
            currency=latest.currency,
            status=new_status,
            is_renewal=True,
            renewal_of=latest,
        )
        return renewal


def expire_team_subscriptions() -> dict:
    """Idempotently mark expired TeamSubscriptions and overdue TeamInvitations."""
    now = timezone.now()
    with transaction.atomic():
        expired_subs = TeamSubscription.objects.filter(
            status=TeamSubscription.Status.ACTIVE,
            current_period_end__isnull=False,
            current_period_end__lte=now,
        )
        expired_sub_count = expired_subs.update(
            status=TeamSubscription.Status.EXPIRED,
            updated_at=now,
        )

        expired_inv_count = TeamInvitation.objects.filter(
            status=TeamInvitation.Status.PENDING,
            expires_at__lte=now,
        ).update(
            status=TeamInvitation.Status.EXPIRED,
            updated_at=now,
        )

    return {
        "expired_subscriptions": expired_sub_count,
        "expired_invitations": expired_inv_count,
        "processed_at": now.isoformat(),
    }


def get_pending_payment_count(subscription: TeamSubscription | None) -> int:
    if subscription is None:
        return 0
    return TeamSubscriptionPayment.objects.filter(
        team_subscription=subscription,
        status=TeamSubscriptionPayment.Status.PENDING,
    ).count()
