
import calendar

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Subscription, SubscriptionPayment, SubscriptionPlan


def add_months(value, months):
    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    last_day = calendar.monthrange(year, month)[1]

    return value.replace(
        year=year,
        month=month,
        day=min(value.day, last_day),
    )


def get_subscription_period_end(started_at, billing_interval):
    if billing_interval == SubscriptionPlan.BillingInterval.MONTHLY:
        return add_months(started_at, 1)

    if billing_interval == SubscriptionPlan.BillingInterval.YEARLY:
        return add_months(started_at, 12)

    raise ValidationError("Unsupported subscription billing interval.")


def expire_subscription_if_needed(subscription):
    now = timezone.now()

    if (
        subscription.status == Subscription.Status.ACTIVE
        and subscription.current_period_end <= now
    ):
        subscription.status = Subscription.Status.EXPIRED
        subscription.save(update_fields=["status", "updated_at"])

    return subscription


def get_current_subscription(learner):
    now = timezone.now()

    subscription = (
        Subscription.objects
        .filter(
            learner=learner,
            status=Subscription.Status.ACTIVE,
        )
        .select_related("plan")
        .order_by("-created_at")
        .first()
    )

    if subscription is None:
        return None

    expire_subscription_if_needed(subscription)

    if subscription.current_period_end <= now:
        return None

    return subscription


@transaction.atomic
def approve_subscription_payment(payment_id, reviewer):
    payment = (
        SubscriptionPayment.objects
        .select_for_update()
        .select_related("learner", "plan")
        .filter(id=payment_id)
        .first()
    )

    if payment is None:
        raise ValidationError("Subscription payment was not found.")

    if payment.status != SubscriptionPayment.Status.PENDING:
        raise ValidationError("Only pending payments can be approved.")

    # Lock the learner row to prevent concurrent approvals.
    payment.learner.__class__.objects.select_for_update().get(
        pk=payment.learner_id
    )

    now = timezone.now()

    old_subscriptions = Subscription.objects.filter(
        learner=payment.learner,
        status=Subscription.Status.ACTIVE,
        current_period_end__lte=now,
    )

    old_subscriptions.update(
        status=Subscription.Status.EXPIRED,
        updated_at=now,
    )

    existing_subscription = Subscription.objects.filter(
        learner=payment.learner,
        status=Subscription.Status.ACTIVE,
        current_period_end__gt=now,
    ).first()

    if existing_subscription:
        raise ValidationError(
            "This learner already has an active subscription. "
            "The payment cannot be activated until the current "
            "subscription period ends."
        )

    if not payment.plan.is_active:
        raise ValidationError(
            "The selected subscription plan is no longer active."
        )

    period_end = get_subscription_period_end(
        now,
        payment.plan.billing_interval,
    )

    subscription = Subscription.objects.create(
        learner=payment.learner,
        plan=payment.plan,
        status=Subscription.Status.ACTIVE,
        started_at=now,
        current_period_start=now,
        current_period_end=period_end,
        cancel_at_period_end=False,
    )

    payment.status = SubscriptionPayment.Status.APPROVED
    payment.subscription = subscription
    payment.reviewed_by = reviewer
    payment.reviewed_at = now
    payment.rejection_reason = ""
    payment.save(
        update_fields=[
            "status",
            "subscription",
            "reviewed_by",
            "reviewed_at",
            "rejection_reason",
            "updated_at",
        ]
    )

    return payment


@transaction.atomic
def reject_subscription_payment(payment_id, reviewer, reason):
    payment = (
        SubscriptionPayment.objects
        .select_for_update()
        .filter(id=payment_id)
        .first()
    )

    if payment is None:
        raise ValidationError("Subscription payment was not found.")

    if payment.status != SubscriptionPayment.Status.PENDING:
        raise ValidationError("Only pending payments can be rejected.")

    payment.status = SubscriptionPayment.Status.REJECTED
    payment.reviewed_by = reviewer
    payment.reviewed_at = timezone.now()
    payment.rejection_reason = reason.strip()

    payment.save(
        update_fields=[
            "status",
            "reviewed_by",
            "reviewed_at",
            "rejection_reason",
            "updated_at",
        ]
    )

    return payment


@transaction.atomic
def cancel_subscription(learner):
    learner.__class__.objects.select_for_update().get(pk=learner.pk)

    subscription = (
        Subscription.objects
        .select_for_update()
        .filter(
            learner=learner,
            status=Subscription.Status.ACTIVE,
        )
        .select_related("plan")
        .order_by("-created_at")
        .first()
    )

    if subscription is None:
        raise ValidationError("You do not have an active subscription.")

    expire_subscription_if_needed(subscription)

    if subscription.status != Subscription.Status.ACTIVE:
        raise ValidationError("Your subscription has already expired.")

    if subscription.cancel_at_period_end:
        raise ValidationError("Cancellation has already been scheduled.")

    subscription.cancel_at_period_end = True
    subscription.cancelled_at = timezone.now()

    subscription.save(
        update_fields=[
            "cancel_at_period_end",
            "cancelled_at",
            "updated_at",
        ]
    )

    return subscription


def get_valid_organization_assignments(user, course=None) -> list[dict]:
    """Return active org-assigned course grants for `user` using teammate's canonical models.

    Uses:
    - organizations.Organization (status must be ACTIVE)
    - organizations.OrganizationMembership (is_active=True, status=ACTIVE)
    - organizations.TeamSubscription (status=ACTIVE, current_period_end IS NULL OR >= now)
    - organizations.EmployeeCourseAssignment (direct lms.Course assignments)
    - organizations.BusinessCourseAssignment (direct user or team courses.Course assignments,
      matched to published lms.Course records via shared UUID)

    Returns a list of normalized dicts:
    {
        "id": str,
        "course": lms.Course,
        "organization_id": str,
        "organization_name": str,
        "created_at": datetime,
        "updated_at": datetime,
    }
    """
    from django.db.models import Q

    from apps.lms.models import Course as LMSCourse
    from apps.organizations.models import (
        BusinessCourseAssignment,
        EmployeeCourseAssignment,
        Organization,
        OrganizationMembership,
        TeamSubscription,
    )

    if not user or not getattr(user, "is_authenticated", False):
        return []

    now = timezone.now()
    active_memberships = list(
        OrganizationMembership.objects.select_related("organization").filter(
            user=user,
            is_active=True,
            status=OrganizationMembership.Status.ACTIVE,
            organization__status=Organization.Status.ACTIVE,
        )
    )
    if not active_memberships:
        return []

    member_org_ids = {m.organization_id for m in active_memberships}
    eligible_org_ids = set(
        TeamSubscription.objects.filter(
            organization_id__in=member_org_ids,
            status=TeamSubscription.Status.ACTIVE,
        )
        .filter(Q(current_period_end__isnull=True) | Q(current_period_end__gte=now))
        .values_list("organization_id", flat=True)
    )
    if not eligible_org_ids:
        return []

    org_team_ids: dict = {}
    for m in active_memberships:
        if m.organization_id in eligible_org_ids and m.team_id:
            org_team_ids.setdefault(m.organization_id, set()).add(m.team_id)

    results: list[dict] = []
    seen_course_ids: set[str] = set()

    # 1. Direct EmployeeCourseAssignment (references lms.Course directly)
    emp_qs = EmployeeCourseAssignment.objects.filter(
        organization_id__in=eligible_org_ids,
        employee=user,
        course__status=LMSCourse.Status.PUBLISHED,
        course__market_availability__in=[
            LMSCourse.MarketAvailability.ORGANIZATION_ONLY,
            LMSCourse.MarketAvailability.BOTH,
        ],
    ).select_related("course", "course__instructor", "organization").order_by("-assigned_at")
    if course is not None:
        emp_qs = emp_qs.filter(course=course)

    for asg in emp_qs:
        cid = str(asg.course_id)
        if cid in seen_course_ids:
            continue
        seen_course_ids.add(cid)
        results.append({
            "id": str(asg.id),
            "course": asg.course,
            "organization_id": str(asg.organization_id),
            "organization_name": asg.organization.name,
            "created_at": asg.assigned_at,
            "updated_at": asg.updated_at,
        })

    # 2. BusinessCourseAssignment (direct user or team, references courses.Course via shared UUID)
    target_filter = Q(organization_id__in=eligible_org_ids, assignee_user=user)
    for org_id, tids in org_team_ids.items():
        target_filter |= Q(
            organization_id=org_id,
            assignee_team_id__in=tids,
            assignee_user__isnull=True,
        )

    biz_qs = (
        BusinessCourseAssignment.objects.filter(target_filter)
        .select_related("organization")
        .order_by("-created_at")
    )
    if course is not None:
        biz_qs = biz_qs.filter(course_id=course.id)

    biz_rows = list(biz_qs)
    if biz_rows:
        candidate_ids = {b.course_id for b in biz_rows if str(b.course_id) not in seen_course_ids}
        if candidate_ids:
            lms_map = {
                c.id: c
                for c in LMSCourse.objects.select_related("instructor").filter(
                    id__in=candidate_ids,
                    status=LMSCourse.Status.PUBLISHED,
                    market_availability__in=[
                        LMSCourse.MarketAvailability.ORGANIZATION_ONLY,
                        LMSCourse.MarketAvailability.BOTH,
                    ],
                )
            }
            for b in biz_rows:
                lms_course = lms_map.get(b.course_id)
                if lms_course is None:
                    continue
                cid = str(lms_course.id)
                if cid in seen_course_ids:
                    continue
                seen_course_ids.add(cid)
                results.append({
                    "id": str(b.id),
                    "course": lms_course,
                    "organization_id": str(b.organization_id),
                    "organization_name": b.organization.name,
                    "created_at": b.created_at,
                    "updated_at": b.updated_at,
                })

    return results
