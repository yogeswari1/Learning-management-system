"""REST API views for Udemy Business-inspired Organization Workspace, Learning Paths, and Analytics."""

from __future__ import annotations

import csv
from decimal import Decimal
import io
from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Q
from django.http import HttpResponse
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import generics, status
from rest_framework.generics import ListAPIView

from rest_framework.exceptions import NotFound
from rest_framework.parsers import FormParser, MultiPartParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsLearner, IsSuperAdmin
from apps.courses.models import Course
from apps.lms.models import Course as TeamCourse
from apps.subscriptions.models import SubscriptionPayment, SubscriptionPaymentSettings
from apps.subscriptions.serializers import SubscriptionPaymentSettingsSerializer
from .activity_service import get_organization_user_activity, parse_activity_date_range
from .adoption_service import get_organization_adoption_funnel
from apps.enrollments.models import Enrollment

from .demo_seed import (
    clear_organization_demo_data,
    has_organization_demo_data,
    seed_organization_demo_data,
)
from .models import (
    BusinessActivityLog,
    BusinessCourseAssignment,
    BusinessDemoRequest,
    BusinessEmployeeAssignment,
    BusinessEmployeeAssignmentSubmission,
    BusinessNotification,
    BusinessQuiz,
    BusinessQuizAttempt,
    Department,
    LearningPath,
    LearningPathAssignment,
    LearningPathCourse,
    Organization,
    OrganizationCustomCourse,
    OrganizationCustomLesson,
    OrganizationInvitation,
    OrganizationMembership,
    Team,
    TeamPlanPricing,
    TeamSubscription,
    TeamSubscriptionPayment,
    TeamCourseAssignment,
    TeamInvitation,
)
from .permissions import (
    IsOrganizationAdmin,
    IsOrganizationAdminOrManager,
    IsOrganizationMember,
    get_active_membership,
    get_user_org_role,
    get_user_organization,
    is_org_manager,
    is_org_owner,
)
from .serializers import (
    BusinessActivityLogSerializer,
    BusinessCourseAssignmentSerializer,
    BusinessCourseSummarySerializer,
    BusinessDemoRequestSerializer,
    BusinessEmployeeAssignmentSerializer,
    BusinessEmployeeAssignmentSubmissionSerializer,
    BusinessNotificationSerializer,
    BusinessQuizAttemptSerializer,
    BusinessQuizSerializer,
    DepartmentSerializer,
    LearningPathAssignmentSerializer,
    LearningPathCourseSerializer,
    LearningPathSerializer,
    OrganizationCustomCourseSerializer,
    OrganizationCustomLessonSerializer,
    OrganizationInvitationSerializer,
    OrganizationMembershipSerializer,
    OrganizationSerializer,
    AdminOrganizationSummarySerializer,
    CreateTeamCourseAssignmentSerializer,
    CreateTeamInvitationSerializer,
    EligibleTeamCourseSerializer,
    OrganizationDetailSerializer,
    OrganizationMemberSerializer,
    OrganizationRegistrationSerializer,
    PendingTeamSubscriptionSerializer,
    RejectTeamSubscriptionPaymentSerializer,
    RequestTeamRenewalSerializer,
    SubmitTeamSubscriptionPaymentSerializer,
    TeamCourseAssignmentSerializer,
    TeamInvitationSerializer,
    TeamPlanPricingSerializer,
    TeamSerializer,
    TeamSubscriptionPaymentSerializer,
    TeamSubscriptionPricingSerializer,
    TeamSubscriptionSummarySerializer,
    UpdateTeamPlanPricingSerializer,
)
from .services import (
    accept_team_invitation,
    assign_course_to_member,
    cancel_team_invitation,
    create_team_invitation,
    decline_team_invitation,
    expire_stale_invitations,
    get_invitation_by_raw_token,
    get_latest_subscription,
    get_seat_summary,
    get_team_period_end,
    mask_email,
    remove_organization_member,
    request_team_subscription_renewal,
    resend_team_invitation,
    revoke_team_course_assignment,
)


def _require_user_org(user) -> Organization:
    org = get_user_organization(user)
    if org is None:
        raise NotFound("No organization was found for your account.")
    return org


def _require_managed_org(user) -> Organization:
    org = _require_user_org(user)
    if not is_org_manager(user, org):
        from rest_framework.exceptions import PermissionDenied

        raise PermissionDenied(
            "Only the organization owner or an organization admin can perform this action."
        )
    return org


def _require_owned_org(user) -> Organization:
    org = Organization.objects.filter(owner=user).order_by("-created_at").first()
    if org is None:
        if get_user_organization(user) is not None:
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied(
                "Only the organization owner can perform this action."
            )
        raise NotFound("No organization was found for your account.")
    return org


class PublicOrganizationRegistrationView(APIView):
    """Create a learner account and Team Plan registration together."""

    permission_classes = [AllowAny]

    @transaction.atomic
    def post(self, request):
        from types import SimpleNamespace
        from apps.accounts.serializers import LearnerRegisterSerializer

        account_serializer = LearnerRegisterSerializer(
            data={
                "full_name": request.data.get("contact_name", ""),
                "email": request.data.get("work_email", ""),
                "password": request.data.get("password", ""),
            }
        )
        account_serializer.is_valid(raise_exception=True)
        user = account_serializer.save()

        organization_data = request.data.copy()
        organization_data.pop("password", None)

        organization_serializer = OrganizationRegistrationSerializer(
            data=organization_data,
            context={"request": SimpleNamespace(user=user)},
        )
        organization_serializer.is_valid(raise_exception=True)
        organization = organization_serializer.save()

        return Response(
            {
                "detail": "Account and Team Plan registration created successfully.",
                "organization": OrganizationDetailSerializer(organization).data,
            },
            status=status.HTTP_201_CREATED,
        )

User = get_user_model()


def _resolve_org_for_request(request: Request) -> tuple[Organization | None, OrganizationMembership | None]:
    """Resolve the active Organization and membership for the authenticated request."""
    membership = get_active_membership(request.user)
    if membership:
        return membership.organization, membership

    if getattr(request.user, "has_portal_access", False):
        org_id = request.query_params.get("organization_id") or request.data.get("organization_id")
        if org_id:
            org = Organization.objects.filter(id=org_id).first()
            return org, None
        return Organization.objects.order_by("created_at").first(), None

    return None, None


def _ensure_enrollment(user, course: Course) -> None:
    """Create an active Enrollment if the employee does not already have one."""
    exists = Enrollment.objects.filter(
        learner=user,
        course=course,
        status__in=[Enrollment.Status.ACTIVE, Enrollment.Status.COMPLETED],
    ).exists()
    if not exists:
        Enrollment.objects.create(
            learner=user,
            course=course,
            status=Enrollment.Status.ACTIVE,
            progress_percent=0,
        )


# ==============================================================================
# Public Business Landing & Demo Request Endpoints
# ==============================================================================


class BusinessDemoRequestCreateView(generics.CreateAPIView):
    """Public endpoint for 'Request a Demo' on the Business landing page."""

    authentication_classes = []
    permission_classes = [AllowAny]
    serializer_class = BusinessDemoRequestSerializer
    queryset = BusinessDemoRequest.objects.all()


class InvitationPreviewView(APIView):
    """Publicly preview an invitation token's organization and target email."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request: Request) -> Response:
        token = str(request.query_params.get("token", "")).strip()
        if not token:
            return Response(
                {"detail": "Invitation token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        invite = OrganizationInvitation.objects.select_related("organization", "department", "team").filter(
            token=token
        ).first()
        if not invite:
            return Response(
                {"detail": "Invitation not found."},
                status=status.HTTP_404_NOT_FOUND,
            )
        is_expired = invite.expires_at <= timezone.now()
        return Response(
            {
                "id": str(invite.id),
                "organization_name": invite.organization.name,
                "email": invite.email,
                "full_name": invite.full_name,
                "role": invite.role,
                "department_name": invite.department.name if invite.department else "",
                "team_name": invite.team.name if invite.team else "",
                "status": "expired" if (invite.status == OrganizationInvitation.Status.PENDING and is_expired) else invite.status,
                "expires_at": invite.expires_at,
            }
        )


# ==============================================================================
# Super Admin Organization Provisioning
# ==============================================================================


class AdminOrganizationProvisionView(APIView):
    """Super Admin endpoint to provision a new Organization and optional initial Org Admin."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        orgs = Organization.objects.all()
        return Response(OrganizationSerializer(orgs, many=True).data)

    def post(self, request: Request) -> Response:
        name = str(request.data.get("name", "")).strip()
        if not name:
            return Response({"detail": "Organization name is required."}, status=status.HTTP_400_BAD_REQUEST)

        base_slug = slugify(name) or "organization"
        slug = base_slug
        counter = 1
        while Organization.objects.filter(slug=slug).exists():
            counter += 1
            slug = f"{base_slug}-{counter}"

        with transaction.atomic():
            org = Organization.objects.create(
                name=name,
                slug=slug,
                industry=str(request.data.get("industry", "")).strip(),
                company_size=str(request.data.get("company_size", "")).strip(),
                website=str(request.data.get("website", "")).strip(),
                contact_email=str(request.data.get("contact_email", "")).strip(),
                description=str(request.data.get("description", "")).strip(),
                seat_limit=int(request.data.get("seat_limit") or 50),
                created_by=request.user,
            )

            admin_email = str(request.data.get("admin_email", "")).strip().lower()
            invitation_data = None
            if admin_email:
                existing_user = User.objects.filter(email__iexact=admin_email).first()
                if existing_user and getattr(existing_user, "has_learner_access", False):
                    OrganizationMembership.objects.create(
                        organization=org,
                        user=existing_user,
                        role=OrganizationMembership.Role.ORG_ADMIN,
                        job_title="Organization Admin",
                    )
                else:
                    invite = OrganizationInvitation.objects.create(
                        organization=org,
                        email=admin_email,
                        full_name=str(request.data.get("admin_name", "")).strip(),
                        role=OrganizationMembership.Role.ORG_ADMIN,
                        invited_by=request.user,
                    )
                    invitation_data = OrganizationInvitationSerializer(invite).data

        return Response(
            {
                "organization": OrganizationSerializer(org).data,
                "initial_invitation": invitation_data,
            },
            status=status.HTTP_201_CREATED,
        )


class AdminDemoRequestListView(generics.ListAPIView):
    """Super Admin view of submitted Business onboarding & demo requests."""

    permission_classes = [IsSuperAdmin]
    serializer_class = BusinessDemoRequestSerializer

    def get_queryset(self):
        qs = BusinessDemoRequest.objects.all()
        approval_status = self.request.query_params.get("approval_status", "").strip().lower()
        if approval_status and approval_status != "all":
            qs = qs.filter(approval_status=approval_status)
        return qs


class AdminApproveOnboardingRequestView(APIView):
    """Super Admin endpoint to approve a pending Business Organisation onboarding request."""

    permission_classes = [IsSuperAdmin]

    def post(self, request: Request, request_id: str) -> Response:
        with transaction.atomic():
            onboarding_req = get_object_or_404(
                BusinessDemoRequest.objects.select_for_update(),
                id=request_id,
            )
            if onboarding_req.approval_status == BusinessDemoRequest.ApprovalStatus.APPROVED:
                return Response(
                    {"detail": "Onboarding request is already approved."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if onboarding_req.approval_status == BusinessDemoRequest.ApprovalStatus.REJECTED:
                return Response(
                    {"detail": "Rejected onboarding requests cannot be approved."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            base_slug = slugify(onboarding_req.company_name) or "organization"
            slug = base_slug
            counter = 1
            while Organization.objects.filter(slug=slug).exists():
                counter += 1
                slug = f"{base_slug}-{counter}"

            org = Organization.objects.create(
                name=onboarding_req.company_name,
                slug=slug,
                industry=onboarding_req.industry,
                company_size=onboarding_req.company_size,
                contact_email=onboarding_req.work_email,
                description=onboarding_req.learning_requirements or onboarding_req.message,
                seat_limit=onboarding_req.number_of_employees or 50,
                status=Organization.Status.ACTIVE,
                created_by=request.user,
            )

            email = onboarding_req.work_email.strip().lower()
            user = User.objects.filter(email__iexact=email).first()
            if user is None:
                user = User(
                    email=email,
                    full_name=onboarding_req.full_name,
                    is_active=True,
                    is_staff=False,
                    is_superuser=False,
                    is_super_admin=False,
                )
                if onboarding_req.password_hash:
                    user.password = onboarding_req.password_hash
                else:
                    user.set_unusable_password()
                user.save()
            else:
                if getattr(user, "has_portal_access", False):
                    return Response(
                        {"detail": "Cannot assign Super Admin account as Organization Admin."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                user.is_active = True
                if not user.full_name and onboarding_req.full_name:
                    user.full_name = onboarding_req.full_name
                if onboarding_req.password_hash:
                    user.password = onboarding_req.password_hash
                user.save(update_fields=["is_active", "full_name", "password"])

            OrganizationMembership.objects.update_or_create(
                organization=org,
                user=user,
                defaults={
                    "role": OrganizationMembership.Role.ORG_ADMIN,
                    "job_title": "Organization Admin",
                    "is_active": True,
                },
            )

            onboarding_req.approval_status = BusinessDemoRequest.ApprovalStatus.APPROVED
            onboarding_req.status = BusinessDemoRequest.Status.QUALIFIED
            onboarding_req.reviewed_by = request.user
            onboarding_req.reviewed_at = timezone.now()
            onboarding_req.organization = org
            onboarding_req.admin_user = user
            onboarding_req.save(
                update_fields=[
                    "approval_status",
                    "status",
                    "reviewed_by",
                    "reviewed_at",
                    "organization",
                    "admin_user",
                    "updated_at",
                ]
            )

        return Response(
            {
                "detail": "Business onboarding request approved and Organization Admin activated.",
                "request": BusinessDemoRequestSerializer(onboarding_req).data,
                "organization": OrganizationSerializer(org).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminRejectOnboardingRequestView(APIView):
    """Super Admin endpoint to reject a pending Business Organisation onboarding request."""

    permission_classes = [IsSuperAdmin]

    def post(self, request: Request, request_id: str) -> Response:
        with transaction.atomic():
            onboarding_req = get_object_or_404(
                BusinessDemoRequest.objects.select_for_update(),
                id=request_id,
            )
            if onboarding_req.approval_status == BusinessDemoRequest.ApprovalStatus.APPROVED:
                return Response(
                    {"detail": "Approved onboarding requests cannot be rejected."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            reason = str(request.data.get("reason", "")).strip()
            onboarding_req.approval_status = BusinessDemoRequest.ApprovalStatus.REJECTED
            onboarding_req.rejection_reason = reason
            onboarding_req.reviewed_by = request.user
            onboarding_req.reviewed_at = timezone.now()
            onboarding_req.save(
                update_fields=[
                    "approval_status",
                    "rejection_reason",
                    "reviewed_by",
                    "reviewed_at",
                    "updated_at",
                ]
            )

        return Response(
            {
                "detail": "Business onboarding request rejected.",
                "request": BusinessDemoRequestSerializer(onboarding_req).data,
            },
            status=status.HTTP_200_OK,
        )


# ==============================================================================
# Workspace Context & Secure Invitation Acceptance
# ==============================================================================


class WorkspaceContextView(APIView):
    """Return the authenticated user's organization workspace context and permissions."""

    permission_classes = [IsAuthenticated]

    def get(self, request: Request) -> Response:
        membership = get_active_membership(request.user)
        if not membership:
            if getattr(request.user, "has_portal_access", False):
                org = Organization.objects.order_by("created_at").first()
                return Response(
                    {
                        "has_workspace": org is not None,
                        "is_super_admin": True,
                        "role": "org_admin" if org else None,
                        "can_manage": org is not None,
                        "is_org_admin": org is not None,
                        "organization": OrganizationSerializer(org).data if org else None,
                        "membership": None,
                    }
                )
            return Response(
                {
                    "has_workspace": False,
                    "is_super_admin": False,
                    "role": None,
                    "can_manage": False,
                    "is_org_admin": False,
                    "organization": None,
                    "membership": None,
                }
            )

        is_admin = membership.role == OrganizationMembership.Role.ORG_ADMIN
        can_manage = membership.role in {
            OrganizationMembership.Role.ORG_ADMIN,
            OrganizationMembership.Role.MANAGER,
        }
        return Response(
            {
                "has_workspace": True,
                "is_super_admin": False,
                "role": membership.role,
                "can_manage": can_manage,
                "is_org_admin": is_admin,
                "organization": OrganizationSerializer(membership.organization).data,
                "membership": OrganizationMembershipSerializer(membership).data,
            }
        )


class AcceptInvitationView(APIView):
    """Accept an organization invitation token for the currently authenticated user."""

    permission_classes = [IsAuthenticated]

    def post(self, request: Request) -> Response:
        token = str(request.data.get("token", "")).strip()
        if not token:
            return Response({"detail": "Invitation token is required."}, status=status.HTTP_400_BAD_REQUEST)

        invite = OrganizationInvitation.objects.select_related("organization").filter(
            token=token
        ).first()
        if not invite:
            return Response({"detail": "Invitation not found."}, status=status.HTTP_404_NOT_FOUND)

        if invite.status != OrganizationInvitation.Status.PENDING:
            return Response(
                {"detail": f"Invitation is already {invite.status}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if invite.expires_at <= timezone.now():
            invite.status = OrganizationInvitation.Status.EXPIRED
            invite.save(update_fields=["status", "updated_at"])
            return Response({"detail": "Invitation has expired."}, status=status.HTTP_400_BAD_REQUEST)

        if invite.email.strip().lower() != request.user.email.strip().lower():
            return Response(
                {"detail": "This invitation was issued for a different email address."},
                status=status.HTTP_403_FORBIDDEN,
            )

        org = invite.organization
        active_seats = org.memberships.filter(is_active=True).count()
        if active_seats >= org.seat_limit:
            return Response(
                {"detail": "Organization seat limit reached. Contact your Organization Admin."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            membership, created = OrganizationMembership.objects.update_or_create(
                organization=org,
                user=request.user,
                defaults={
                    "role": invite.role,
                    "department": invite.department,
                    "team": invite.team,
                    "job_title": invite.job_title,
                    "is_active": True,
                },
            )
            invite.status = OrganizationInvitation.Status.ACCEPTED
            invite.accepted_at = timezone.now()
            invite.save(update_fields=["status", "accepted_at", "updated_at"])

            BusinessActivityLog.objects.create(
                organization=org,
                actor=request.user,
                action="Joined Organization",
                target_type="membership",
                target_name=request.user.email,
            )

        return Response(
            {
                "detail": "Invitation accepted successfully.",
                "membership": OrganizationMembershipSerializer(membership).data,
                "organization": OrganizationSerializer(org).data,
            },
            status=status.HTTP_200_OK if not created else status.HTTP_201_CREATED,
        )


# ==============================================================================
# Organization Profile, Departments, Teams, Members & Invitations
# ==============================================================================


class OrganizationProfileView(APIView):
    """Retrieve or update the current organization's profile."""

    def get_permissions(self):
        if self.request.method in ("PATCH", "PUT"):
            return [IsOrganizationAdmin()]
        return [IsOrganizationMember()]

    def get(self, request: Request) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(OrganizationSerializer(org).data)

    def patch(self, request: Request) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
        serializer = OrganizationSerializer(org, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        BusinessActivityLog.objects.create(
            organization=org,
            actor=request.user,
            action="Updated Organization Profile",
            target_type="organization",
            target_name=org.name,
        )
        return Response(serializer.data)


class DepartmentListCreateView(generics.ListCreateAPIView):
    """List or create departments within the user's organization."""

    serializer_class = DepartmentSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsOrganizationAdminOrManager()]
        return [IsOrganizationMember()]

    def get_queryset(self):
        org, _ = _resolve_org_for_request(self.request)
        if not org:
            return Department.objects.none()
        return Department.objects.filter(organization=org)

    def perform_create(self, serializer: DepartmentSerializer) -> None:
        org, _ = _resolve_org_for_request(self.request)
        dept = serializer.save(organization=org)
        BusinessActivityLog.objects.create(
            organization=org,
            actor=self.request.user,
            action="Created Department",
            target_type="department",
            target_name=dept.name,
        )


class DepartmentDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or delete a department strictly within the user's organization."""

    permission_classes = [IsOrganizationAdminOrManager]
    serializer_class = DepartmentSerializer
    lookup_url_kwarg = "department_id"

    def get_queryset(self):
        org, _ = _resolve_org_for_request(self.request)
        if not org:
            return Department.objects.none()
        return Department.objects.filter(organization=org)


def _group_admin_team_ids(org: Organization, membership: OrganizationMembership | None, user) -> list | None:
    """Return assigned team IDs for Group Admin, or None for full org access."""
    if not membership or membership.role != OrganizationMembership.Role.GROUP_ADMIN:
        return None
    ids = set(
        Team.objects.filter(organization=org, lead_email__iexact=user.email).values_list("id", flat=True)
    )
    if membership.team_id:
        ids.add(membership.team_id)
    return list(ids)


class TeamListCreateView(generics.ListCreateAPIView):
    """List or create teams within the user's organization."""

    serializer_class = TeamSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsOrganizationAdminOrManager()]
        return [IsOrganizationMember()]

    def get_queryset(self):
        org, membership = _resolve_org_for_request(self.request)
        if not org:
            return Team.objects.none()
        qs = Team.objects.select_related("department").filter(organization=org)
        scoped_team_ids = _group_admin_team_ids(org, membership, self.request.user)
        if scoped_team_ids is not None:
            qs = qs.filter(id__in=scoped_team_ids)
        return qs

    def create(self, request: Request, *args, **kwargs) -> Response:
        _, membership = _resolve_org_for_request(request)
        if membership and membership.role == OrganizationMembership.Role.GROUP_ADMIN:
            return Response(
                {"detail": "Group Admins cannot create new organization teams."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return super().create(request, *args, **kwargs)

    def perform_create(self, serializer: TeamSerializer) -> None:
        org, _ = _resolve_org_for_request(self.request)
        dept = serializer.validated_data.get("department")
        if dept and dept.organization_id != org.id:
            raise PermissionError("Department does not belong to your organization.")
        team = serializer.save(organization=org)
        BusinessActivityLog.objects.create(
            organization=org,
            actor=self.request.user,
            action="Created Team",
            target_type="team",
            target_name=team.name,
        )


class TeamDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or delete a team strictly within the user's organization."""

    permission_classes = [IsOrganizationAdminOrManager]
    serializer_class = TeamSerializer
    lookup_url_kwarg = "team_id"

    def get_queryset(self):
        org, membership = _resolve_org_for_request(self.request)
        if not org:
            return Team.objects.none()
        qs = Team.objects.select_related("department").filter(organization=org)
        scoped_team_ids = _group_admin_team_ids(org, membership, self.request.user)
        if scoped_team_ids is not None:
            qs = qs.filter(id__in=scoped_team_ids)
        return qs


class OrganizationMemberListView(generics.ListAPIView):
    """Directory of employees in the current organization with search, filters, and direct onboarding."""

    permission_classes = [IsOrganizationAdminOrManager]
    serializer_class = OrganizationMembershipSerializer

    def get_queryset(self):
        org, membership = _resolve_org_for_request(self.request)
        if not org:
            return OrganizationMembership.objects.none()

        qs = OrganizationMembership.objects.select_related(
            "user", "department", "team"
        ).filter(organization=org)

        scoped_team_ids = _group_admin_team_ids(org, membership, self.request.user)
        if scoped_team_ids is not None:
            qs = qs.filter(team_id__in=scoped_team_ids)

        search = self.request.query_params.get("search", "").strip()
        department_id = self.request.query_params.get("department", "").strip()
        team_id = self.request.query_params.get("team", "").strip()
        role = self.request.query_params.get("role", "").strip()
        is_active = self.request.query_params.get("is_active", "").strip().lower()

        if search:
            qs = qs.filter(
                Q(user__email__icontains=search)
                | Q(user__full_name__icontains=search)
                | Q(job_title__icontains=search)
            )
        if department_id and department_id != "all":
            qs = qs.filter(department_id=department_id)
        if team_id and team_id != "all":
            qs = qs.filter(team_id=team_id)
        if role and role != "all":
            qs = qs.filter(role=role)
        if is_active in {"true", "false"}:
            qs = qs.filter(is_active=(is_active == "true"))
        return qs

    def post(self, request: Request) -> Response:
        org, caller_membership = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        email = str(request.data.get("email", "")).strip().lower()
        full_name = str(request.data.get("full_name", "")).strip()
        password = str(request.data.get("password", ""))
        role = str(request.data.get("role", OrganizationMembership.Role.EMPLOYEE)).strip().lower()
        department_id = request.data.get("department") or None
        team_id = request.data.get("team") or None
        job_title = str(request.data.get("job_title", "")).strip()

        if not email:
            return Response({"detail": "Employee email is required."}, status=status.HTTP_400_BAD_REQUEST)
        if role not in {
            OrganizationMembership.Role.EMPLOYEE,
            OrganizationMembership.Role.MANAGER,
            OrganizationMembership.Role.ORG_ADMIN,
        }:
            return Response({"detail": "Invalid organization role."}, status=status.HTTP_400_BAD_REQUEST)
        if (
            role == OrganizationMembership.Role.ORG_ADMIN
            and caller_membership
            and caller_membership.role != OrganizationMembership.Role.ORG_ADMIN
        ):
            return Response(
                {"detail": "Only Organization Admins can add another Organization Admin."},
                status=status.HTTP_403_FORBIDDEN,
            )

        active_seats = org.memberships.filter(is_active=True).count()
        if active_seats >= org.seat_limit:
            return Response(
                {"detail": "Organization seat limit reached. Upgrade your plan to add more employees."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        department = None
        if department_id:
            department = get_object_or_404(Department, id=department_id, organization=org)
        team = None
        if team_id:
            team = get_object_or_404(Team, id=team_id, organization=org)

        existing_user = User.objects.filter(email__iexact=email).first()
        if existing_user is not None:
            if getattr(existing_user, "has_portal_access", False):
                return Response(
                    {"detail": "Cannot add a Super Admin account as an organization employee."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if OrganizationMembership.objects.filter(organization=org, user=existing_user).exists():
                return Response(
                    {"detail": "This user is already a member of your organization."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        else:
            if len(password) < 8:
                return Response(
                    {"detail": "Password of at least 8 characters is required for new employee accounts."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        with transaction.atomic():
            if existing_user is None:
                user = User.objects.create_user(
                    email=email,
                    password=password,
                    full_name=full_name,
                )
            else:
                user = existing_user

            membership = OrganizationMembership.objects.create(
                organization=org,
                user=user,
                role=role,
                department=department,
                team=team,
                job_title=job_title,
                is_active=True,
            )
            BusinessActivityLog.objects.create(
                organization=org,
                actor=request.user,
                action="Added Employee",
                target_type="membership",
                target_name=email,
            )

        return Response(
            OrganizationMembershipSerializer(membership).data,
            status=status.HTTP_201_CREATED,
        )


class OrganizationMemberDetailView(APIView):
    """Retrieve employee details + learning history, or update role/team/status."""

    permission_classes = [IsOrganizationAdminOrManager]

    def get(self, request: Request, member_id: str) -> Response:
        org, requester_membership = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        member = get_object_or_404(
            OrganizationMembership.objects.select_related("user", "department", "team"),
            id=member_id,
            organization=org,
        )
        scoped_team_ids = _group_admin_team_ids(org, requester_membership, request.user)
        if scoped_team_ids is not None and member.team_id not in scoped_team_ids:
            return Response(
                {"detail": "Group Admins can only access employees in their assigned groups."},
                status=status.HTTP_403_FORBIDDEN,
            )

        enrollments = Enrollment.objects.select_related("course").filter(learner=member.user)
        assignments = BusinessCourseAssignment.objects.select_related("course").filter(
            organization=org, assignee_user=member.user
        )
        activities = BusinessActivityLog.objects.filter(organization=org, actor=member.user)[:20]
        certificates = [
            {
                "id": str(enr.id),
                "course_id": str(enr.course_id),
                "course_title": enr.course.title,
                "completed_at": enr.completed_at or enr.updated_at,
            }
            for enr in enrollments
            if enr.status == Enrollment.Status.COMPLETED or enr.progress_percent >= 100
        ]

        return Response(
            {
                "member": OrganizationMembershipSerializer(member).data,
                "enrollments": [
                    {
                        "id": str(enr.id),
                        "course_id": str(enr.course_id),
                        "course_title": enr.course.title,
                        "status": enr.status,
                        "progress_percent": enr.progress_percent,
                        "enrolled_at": enr.created_at,
                        "completed_at": enr.completed_at,
                    }
                    for enr in enrollments
                ],
                "assignments": BusinessCourseAssignmentSerializer(assignments, many=True).data,
                "certificates": certificates,
                "activities": BusinessActivityLogSerializer(activities, many=True).data,
            }
        )

    def patch(self, request: Request, member_id: str) -> Response:
        org, requester_membership = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        member = get_object_or_404(OrganizationMembership, id=member_id, organization=org)
        scoped_team_ids = _group_admin_team_ids(org, requester_membership, request.user)
        if scoped_team_ids is not None and member.team_id not in scoped_team_ids:
            return Response(
                {"detail": "Group Admins can only manage employees in their assigned groups."},
                status=status.HTTP_403_FORBIDDEN,
            )
        if (
            requester_membership
            and requester_membership.role == OrganizationMembership.Role.GROUP_ADMIN
            and request.data.get("role") in [OrganizationMembership.Role.ORG_ADMIN, OrganizationMembership.Role.MANAGER]
        ):
            return Response(
                {"detail": "Group Admins cannot assign Organization Admin or Manager roles."},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = OrganizationMembershipSerializer(member, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        BusinessActivityLog.objects.create(
            organization=org,
            actor=request.user,
            action="Updated Employee Profile",
            target_type="membership",
            target_name=member.user.email,
        )
        return Response(serializer.data)


class OrganizationInvitationListCreateView(generics.ListCreateAPIView):
    """List or send invitations to join the current organization."""

    permission_classes = [IsOrganizationAdminOrManager]
    serializer_class = OrganizationInvitationSerializer

    def get_queryset(self):
        org, _ = _resolve_org_for_request(self.request)
        if not org:
            return OrganizationInvitation.objects.none()
        return OrganizationInvitation.objects.select_related(
            "organization", "department", "team", "invited_by"
        ).filter(organization=org)

    def create(self, request: Request, *args, **kwargs) -> Response:
        org, membership = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        requested_role = request.data.get("role", OrganizationMembership.Role.EMPLOYEE)
        if (
            requested_role == OrganizationMembership.Role.ORG_ADMIN
            and membership
            and membership.role != OrganizationMembership.Role.ORG_ADMIN
        ):
            return Response(
                {"detail": "Only Organization Admins can invite another Organization Admin."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        invite = serializer.save(
            organization=org,
            invited_by=request.user,
            email=serializer.validated_data["email"].strip().lower(),
        )
        BusinessActivityLog.objects.create(
            organization=org,
            actor=request.user,
            action="Sent Invitation",
            target_type="invitation",
            target_name=invite.email,
        )
        return Response(
            OrganizationInvitationSerializer(invite).data,
            status=status.HTTP_201_CREATED,
        )


class OrganizationInvitationRevokeView(APIView):
    """Revoke a pending organization invitation."""

    permission_classes = [IsOrganizationAdminOrManager]

    def post(self, request: Request, invitation_id: str) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        invite = get_object_or_404(OrganizationInvitation, id=invitation_id, organization=org)
        if invite.status != OrganizationInvitation.Status.PENDING:
            return Response(
                {"detail": "Only pending invitations can be revoked."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        invite.status = OrganizationInvitation.Status.REVOKED
        invite.save(update_fields=["status", "updated_at"])
        return Response(OrganizationInvitationSerializer(invite).data)


class OrganizationInvitationResendView(APIView):
    """Resend an existing invitation by refreshing its expiry and logging a reminder."""

    permission_classes = [IsOrganizationAdminOrManager]

    def post(self, request: Request, invitation_id: str) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        invite = get_object_or_404(OrganizationInvitation, id=invitation_id, organization=org)
        if invite.status == OrganizationInvitation.Status.ACCEPTED:
            return Response(
                {"detail": "Accepted invitations cannot be resent."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        invite.status = OrganizationInvitation.Status.PENDING
        invite.expires_at = timezone.now() + timedelta(days=7)
        invite.save(update_fields=["status", "expires_at", "updated_at"])

        existing_user = User.objects.filter(email__iexact=invite.email).first()
        if existing_user:
            BusinessNotification.objects.create(
                organization=org,
                recipient=existing_user,
                kind=BusinessNotification.Kind.INVITATION,
                title=f"Invitation Reminder: {org.name}",
                message=f"You have been invited to join {org.name} on HRX Business.",
            )

        BusinessActivityLog.objects.create(
            organization=org,
            actor=request.user,
            action="Resent Invitation",
            target_type="invitation",
            target_name=invite.email,
        )
        return Response(OrganizationInvitationSerializer(invite).data)


class OrganizationMemberBulkImportView(APIView):
    """Bulk invite employees via CSV text or uploaded CSV file."""

    permission_classes = [IsOrganizationAdminOrManager]

    def post(self, request: Request) -> Response:
        org, membership = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        csv_text = str(request.data.get("csv_text", "")).strip()
        if not csv_text and "file" in request.FILES:
            csv_text = request.FILES["file"].read().decode("utf-8", errors="ignore")
        if not csv_text:
            return Response(
                {"detail": "Provide CSV content (email,full_name,role,job_title,team)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reader = csv.DictReader(io.StringIO(csv_text))
        created_count = 0
        skipped_count = 0
        errors: list[str] = []

        active_seats = OrganizationMembership.objects.filter(organization=org, is_active=True).count()
        pending_invites = OrganizationInvitation.objects.filter(
            organization=org, status=OrganizationInvitation.Status.PENDING
        ).count()
        available_seats = max(0, org.seat_limit - active_seats - pending_invites)

        teams_by_name = {t.name.lower(): t for t in Team.objects.filter(organization=org)}
        scoped_team_ids = _group_admin_team_ids(org, membership, request.user)

        for idx, row in enumerate(reader, start=2):
            email = (row.get("email") or "").strip().lower()
            full_name = (row.get("full_name") or "").strip()
            raw_role = (row.get("role") or "employee").strip().lower()
            job_title = (row.get("job_title") or "").strip()
            team_name = (row.get("team") or "").strip().lower()

            if not email or "@" not in email:
                errors.append(f"Row {idx}: Invalid email.")
                continue

            if OrganizationMembership.objects.filter(organization=org, user__email__iexact=email).exists() or (
                OrganizationInvitation.objects.filter(
                    organization=org, email=email, status=OrganizationInvitation.Status.PENDING
                ).exists()
            ):
                skipped_count += 1
                continue

            if created_count >= available_seats:
                errors.append(f"Row {idx}: Organization seat limit ({org.seat_limit}) reached.")
                break

            role = raw_role if raw_role in {
                OrganizationMembership.Role.EMPLOYEE,
                OrganizationMembership.Role.GROUP_ADMIN,
                OrganizationMembership.Role.MANAGER,
            } else OrganizationMembership.Role.EMPLOYEE

            if scoped_team_ids is not None:
                role = OrganizationMembership.Role.EMPLOYEE

            team_obj = teams_by_name.get(team_name) if team_name else None
            if scoped_team_ids is not None and (not team_obj or team_obj.id not in scoped_team_ids):
                team_obj = Team.objects.filter(id__in=scoped_team_ids).first()

            OrganizationInvitation.objects.create(
                organization=org,
                email=email,
                full_name=full_name,
                role=role,
                team=team_obj,
                job_title=job_title,
                invited_by=request.user,
            )
            created_count += 1

        if created_count > 0:
            BusinessActivityLog.objects.create(
                organization=org,
                actor=request.user,
                action=f"Bulk Invited {created_count} Employees",
                target_type="invitation",
                target_name="CSV Import",
            )

        return Response(
            {
                "created_count": created_count,
                "skipped_count": skipped_count,
                "errors": errors,
            },
            status=status.HTTP_201_CREATED if created_count > 0 else status.HTTP_200_OK,
        )


# ==============================================================================
# Business Course Browsing & Assignments
# ==============================================================================


class BusinessCourseCatalogView(generics.ListAPIView):
    """Browse published courses available for business assignment & employee learning."""

    permission_classes = [IsOrganizationMember]
    serializer_class = BusinessCourseSummarySerializer

    def get_queryset(self):
        qs = Course.objects.select_related("category", "instructor").filter(
            status=Course.Status.PUBLISHED
        )
        search = self.request.query_params.get("search", "").strip()
        category = self.request.query_params.get("category", "").strip()
        duration = self.request.query_params.get("duration", "").strip().lower()

        if search:
            qs = qs.filter(Q(title__icontains=search) | Q(description__icontains=search))
        if category and category != "all":
            qs = qs.filter(category__name__iexact=category)
        if duration == "short":
            qs = qs.filter(duration_minutes__lte=120)
        elif duration == "medium":
            qs = qs.filter(duration_minutes__gt=120, duration_minutes__lte=360)
        elif duration == "long":
            qs = qs.filter(duration_minutes__gt=360)

        sort = self.request.query_params.get("sort", "newest").strip().lower()
        if sort == "duration_asc":
            qs = qs.order_by("duration_minutes", "-created_at")
        elif sort == "duration_desc":
            qs = qs.order_by("-duration_minutes", "-created_at")
        elif sort == "title":
            qs = qs.order_by("title")
        else:
            qs = qs.order_by("-created_at")
        return qs

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        org, _ = _resolve_org_for_request(self.request)
        ctx["organization"] = org
        return ctx


class BusinessCourseDetailView(generics.RetrieveAPIView):
    """Retrieve a single published course for Business workspace detail view."""

    permission_classes = [IsOrganizationMember]
    serializer_class = BusinessCourseSummarySerializer
    lookup_url_kwarg = "course_id"

    def get_queryset(self):
        return Course.objects.select_related("category", "instructor").filter(
            status=Course.Status.PUBLISHED
        )

    def get_serializer_context(self):
        ctx = super().get_serializer_context()
        org, _ = _resolve_org_for_request(self.request)
        ctx["organization"] = org
        return ctx


class BusinessCourseAssignmentListCreateView(generics.ListCreateAPIView):
    """List or create course assignments for individual employees or teams."""

    permission_classes = [IsOrganizationAdminOrManager]
    serializer_class = BusinessCourseAssignmentSerializer

    def get_queryset(self):
        org, _ = _resolve_org_for_request(self.request)
        if not org:
            return BusinessCourseAssignment.objects.none()
        return BusinessCourseAssignment.objects.select_related(
            "course", "course__category", "assignee_user", "assignee_team", "assigned_by"
        ).filter(organization=org)

    def create(self, request: Request, *args, **kwargs) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assignee_user = serializer.validated_data.get("assignee_user")
        assignee_team = serializer.validated_data.get("assignee_team")

        if not assignee_user and not assignee_team:
            return Response(
                {"detail": "Provide either assignee_user or assignee_team."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if assignee_team and assignee_team.organization_id != org.id:
            return Response(
                {"detail": "Team does not belong to your organization."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if assignee_user and not OrganizationMembership.objects.filter(
            organization=org, user=assignee_user, is_active=True
        ).exists():
            return Response(
                {"detail": "Employee does not belong to your organization."},
                status=status.HTTP_403_FORBIDDEN,
            )

        with transaction.atomic():
            assignment = serializer.save(organization=org, assigned_by=request.user)
            course = assignment.course

            if assignee_user:
                _ensure_enrollment(assignee_user, course)
                target_label = assignee_user.email
            else:
                members = OrganizationMembership.objects.select_related("user").filter(
                    organization=org, team=assignee_team, is_active=True
                )
                for m in members:
                    _ensure_enrollment(m.user, course)
                target_label = f"Team: {assignee_team.name}"

            BusinessActivityLog.objects.create(
                organization=org,
                actor=request.user,
                action=f"Assigned Course to {target_label}",
                target_type="course",
                target_name=course.title,
            )

        return Response(
            BusinessCourseAssignmentSerializer(assignment).data,
            status=status.HTTP_201_CREATED,
        )


class BusinessCourseAssignmentDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or remove a business course assignment within the user's organization."""

    permission_classes = [IsOrganizationAdminOrManager]
    serializer_class = BusinessCourseAssignmentSerializer
    lookup_url_kwarg = "assignment_id"

    def get_queryset(self):
        org, _ = _resolve_org_for_request(self.request)
        if not org:
            return BusinessCourseAssignment.objects.none()
        return BusinessCourseAssignment.objects.filter(organization=org)


# ==============================================================================
# Learning Paths & Sequence Management
# ==============================================================================


class LearningPathListCreateView(generics.ListCreateAPIView):
    """List or create Learning Paths in the user's organization."""

    serializer_class = LearningPathSerializer

    def get_permissions(self):
        if self.request.method == "POST":
            return [IsOrganizationAdminOrManager()]
        return [IsOrganizationMember()]

    def get_queryset(self):
        org, membership = _resolve_org_for_request(self.request)
        if not org:
            return LearningPath.objects.none()
        qs = LearningPath.objects.prefetch_related(
            "path_courses__course__category", "assignments"
        ).filter(organization=org)
        if membership and membership.role == OrganizationMembership.Role.EMPLOYEE:
            qs = qs.filter(is_published=True)
        return qs

    def perform_create(self, serializer: LearningPathSerializer) -> None:
        org, _ = _resolve_org_for_request(self.request)
        lp = serializer.save(organization=org, created_by=self.request.user)
        BusinessActivityLog.objects.create(
            organization=org,
            actor=self.request.user,
            action="Created Learning Path",
            target_type="learning_path",
            target_name=lp.title,
        )


class LearningPathDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, publish/unpublish, or delete a Learning Path."""

    lookup_url_kwarg = "path_id"
    serializer_class = LearningPathSerializer

    def get_permissions(self):
        if self.request.method in ("PATCH", "PUT", "DELETE"):
            return [IsOrganizationAdminOrManager()]
        return [IsOrganizationMember()]

    def get_queryset(self):
        org, _ = _resolve_org_for_request(self.request)
        if not org:
            return LearningPath.objects.none()
        return LearningPath.objects.prefetch_related(
            "path_courses__course__category", "assignments"
        ).filter(organization=org)


class LearningPathCoursesManageView(APIView):
    """Add or reorder courses inside an organization's Learning Path."""

    permission_classes = [IsOrganizationAdminOrManager]

    def post(self, request: Request, path_id: str) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        lp = get_object_or_404(LearningPath, id=path_id, organization=org)

        # Support batch reorder if "items" list is passed
        if isinstance(request.data.get("items"), list):
            with transaction.atomic():
                for entry in request.data["items"]:
                    item_id = entry.get("id")
                    order_index = int(entry.get("order_index", 1))
                    LearningPathCourse.objects.filter(id=item_id, learning_path=lp).update(
                        order_index=order_index
                    )
            return Response(LearningPathSerializer(lp).data)

        course_id = request.data.get("course")
        course = get_object_or_404(Course, id=course_id)
        order_index = int(request.data.get("order_index") or (lp.path_courses.count() + 1))
        is_required = bool(request.data.get("is_required", True))

        item, _ = LearningPathCourse.objects.update_or_create(
            learning_path=lp,
            course=course,
            defaults={"order_index": order_index, "is_required": is_required},
        )
        return Response(LearningPathCourseSerializer(item).data, status=status.HTTP_201_CREATED)


class LearningPathCourseRemoveView(APIView):
    """Remove a course item from a Learning Path."""

    permission_classes = [IsOrganizationAdminOrManager]

    def delete(self, request: Request, path_id: str, item_id: str) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        lp = get_object_or_404(LearningPath, id=path_id, organization=org)
        item = get_object_or_404(LearningPathCourse, id=item_id, learning_path=lp)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class LearningPathAssignmentListCreateView(generics.ListCreateAPIView):
    """Assign Learning Paths to employees or teams with completion deadlines."""

    permission_classes = [IsOrganizationAdminOrManager]
    serializer_class = LearningPathAssignmentSerializer

    def get_queryset(self):
        org, _ = _resolve_org_for_request(self.request)
        if not org:
            return LearningPathAssignment.objects.none()
        return LearningPathAssignment.objects.select_related(
            "learning_path", "assignee_user", "assignee_team"
        ).filter(organization=org)

    def create(self, request: Request, *args, **kwargs) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        lp = serializer.validated_data["learning_path"]
        if lp.organization_id != org.id:
            return Response(
                {"detail": "Learning path does not belong to your organization."},
                status=status.HTTP_403_FORBIDDEN,
            )

        assignee_user = serializer.validated_data.get("assignee_user")
        assignee_team = serializer.validated_data.get("assignee_team")
        if not assignee_user and not assignee_team:
            return Response(
                {"detail": "Provide either assignee_user or assignee_team."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        with transaction.atomic():
            assignment = serializer.save(organization=org, assigned_by=request.user)
            courses = [item.course for item in lp.path_courses.select_related("course")]

            if assignee_user:
                for c in courses:
                    _ensure_enrollment(assignee_user, c)
            elif assignee_team:
                members = OrganizationMembership.objects.select_related("user").filter(
                    organization=org, team=assignee_team, is_active=True
                )
                for m in members:
                    for c in courses:
                        _ensure_enrollment(m.user, c)

            BusinessActivityLog.objects.create(
                organization=org,
                actor=request.user,
                action="Assigned Learning Path",
                target_type="learning_path",
                target_name=lp.title,
            )

        return Response(
            LearningPathAssignmentSerializer(assignment).data,
            status=status.HTTP_201_CREATED,
        )


# ==============================================================================
# Business Dashboard & Analytics (Real DB Aggregation + CSV Export)
# ==============================================================================


def _compute_org_analytics(org: Organization, range_key: str = "30d") -> dict:
    """Compute real database metrics for Business Dashboard & Analytics."""
    memberships = list(
        OrganizationMembership.objects.select_related("user", "department", "team").filter(
            organization=org
        )
    )
    active_memberships = [m for m in memberships if m.is_active]
    user_ids = [m.user_id for m in active_memberships]

    enrollments = list(
        Enrollment.objects.select_related("course", "course__category", "learner").filter(
            learner_id__in=user_ids,
            status__in=[Enrollment.Status.ACTIVE, Enrollment.Status.COMPLETED],
        )
    )

    now = timezone.now()
    if range_key == "7d":
        cutoff = now - timedelta(days=7)
    elif range_key == "90d":
        cutoff = now - timedelta(days=90)
    elif range_key == "30d":
        cutoff = now - timedelta(days=30)
    else:
        cutoff = None

    filtered_enrollments = (
        [e for e in enrollments if e.created_at >= cutoff] if cutoff else enrollments
    )

    total_employees = len(active_memberships)
    active_learner_ids = {e.learner_id for e in filtered_enrollments}
    active_learners = len(active_learner_ids)
    total_enrolled_courses = len(filtered_enrollments)
    completed_courses = sum(
        1
        for e in filtered_enrollments
        if e.status == Enrollment.Status.COMPLETED or e.progress_percent >= 100
    )
    pending_learning = max(0, total_enrolled_courses - completed_courses)
    overall_progress = (
        round(sum(e.progress_percent for e in filtered_enrollments) / total_enrolled_courses)
        if total_enrolled_courses > 0
        else 0
    )

    activity_qs = BusinessActivityLog.objects.select_related("actor").filter(organization=org)
    if cutoff:
        activity_qs = activity_qs.filter(created_at__gte=cutoff)
    activities = list(activity_qs[:50])
    total_learning_minutes = sum(a.learning_minutes for a in activities)
    learning_hours = round(total_learning_minutes / 60, 1)

    # Weekly activity buckets (last 7 days)
    weekly_activity = []
    for offset in range(6, -1, -1):
        day = (now - timedelta(days=offset)).date()
        day_logs = [a for a in activities if a.created_at.date() == day]
        day_minutes = sum(a.learning_minutes for a in day_logs)
        weekly_activity.append(
            {
                "label": day.strftime("%a"),
                "date": day.isoformat(),
                "minutes": day_minutes,
                "activities": len(day_logs),
            }
        )

    # Popular courses
    course_buckets: dict[str, dict] = {}
    for e in filtered_enrollments:
        cid = str(e.course_id)
        if cid not in course_buckets:
            course_buckets[cid] = {
                "course_id": cid,
                "title": e.course.title,
                "category": e.course.category.name if e.course.category else "",
                "enrollments": 0,
                "completions": 0,
                "progress_sum": 0,
            }
        course_buckets[cid]["enrollments"] += 1
        course_buckets[cid]["progress_sum"] += e.progress_percent
        if e.status == Enrollment.Status.COMPLETED or e.progress_percent >= 100:
            course_buckets[cid]["completions"] += 1

    popular_courses = sorted(
        [
            {
                "course_id": b["course_id"],
                "title": b["title"],
                "category": b["category"],
                "enrollments": b["enrollments"],
                "completions": b["completions"],
                "avg_progress": round(b["progress_sum"] / b["enrollments"]),
            }
            for b in course_buckets.values()
        ],
        key=lambda x: x["enrollments"],
        reverse=True,
    )[:10]

    # Team performance
    teams = list(Team.objects.filter(organization=org))
    team_performance = []
    for t in teams:
        t_member_ids = [m.user_id for m in active_memberships if m.team_id == t.id]
        t_enrs = [e for e in filtered_enrollments if e.learner_id in t_member_ids]
        t_completed = sum(
            1 for e in t_enrs if e.status == Enrollment.Status.COMPLETED or e.progress_percent >= 100
        )
        t_avg = round(sum(e.progress_percent for e in t_enrs) / len(t_enrs)) if t_enrs else 0
        team_performance.append(
            {
                "team_id": str(t.id),
                "team_name": t.name,
                "members_count": len(t_member_ids),
                "enrollments": len(t_enrs),
                "completed": t_completed,
                "avg_progress": t_avg,
            }
        )

    # Department performance
    departments = list(Department.objects.filter(organization=org))
    department_performance = []
    for d in departments:
        d_member_ids = [m.user_id for m in active_memberships if m.department_id == d.id]
        d_enrs = [e for e in filtered_enrollments if e.learner_id in d_member_ids]
        d_completed = sum(
            1 for e in d_enrs if e.status == Enrollment.Status.COMPLETED or e.progress_percent >= 100
        )
        d_avg = round(sum(e.progress_percent for e in d_enrs) / len(d_enrs)) if d_enrs else 0
        department_performance.append(
            {
                "department_id": str(d.id),
                "department_name": d.name,
                "members_count": len(d_member_ids),
                "enrollments": len(d_enrs),
                "completed": d_completed,
                "avg_progress": d_avg,
            }
        )

    # Individual employee performance
    employee_performance = []
    for m in active_memberships:
        m_enrs = [e for e in filtered_enrollments if e.learner_id == m.user_id]
        m_completed = sum(
            1 for e in m_enrs if e.status == Enrollment.Status.COMPLETED or e.progress_percent >= 100
        )
        m_avg = round(sum(e.progress_percent for e in m_enrs) / len(m_enrs)) if m_enrs else 0
        employee_performance.append(
            {
                "member_id": str(m.id),
                "email": m.user.email,
                "full_name": m.user.full_name or m.user.email,
                "department": m.department.name if m.department else "Unassigned",
                "team": m.team.name if m.team else "Unassigned",
                "enrolled_courses": len(m_enrs),
                "completed_courses": m_completed,
                "avg_progress": m_avg,
            }
        )

    # Learning path performance
    learning_paths = list(
        LearningPath.objects.prefetch_related("path_courses", "assignments").filter(organization=org)
    )
    learning_path_performance = [
        {
            "id": str(lp.id),
            "title": lp.title,
            "courses_count": lp.path_courses.count(),
            "assignments_count": lp.assignments.count(),
            "is_published": lp.is_published,
        }
        for lp in learning_paths
    ]

    pending_assignments_count = BusinessCourseAssignment.objects.filter(organization=org).count()
    seats_used = OrganizationMembership.objects.filter(organization=org, is_active=True).count()
    seats_available = max(0, org.seat_limit - seats_used)

    return {
        "range": range_key,
        "kpis": {
            "total_employees": total_employees,
            "active_learners": active_learners,
            "adoption_rate": round((active_learners / total_employees) * 100) if total_employees else 0,
            "total_enrolled_courses": total_enrolled_courses,
            "completed_courses": completed_courses,
            "certificates_count": completed_courses,
            "completion_rate": round((completed_courses / total_enrolled_courses) * 100)
            if total_enrolled_courses
            else 0,
            "pending_learning": pending_learning,
            "overall_progress": overall_progress,
            "learning_hours": learning_hours,
            "pending_assignments": pending_assignments_count,
            "seat_limit": org.seat_limit,
            "seats_used": seats_used,
            "seats_available": seats_available,
        },
        "weekly_activity": weekly_activity,
        "popular_courses": popular_courses,
        "team_performance": team_performance,
        "department_performance": department_performance,
        "employee_performance": employee_performance,
        "learning_path_performance": learning_path_performance,
        "recent_activities": BusinessActivityLogSerializer(activities[:10], many=True).data,
    }


class BusinessDashboardView(APIView):
    """Real database-backed Business Dashboard endpoint."""

    permission_classes = [IsOrganizationMember]

    def get(self, request: Request) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response(_compute_org_analytics(org, range_key="30d"))


class BusinessAnalyticsView(APIView):
    """Detailed Business Analytics with date-range filtering."""

    permission_classes = [IsOrganizationAdminOrManager]

    def get(self, request: Request) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
        range_key = request.query_params.get("range", "30d").strip().lower()
        return Response(_compute_org_analytics(org, range_key=range_key))


class BusinessAnalyticsCSVExportView(APIView):
    """Export organization employee learning analytics as a real CSV file."""

    permission_classes = [IsOrganizationAdminOrManager]

    def get(self, request: Request) -> HttpResponse:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        range_key = request.query_params.get("range", "30d").strip().lower()
        data = _compute_org_analytics(org, range_key=range_key)

        response = HttpResponse(content_type="text/csv")
        response["Content-Disposition"] = f'attachment; filename="{org.slug}-learning-report.csv"'

        writer = csv.writer(response)
        writer.writerow(
            [
                "Employee Name",
                "Email",
                "Department",
                "Team",
                "Enrolled Courses",
                "Completed Courses",
                "Average Progress (%)",
            ]
        )
        for row in data["employee_performance"]:
            writer.writerow(
                [
                    row["full_name"],
                    row["email"],
                    row["department"],
                    row["team"],
                    row["enrolled_courses"],
                    row["completed_courses"],
                    row["avg_progress"],
                ]
            )
        return response


# ==============================================================================
# Business Employee Learning Experience
# ==============================================================================


class BusinessEmployeeLearningView(APIView):
    """Dedicated employee learning view: assigned courses, learning paths, and activity."""

    permission_classes = [IsOrganizationMember]

    def get(self, request: Request) -> Response:
        org, membership = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        user = request.user
        team_id = membership.team_id if membership else None

        course_assignments = BusinessCourseAssignment.objects.select_related(
            "course", "course__category", "assigned_by"
        ).filter(organization=org).filter(
            Q(assignee_user=user) | (Q(assignee_team_id=team_id) if team_id else Q(pk__isnull=True))
        )

        enrollments_by_course = {
            e.course_id: e
            for e in Enrollment.objects.filter(
                learner=user,
                status__in=[Enrollment.Status.ACTIVE, Enrollment.Status.COMPLETED],
            )
        }

        assigned_courses = []
        seen_course_ids = set()
        for a in course_assignments:
            if a.course_id in seen_course_ids:
                continue
            seen_course_ids.add(a.course_id)
            enr = enrollments_by_course.get(a.course_id)
            progress = enr.progress_percent if enr else 0
            enr_status = enr.status if enr else "active"
            assigned_courses.append(
                {
                    "assignment_id": str(a.id),
                    "course_id": str(a.course_id),
                    "title": a.course.title,
                    "description": a.course.description,
                    "category": a.course.category.name if a.course.category else "",
                    "duration_minutes": a.course.duration_minutes,
                    "due_date": a.due_date,
                    "message": a.message,
                    "is_mandatory": a.is_mandatory,
                    "progress_percent": progress,
                    "status": "completed" if (enr_status == Enrollment.Status.COMPLETED or progress >= 100) else ("in_progress" if progress > 0 else "pending"),
                }
            )

        lp_assignments = LearningPathAssignment.objects.select_related("learning_path").prefetch_related(
            "learning_path__path_courses__course"
        ).filter(organization=org, learning_path__is_published=True).filter(
            Q(assignee_user=user) | (Q(assignee_team_id=team_id) if team_id else Q(pk__isnull=True))
        )

        assigned_paths = []
        seen_path_ids = set()
        for lpa in lp_assignments:
            lp = lpa.learning_path
            if lp.id in seen_path_ids:
                continue
            seen_path_ids.add(lp.id)
            items = []
            progress_total = 0
            for item in lp.path_courses.all():
                enr = enrollments_by_course.get(item.course_id)
                c_prog = enr.progress_percent if enr else 0
                progress_total += c_prog
                items.append(
                    {
                        "course_id": str(item.course_id),
                        "title": item.course.title,
                        "order_index": item.order_index,
                        "is_required": item.is_required,
                        "progress_percent": c_prog,
                        "completed": bool(enr and (enr.status == Enrollment.Status.COMPLETED or c_prog >= 100)),
                    }
                )
            avg_prog = round(progress_total / len(items)) if items else 0
            assigned_paths.append(
                {
                    "assignment_id": str(lpa.id),
                    "learning_path_id": str(lp.id),
                    "title": lp.title,
                    "description": lp.description,
                    "category": lp.category,
                    "level": lp.level,
                    "estimated_hours": lp.estimated_hours,
                    "due_date": lpa.due_date,
                    "message": lpa.message,
                    "progress_percent": avg_prog,
                    "courses": items,
                }
            )

        activities = BusinessActivityLog.objects.filter(organization=org, actor=user)[:15]
        completed_count = sum(
            1
            for e in enrollments_by_course.values()
            if e.status == Enrollment.Status.COMPLETED or e.progress_percent >= 100
        )

        return Response(
            {
                "organization_name": org.name,
                "assigned_courses": assigned_courses,
                "assigned_learning_paths": assigned_paths,
                "completed_courses_count": completed_count,
                "recent_activities": BusinessActivityLogSerializer(activities, many=True).data,
            }
        )


# ==============================================================================
# Organization Employee Assignments & Quizzes Management
# ==============================================================================


class BusinessEmployeeAssignmentListCreateView(APIView):
    """List or create organization-scoped assignments for employees or teams."""

    permission_classes = [IsOrganizationMember]

    def get(self, request: Request) -> Response:
        org, membership = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        qs = (
            BusinessEmployeeAssignment.objects.select_related(
                "course", "course__category", "assignee_user", "assignee_team", "assigned_by"
            )
            .prefetch_related("submissions__employee", "submissions__graded_by")
            .filter(organization=org)
        )

        is_manager = bool(
            membership and membership.role in [OrganizationMembership.Role.ORG_ADMIN, OrganizationMembership.Role.MANAGER]
        )
        if not is_manager:
            team_id = membership.team_id if membership else None
            qs = qs.filter(
                Q(assignee_user=request.user)
                | (Q(assignee_team_id=team_id) if team_id else Q(pk__isnull=True))
            )

        search = request.query_params.get("search", "").strip()
        course_id = request.query_params.get("course", "").strip()
        employee_id = request.query_params.get("employee", "").strip()
        team_id_param = request.query_params.get("team", "").strip()
        status_filter = request.query_params.get("status", "").strip().lower()

        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(course__title__icontains=search)
            )
        if course_id and course_id != "all":
            qs = qs.filter(course_id=course_id)
        if employee_id and employee_id != "all":
            qs = qs.filter(assignee_user_id=employee_id)
        if team_id_param and team_id_param != "all":
            qs = qs.filter(assignee_team_id=team_id_param)

        serialized = BusinessEmployeeAssignmentSerializer(qs, many=True).data
        if status_filter and status_filter != "all":
            serialized = [item for item in serialized if item["overall_status"] == status_filter]

        return Response({"results": serialized})

    def post(self, request: Request) -> Response:
        org, membership = _resolve_org_for_request(request)
        if not org or not membership or membership.role not in [
            OrganizationMembership.Role.ORG_ADMIN,
            OrganizationMembership.Role.MANAGER,
        ]:
            return Response(
                {"detail": "Only Organization Admins or Managers can create assignments."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = BusinessEmployeeAssignmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assignee_user = serializer.validated_data.get("assignee_user")
        assignee_team = serializer.validated_data.get("assignee_team")

        if not assignee_user and not assignee_team:
            return Response(
                {"detail": "Provide either assignee_user or assignee_team."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if assignee_team and assignee_team.organization_id != org.id:
            return Response(
                {"detail": "Team does not belong to your organization."},
                status=status.HTTP_403_FORBIDDEN,
            )

        if assignee_user and not OrganizationMembership.objects.filter(
            organization=org, user=assignee_user, is_active=True
        ).exists():
            return Response(
                {"detail": "Employee does not belong to your organization."},
                status=status.HTTP_403_FORBIDDEN,
            )

        with transaction.atomic():
            assignment = serializer.save(organization=org, assigned_by=request.user)
            target_users = []
            if assignee_user:
                target_users = [assignee_user]
            elif assignee_team:
                target_users = [
                    m.user
                    for m in OrganizationMembership.objects.select_related("user").filter(
                        organization=org, team=assignee_team, is_active=True
                    )
                ]
            for emp in target_users:
                BusinessEmployeeAssignmentSubmission.objects.get_or_create(
                    assignment=assignment,
                    employee=emp,
                    defaults={"status": BusinessEmployeeAssignmentSubmission.Status.PENDING},
                )
            BusinessActivityLog.objects.create(
                organization=org,
                actor=request.user,
                action="Created Assignment",
                target_type="assignment",
                target_name=assignment.title,
            )

        return Response(
            BusinessEmployeeAssignmentSerializer(assignment).data,
            status=status.HTTP_201_CREATED,
        )


class BusinessEmployeeAssignmentDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or delete an organization assignment."""

    permission_classes = [IsOrganizationAdminOrManager]
    serializer_class = BusinessEmployeeAssignmentSerializer
    lookup_url_kwarg = "assignment_id"

    def get_queryset(self):
        org, _ = _resolve_org_for_request(self.request)
        if not org:
            return BusinessEmployeeAssignment.objects.none()
        return BusinessEmployeeAssignment.objects.filter(organization=org)


class BusinessAssignmentSubmitView(APIView):
    """Allow an organization employee to submit work for an assigned task."""

    permission_classes = [IsOrganizationMember]

    def post(self, request: Request, assignment_id) -> Response:
        org, membership = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        assignment = get_object_or_404(BusinessEmployeeAssignment, id=assignment_id, organization=org)
        team_id = membership.team_id if membership else None
        is_assigned = assignment.assignee_user_id == request.user.id or (
            team_id is not None and assignment.assignee_team_id == team_id
        )
        if not is_assigned:
            return Response(
                {"detail": "This assignment is not assigned to you."},
                status=status.HTTP_403_FORBIDDEN,
            )

        submission_text = str(request.data.get("submission_text", "")).strip()
        attachment_url = str(request.data.get("attachment_url", "")).strip()
        if not submission_text and not attachment_url:
            return Response(
                {"detail": "Provide submission text or an attachment URL."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        submission, _ = BusinessEmployeeAssignmentSubmission.objects.update_or_create(
            assignment=assignment,
            employee=request.user,
            defaults={
                "submission_text": submission_text,
                "attachment_url": attachment_url,
                "status": BusinessEmployeeAssignmentSubmission.Status.SUBMITTED,
                "submitted_at": timezone.now(),
            },
        )
        BusinessActivityLog.objects.create(
            organization=org,
            actor=request.user,
            action="Submitted Assignment",
            target_type="assignment",
            target_name=assignment.title,
        )
        return Response(BusinessEmployeeAssignmentSubmissionSerializer(submission).data)


class BusinessAssignmentSubmissionGradeView(APIView):
    """Allow an Organization Admin or Manager to grade an employee submission."""

    permission_classes = [IsOrganizationAdminOrManager]

    def post(self, request: Request, submission_id) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        submission = get_object_or_404(
            BusinessEmployeeAssignmentSubmission.objects.select_related("assignment"),
            id=submission_id,
            assignment__organization=org,
        )

        raw_score = request.data.get("score")
        feedback = str(request.data.get("feedback", "")).strip()
        try:
            score = int(raw_score)
        except (TypeError, ValueError):
            return Response({"detail": "Score must be an integer."}, status=status.HTTP_400_BAD_REQUEST)

        if score < 0 or score > submission.assignment.max_marks:
            return Response(
                {"detail": f"Score must be between 0 and {submission.assignment.max_marks}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        submission.score = score
        submission.feedback = feedback
        submission.status = BusinessEmployeeAssignmentSubmission.Status.GRADED
        submission.graded_at = timezone.now()
        submission.graded_by = request.user
        submission.save()

        BusinessActivityLog.objects.create(
            organization=org,
            actor=request.user,
            action=f"Graded Assignment ({score}/{submission.assignment.max_marks})",
            target_type="assignment",
            target_name=submission.assignment.title,
        )
        return Response(BusinessEmployeeAssignmentSubmissionSerializer(submission).data)


class BusinessQuizListCreateView(APIView):
    """List or create organization-scoped quizzes and monitor employee attempts."""

    permission_classes = [IsOrganizationMember]

    def get(self, request: Request) -> Response:
        org, membership = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        qs = (
            BusinessQuiz.objects.select_related("course", "course__category")
            .prefetch_related("attempts__employee")
            .filter(organization=org)
        )
        is_manager = bool(
            membership and membership.role in [OrganizationMembership.Role.ORG_ADMIN, OrganizationMembership.Role.MANAGER]
        )
        if not is_manager:
            qs = qs.filter(is_published=True)

        search = request.query_params.get("search", "").strip()
        course_id = request.query_params.get("course", "").strip()
        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(course__title__icontains=search)
            )
        if course_id and course_id != "all":
            qs = qs.filter(course_id=course_id)

        return Response({"results": BusinessQuizSerializer(qs, many=True).data})

    def post(self, request: Request) -> Response:
        org, membership = _resolve_org_for_request(request)
        if not org or not membership or membership.role not in [
            OrganizationMembership.Role.ORG_ADMIN,
            OrganizationMembership.Role.MANAGER,
        ]:
            return Response(
                {"detail": "Only Organization Admins or Managers can create quizzes."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = BusinessQuizSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        with transaction.atomic():
            quiz = serializer.save(organization=org, created_by=request.user)
            BusinessActivityLog.objects.create(
                organization=org,
                actor=request.user,
                action="Created Quiz",
                target_type="quiz",
                target_name=quiz.title,
            )
        return Response(BusinessQuizSerializer(quiz).data, status=status.HTTP_201_CREATED)


class BusinessQuizDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or delete an organization quiz."""

    permission_classes = [IsOrganizationAdminOrManager]
    serializer_class = BusinessQuizSerializer
    lookup_url_kwarg = "quiz_id"

    def get_queryset(self):
        org, _ = _resolve_org_for_request(self.request)
        if not org:
            return BusinessQuiz.objects.none()
        return BusinessQuiz.objects.filter(organization=org)


class BusinessQuizSubmitView(APIView):
    """Allow an organization employee to submit a quiz attempt and record score."""

    permission_classes = [IsOrganizationMember]

    def post(self, request: Request, quiz_id: str) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        quiz = get_object_or_404(BusinessQuiz, id=quiz_id, organization=org, is_published=True)
        answers = request.data.get("answers") or {}
        questions = quiz.questions or []

        if questions and isinstance(answers, dict):
            correct = 0
            for idx, q in enumerate(questions):
                expected = q.get("correct_index") if isinstance(q, dict) else None
                given = answers.get(str(idx))
                if expected is not None and given == expected:
                    correct += 1
            score_pct = round((correct / len(questions)) * 100)
        else:
            raw_score = request.data.get("score_pct", 100)
            try:
                score_pct = max(0, min(100, int(raw_score)))
            except (TypeError, ValueError):
                score_pct = 100

        passed = score_pct >= quiz.passing_score_pct
        attempt, _ = BusinessQuizAttempt.objects.update_or_create(
            quiz=quiz,
            employee=request.user,
            defaults={
                "status": BusinessQuizAttempt.Status.COMPLETED,
                "score_pct": score_pct,
                "passed": passed,
                "answers": answers if isinstance(answers, dict) else {},
                "completed_at": timezone.now(),
            },
        )
        BusinessActivityLog.objects.create(
            organization=org,
            actor=request.user,
            action=f"Completed Quiz ({score_pct}%)",
            target_type="quiz",
            target_name=quiz.title,
        )
        return Response(BusinessQuizAttemptSerializer(attempt).data)


class BusinessCertificatesView(APIView):
    """Return completed course certificates for the organization or employee."""

    permission_classes = [IsOrganizationMember]

    def get(self, request: Request) -> Response:
        org, membership = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        is_manager = bool(
            membership and membership.role in [OrganizationMembership.Role.ORG_ADMIN, OrganizationMembership.Role.MANAGER]
        )
        member_user_ids = list(
            OrganizationMembership.objects.filter(organization=org, is_active=True).values_list(
                "user_id", flat=True
            )
        )
        enr_qs = Enrollment.objects.select_related("course", "course__category", "learner").filter(
            learner_id__in=member_user_ids,
            status=Enrollment.Status.COMPLETED,
        )
        if not is_manager:
            enr_qs = enr_qs.filter(learner=request.user)

        certificates = [
            {
                "id": str(enr.id),
                "course_id": str(enr.course_id),
                "course_title": enr.course.title,
                "category": enr.course.category.name if enr.course.category else "Training",
                "learner_name": enr.learner.full_name or enr.learner.email,
                "learner_email": enr.learner.email,
                "completed_at": enr.completed_at or enr.updated_at,
                "organization_name": org.name,
            }
            for enr in enr_qs
        ]
        return Response({"results": certificates})


class BusinessDemoDataView(APIView):
    """Controlled seed/clear endpoint for isolated Organization Admin demonstration data."""

    permission_classes = [IsOrganizationAdmin]

    def get(self, request: Request) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
        return Response({"has_demo_data": has_organization_demo_data(org)})

    def post(self, request: Request) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
        summary = seed_organization_demo_data(org, request.user)
        return Response(
            {"has_demo_data": True, "summary": summary},
            status=status.HTTP_201_CREATED,
        )

    def delete(self, request: Request) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
        summary = clear_organization_demo_data(org)
        return Response({"has_demo_data": False, "summary": summary})


# ==============================================================================
# Company-Specific Custom Courses & Notifications
# ==============================================================================


class OrganizationCustomCourseListCreateView(APIView):
    """List or create company-specific custom courses with videos, PDFs, slides, and quizzes."""

    permission_classes = [IsOrganizationMember]

    def get(self, request: Request) -> Response:
        org, membership = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
        qs = OrganizationCustomCourse.objects.prefetch_related("lessons").filter(organization=org)
        is_manager = bool(
            membership
            and membership.role
            in {
                OrganizationMembership.Role.ORG_ADMIN,
                OrganizationMembership.Role.MANAGER,
                OrganizationMembership.Role.GROUP_ADMIN,
            }
        )
        if not is_manager:
            qs = qs.filter(is_published=True)
        return Response({"results": OrganizationCustomCourseSerializer(qs, many=True).data})

    def post(self, request: Request) -> Response:
        org, membership = _resolve_org_for_request(request)
        if not org or not membership or membership.role not in {
            OrganizationMembership.Role.ORG_ADMIN,
            OrganizationMembership.Role.MANAGER,
        }:
            return Response(
                {"detail": "Only Organization Admins or Managers can create custom courses."},
                status=status.HTTP_403_FORBIDDEN,
            )
        serializer = OrganizationCustomCourseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        course = serializer.save(organization=org, created_by=request.user)
        BusinessActivityLog.objects.create(
            organization=org,
            actor=request.user,
            action="Created Custom Course",
            target_type="custom_course",
            target_name=course.title,
        )
        return Response(OrganizationCustomCourseSerializer(course).data, status=status.HTTP_201_CREATED)


class OrganizationCustomCourseDetailView(generics.RetrieveUpdateDestroyAPIView):
    """Retrieve, update, or delete an organization custom course."""

    permission_classes = [IsOrganizationAdminOrManager]
    serializer_class = OrganizationCustomCourseSerializer
    lookup_url_kwarg = "course_id"

    def get_queryset(self):
        org, _ = _resolve_org_for_request(self.request)
        if not org:
            return OrganizationCustomCourse.objects.none()
        return OrganizationCustomCourse.objects.prefetch_related("lessons").filter(organization=org)


class OrganizationCustomLessonCreateView(APIView):
    """Add a video, PDF, slide, or quiz lesson to a custom course."""

    permission_classes = [IsOrganizationAdminOrManager]

    def post(self, request: Request, course_id: str) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
        course = get_object_or_404(OrganizationCustomCourse, id=course_id, organization=org)
        serializer = OrganizationCustomLessonSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        lesson = serializer.save(custom_course=course)
        return Response(OrganizationCustomLessonSerializer(lesson).data, status=status.HTTP_201_CREATED)


class OrganizationCustomLessonDeleteView(APIView):
    """Remove a lesson from a company-specific custom course."""

    permission_classes = [IsOrganizationAdminOrManager]

    def delete(self, request: Request, course_id: str, lesson_id: str) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
        lesson = get_object_or_404(
            OrganizationCustomLesson,
            id=lesson_id,
            custom_course_id=course_id,
            custom_course__organization=org,
        )
        lesson.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class BusinessNotificationListView(APIView):
    """List or mark read workspace notifications for the authenticated organization member."""

    permission_classes = [IsOrganizationMember]

    def get(self, request: Request) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
        qs = BusinessNotification.objects.filter(organization=org, recipient=request.user)[:30]
        return Response({"results": BusinessNotificationSerializer(qs, many=True).data})

    def post(self, request: Request) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)
        BusinessNotification.objects.filter(
            organization=org, recipient=request.user, is_read=False
        ).update(is_read=True)
        return Response({"marked_read": True})


class BusinessSendDueRemindersView(APIView):
    """Send due-date reminders for pending/overdue course and coursework assignments."""

    permission_classes = [IsOrganizationAdminOrManager]

    def post(self, request: Request) -> Response:
        org, _ = _resolve_org_for_request(request)
        if not org:
            return Response({"detail": "Organization not found."}, status=status.HTTP_404_NOT_FOUND)

        sent_count = 0
        today = timezone.localdate()
        upcoming_cutoff = today + timedelta(days=7)

        pending_subs = BusinessEmployeeAssignmentSubmission.objects.select_related(
            "assignment", "employee"
        ).filter(
            assignment__organization=org,
            status=BusinessEmployeeAssignmentSubmission.Status.PENDING,
            assignment__due_date__isnull=False,
            assignment__due_date__lte=upcoming_cutoff,
        )
        for sub in pending_subs:
            BusinessNotification.objects.create(
                organization=org,
                recipient=sub.employee,
                kind=BusinessNotification.Kind.DUE_DATE_REMINDER,
                title=f"Assignment Due Reminder: {sub.assignment.title}",
                message=f"Due date: {sub.assignment.due_date}. Please submit your work in HRX Business.",
            )
            sent_count += 1

        BusinessActivityLog.objects.create(
            organization=org,
            actor=request.user,
            action=f"Sent {sent_count} Due-Date Reminders",
            target_type="notification",
            target_name="Due-Date Reminders",
        )
        return Response({"sent_count": sent_count})


class OrganizationRegistrationView(generics.CreateAPIView):
    """Allow authenticated learners to register an organization."""

    serializer_class = OrganizationRegistrationSerializer
    permission_classes = [IsAuthenticated, IsLearner]


class MyOrganizationView(generics.RetrieveAPIView):
    """Return the organization owned by (or joined by) the authenticated learner."""

    serializer_class = OrganizationDetailSerializer
    permission_classes = [IsAuthenticated, IsLearner]

    def get_object(self):
        return _require_user_org(self.request.user)


class MyOrganizationSeatSummaryView(APIView):
    """Return authoritative seat utilization metrics for the user's organization."""

    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request):
        org = _require_user_org(request.user)
        summary = get_seat_summary(org)
        summary["organization_id"] = str(org.id)
        summary["organization_name"] = org.name
        summary["my_role"] = get_user_org_role(request.user, org)
        return Response(summary, status=status.HTTP_200_OK)


class MyOrganizationAdoptionView(APIView):
    """Return all-time adoption funnel for the managed organization."""

    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request):
        organization = _require_managed_org(request.user)

        payload = get_organization_adoption_funnel(
            organization=organization,
        )

        return Response(payload)


class MyOrganizationActivityView(APIView):
    """Return real User Activity Dashboard analytics for the managed organization."""

    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request):
        org = _require_managed_org(request.user)
        range_key, start_date, end_date = parse_activity_date_range(
            request.query_params
        )
        payload = get_organization_user_activity(
            organization=org,
            range_key=range_key,
            start_date=start_date,
            end_date=end_date,
        )
        return Response(payload, status=status.HTTP_200_OK)


class MyOrganizationMembersView(generics.ListAPIView):
    """List members of the authenticated user's organization with search & filters."""

    serializer_class = OrganizationMemberSerializer
    permission_classes = [IsAuthenticated, IsLearner]

    def get_queryset(self):
        org = _require_managed_org(self.request.user)
        qs = (
            OrganizationMembership.objects.filter(organization=org)
            .select_related("user")
            .order_by("role", "-joined_at", "-created_at")
        )

        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(email__icontains=search) | Q(user__full_name__icontains=search)
            )

        status_filter = (self.request.query_params.get("status") or "").strip().lower()
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)

        role_filter = (self.request.query_params.get("role") or "").strip().lower()
        if role_filter and role_filter != "all":
            qs = qs.filter(role=role_filter)

        return qs


class RemoveOrganizationMemberView(APIView):
    """Remove an active organization member and release their seat."""

    permission_classes = [IsAuthenticated, IsLearner]

    def post(self, request, pk):
        org = _require_managed_org(request.user)
        membership = remove_organization_member(
            organization=org,
            membership_id=pk,
            actor=request.user,
        )
        return Response(
            {
                "detail": "Member removed and seat released successfully.",
                "member": OrganizationMemberSerializer(membership).data,
                "seat_summary": get_seat_summary(org),
            },
            status=status.HTTP_200_OK,
        )


class MyOrganizationInvitationsView(generics.ListCreateAPIView):
    """List or create team member invitations for the managed organization."""

    serializer_class = TeamInvitationSerializer
    permission_classes = [IsAuthenticated, IsLearner]

    def get_queryset(self):
        org = _require_managed_org(self.request.user)
        expire_stale_invitations(org)
        qs = (
            TeamInvitation.objects.filter(organization=org)
            .select_related("invited_by")
            .order_by("-created_at")
        )
        status_filter = (self.request.query_params.get("status") or "").strip().lower()
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        return qs

    def create(self, request, *args, **kwargs):
        org = _require_managed_org(request.user)
        serializer = CreateTeamInvitationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        invitation, delivery = create_team_invitation(
            organization=org,
            actor=request.user,
            email=serializer.validated_data["email"],
            role=serializer.validated_data["role"],
        )

        return Response(
            {
                "detail": (
                    "Invitation created and email sent."
                    if delivery["email_sent"]
                    else "Invitation created."
                ),
                "invitation": TeamInvitationSerializer(invitation).data,
                "seat_summary": get_seat_summary(org),
                **delivery,
            },
            status=status.HTTP_201_CREATED,
        )


class ResendTeamInvitationView(APIView):
    """Resend an invitation with a fresh single-use token and extended expiry."""

    permission_classes = [IsAuthenticated, IsLearner]

    def post(self, request, pk):
        org = _require_managed_org(request.user)
        invitation, delivery = resend_team_invitation(
            organization=org,
            invitation_id=pk,
            actor=request.user,
        )
        return Response(
            {
                "detail": (
                    "Invitation resent successfully."
                    if delivery["email_sent"]
                    else "Invitation refreshed."
                ),
                "invitation": TeamInvitationSerializer(invitation).data,
                "seat_summary": get_seat_summary(org),
                **delivery,
            },
            status=status.HTTP_200_OK,
        )


class CancelTeamInvitationView(APIView):
    """Cancel a pending invitation and release its reserved seat."""

    permission_classes = [IsAuthenticated, IsLearner]

    def post(self, request, pk):
        org = _require_managed_org(request.user)
        invitation = cancel_team_invitation(
            organization=org,
            invitation_id=pk,
            actor=request.user,
        )
        return Response(
            {
                "detail": "Invitation cancelled and seat released.",
                "invitation": TeamInvitationSerializer(invitation).data,
                "seat_summary": get_seat_summary(org),
            },
            status=status.HTTP_200_OK,
        )


class PublicTeamInvitationDetailView(APIView):
    """Return minimal, non-private invitation metadata for a given token."""

    permission_classes = [AllowAny]

    def get(self, request, token):
        invitation = get_invitation_by_raw_token(token)
        if invitation is None:
            return Response(
                {"detail": "This invitation link is invalid."},
                status=status.HTTP_404_NOT_FOUND,
            )

        now = timezone.now()
        effective_status = invitation.status
        is_expired = invitation.expires_at <= now
        if effective_status == TeamInvitation.Status.PENDING and is_expired:
            invitation.status = TeamInvitation.Status.EXPIRED
            invitation.save(update_fields=["status", "updated_at"])
            effective_status = TeamInvitation.Status.EXPIRED

        email_matches = None
        if request.user and request.user.is_authenticated:
            email_matches = (
                request.user.email.strip().lower() == invitation.email.strip().lower()
            )

        return Response(
            {
                "organization_name": invitation.organization.name,
                "role": invitation.role,
                "role_display": invitation.get_role_display(),
                "masked_email": mask_email(invitation.email),
                "status": effective_status,
                "expires_at": invitation.expires_at,
                "is_expired": is_expired,
                "email_matches": email_matches,
            },
            status=status.HTTP_200_OK,
        )


class AcceptTeamInvitationView(APIView):
    """Accept a single-use invitation for the matching authenticated learner."""

    permission_classes = [IsAuthenticated, IsLearner]

    def post(self, request, token):
        membership = accept_team_invitation(raw_token=token, user=request.user)
        return Response(
            {
                "detail": f"Welcome to {membership.organization.name}!",
                "organization_name": membership.organization.name,
                "membership": OrganizationMemberSerializer(membership).data,
            },
            status=status.HTTP_200_OK,
        )


class DeclineTeamInvitationView(APIView):
    """Decline a pending invitation for the matching authenticated learner."""

    permission_classes = [IsAuthenticated, IsLearner]

    def post(self, request, token):
        invitation = decline_team_invitation(raw_token=token, user=request.user)
        return Response(
            {
                "detail": "Invitation declined.",
                "status": invitation.status,
            },
            status=status.HTTP_200_OK,
        )


class EligibleTeamCoursesView(generics.ListAPIView):
    """List published courses explicitly eligible for Team Plan assignment."""

    serializer_class = EligibleTeamCourseSerializer
    permission_classes = [IsAuthenticated, IsLearner]

    def get_queryset(self):
        _require_managed_org(self.request.user)
        qs = (
            TeamCourse.objects.filter(
                status=TeamCourse.Status.PUBLISHED,
                is_subscription_eligible=True,
            )
            .select_related("instructor")
            .order_by("title")
        )
        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(title__icontains=search) | Q(category__icontains=search)
            )
        return qs


class TeamCourseAssignmentsView(generics.ListCreateAPIView):
    """List or assign eligible courses to active organization members."""

    serializer_class = TeamCourseAssignmentSerializer
    permission_classes = [IsAuthenticated, IsLearner]

    def get_queryset(self):
        org = _require_managed_org(self.request.user)
        qs = (
            TeamCourseAssignment.objects.filter(organization=org)
            .select_related(
                "course",
                "membership",
                "membership__user",
                "assigned_by",
                "enrollment",
            )
            .order_by("-created_at")
        )
        status_filter = (self.request.query_params.get("status") or "").strip().lower()
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        return qs

    def create(self, request, *args, **kwargs):
        org = _require_managed_org(request.user)
        serializer = CreateTeamCourseAssignmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        assignment = assign_course_to_member(
            organization=org,
            membership_id=serializer.validated_data["membership_id"],
            course_id=serializer.validated_data["course_id"],
            actor=request.user,
        )
        return Response(
            {
                "detail": "Course assigned successfully.",
                "assignment": TeamCourseAssignmentSerializer(assignment).data,
            },
            status=status.HTTP_201_CREATED,
        )


class RevokeTeamCourseAssignmentView(APIView):
    """Revoke a Team Plan course assignment while preserving individual purchases."""

    permission_classes = [IsAuthenticated, IsLearner]

    def post(self, request, pk):
        org = _require_managed_org(request.user)
        assignment = revoke_team_course_assignment(
            organization=org,
            assignment_id=pk,
            actor=request.user,
        )
        return Response(
            {
                "detail": "Course assignment revoked successfully.",
                "assignment": TeamCourseAssignmentSerializer(assignment).data,
            },
            status=status.HTTP_200_OK,
        )


class RequestTeamRenewalView(APIView):
    """Allow an organization owner to request renewal via the manual payment workflow."""

    permission_classes = [IsAuthenticated, IsLearner]

    def post(self, request):
        org = _require_owned_org(request.user)
        serializer = RequestTeamRenewalSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        renewal = request_team_subscription_renewal(
            organization=org,
            actor=request.user,
            seat_count=serializer.validated_data.get("seat_count"),
            billing_interval=serializer.validated_data.get("billing_interval"),
        )
        message = (
            "Renewal created with your agreed pricing. Please submit manual payment proof."
            if renewal.status == TeamSubscription.Status.PENDING_PAYMENT
            else "Renewal request submitted. HRX will confirm pricing shortly."
        )
        return Response(
            {
                "detail": message,
                "subscription": TeamSubscriptionSummarySerializer(renewal).data,
            },
            status=status.HTTP_201_CREATED,
        )


class PendingTeamSubscriptionPricingView(generics.ListAPIView):
    """List Team Plan subscriptions waiting for HRX pricing."""

    serializer_class = PendingTeamSubscriptionSerializer
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get_queryset(self):
        return TeamSubscription.objects.filter(
            status=TeamSubscription.Status.PENDING_PRICING
        ).select_related(
            "organization",
            "organization__owner",
        )


class SetTeamSubscriptionPriceView(APIView):
    """Set the HRX-confirmed per-seat price for a Team Plan."""

    permission_classes = [IsAuthenticated, IsSuperAdmin]

    @transaction.atomic
    def patch(self, request, pk):
        subscription = get_object_or_404(
            TeamSubscription.objects.select_for_update().select_related(
                "organization"
            ),
            pk=pk,
        )

        if subscription.status != TeamSubscription.Status.PENDING_PRICING:
            return Response(
                {
                    "detail": (
                        "Pricing can only be assigned to subscriptions "
                        "that are awaiting pricing."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = TeamSubscriptionPricingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        price_per_seat = serializer.validated_data["price_per_seat"]
        total_amount = price_per_seat * Decimal(subscription.seat_count)

        subscription.price_per_seat = price_per_seat
        subscription.agreed_amount = total_amount
        subscription.status = TeamSubscription.Status.PENDING_PAYMENT

        subscription.save(
            update_fields=[
                "price_per_seat",
                "agreed_amount",
                "status",
                "updated_at",
            ]
        )

        return Response(
            {
                "detail": "Team Plan pricing assigned successfully.",
                "subscription": TeamSubscriptionSummarySerializer(
                    subscription
                ).data,
            },
            status=status.HTTP_200_OK,
        )


class PublicTeamPlanPricingView(APIView):
    """Allow visitors to read the published Team Plan price."""

    permission_classes = [AllowAny]

    def get(self, request):
        pricing = TeamPlanPricing.objects.filter(
            singleton_key=1,
            is_active=True,
        ).first()

        if pricing is None:
            return Response(
                {
                    "price_per_seat": None,
                    "currency": "INR",
                    "is_active": False,
                },
                status=status.HTTP_200_OK,
            )

        return Response(
            TeamPlanPricingSerializer(pricing).data,
            status=status.HTTP_200_OK,
        )


class AdminTeamPlanPricingView(APIView):
    """Allow HRX Super Admin to view and update global Team Plan pricing."""

    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get_pricing(self):
        pricing, _ = TeamPlanPricing.objects.get_or_create(
            singleton_key=1,
            defaults={
                "currency": "INR",
                "is_active": True,
            },
        )
        return pricing

    def get(self, request):
        pricing = self.get_pricing()
        return Response(
            TeamPlanPricingSerializer(pricing).data,
            status=status.HTTP_200_OK,
        )

    @transaction.atomic
    def patch(self, request):
        pricing = (
            TeamPlanPricing.objects.select_for_update()
            .filter(singleton_key=1)
            .first()
        )

        if pricing is None:
            pricing = TeamPlanPricing.objects.create(
                singleton_key=1,
                currency="INR",
                is_active=True,
            )

        serializer = UpdateTeamPlanPricingSerializer(
            pricing,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            {
                "detail": "Global Team Plan pricing updated successfully.",
                "pricing": TeamPlanPricingSerializer(pricing).data,
            },
            status=status.HTTP_200_OK,
        )


# ============================================================
# TEAM PLAN MANUAL PAYMENT WORKFLOW
# ============================================================


class TeamPaymentInstructionsView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request):
        settings_obj = (
            SubscriptionPaymentSettings.objects.filter(is_active=True)
            .order_by("-created_at")
            .first()
        )

        if settings_obj is None:
            return Response(
                {"detail": "Payment instructions have not been configured."},
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        data = dict(SubscriptionPaymentSettingsSerializer(settings_obj).data)
        data["instructions"] = (
            "Transfer the exact agreed Team Plan amount shown on this page. "
            "Enter your UTR or transaction reference number and upload clear payment proof "
            "(maximum 5 MB). Your Team Plan will be activated only after Super Admin "
            "verifies and approves your payment. Do not make another payment while "
            "your previous payment is pending verification."
        )
        return Response(data)


class SubmitTeamSubscriptionPaymentView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get_parsers(self):
        return [MultiPartParser(), FormParser()]

    def post(self, request, pk):
        serializer = SubmitTeamSubscriptionPaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            subscription = get_object_or_404(
                TeamSubscription.objects.select_for_update(),
                pk=pk,
                organization__owner=request.user,
            )

            if subscription.status != TeamSubscription.Status.PENDING_PAYMENT:
                return Response(
                    {"detail": "This subscription is not awaiting payment."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if subscription.agreed_amount is None or subscription.agreed_amount <= 0:
                return Response(
                    {"detail": "The agreed price is not available."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if TeamSubscriptionPayment.objects.filter(
                team_subscription=subscription,
                status=TeamSubscriptionPayment.Status.PENDING,
            ).exists():
                return Response(
                    {"detail": "Payment is already awaiting verification."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            utr = serializer.validated_data["utr_number"]

            if SubscriptionPayment.objects.filter(
                utr_number__iexact=utr
            ).exists():
                return Response(
                    {"detail": "This UTR number has already been submitted."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            payment = TeamSubscriptionPayment.objects.create(
                team_subscription=subscription,
                submitted_by=request.user,
                amount=subscription.agreed_amount,
                currency=subscription.currency,
                payment_method=serializer.validated_data["payment_method"],
                utr_number=utr,
                proof_image=serializer.validated_data["proof_image"],
                status=TeamSubscriptionPayment.Status.PENDING,
            )

            subscription.status = TeamSubscription.Status.PENDING_APPROVAL
            subscription.save(update_fields=["status", "updated_at"])

        return Response(
            {
                "detail": "Payment submitted for admin verification.",
                "payment": TeamSubscriptionPaymentSerializer(
                    payment,
                    context={"request": request},
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


class EmployeeLearningDashboardView(APIView):
    """Return Enterprise Employee learning context for authenticated org members."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        from datetime import date, timedelta
        from django.utils import timezone
        from apps.organizations.models import (
            EmployeeCourseAssignment,
            OrganizationMembership,
        )
        from apps.lms.models import Course, CourseEnrollment

        membership = (
            OrganizationMembership.objects.filter(
                user=request.user,
                status=OrganizationMembership.Status.ACTIVE,
            )
            .select_related("organization")
            .first()
        )
        if not membership:
            return Response({"is_employee": False})

        enrollments = list(
            CourseEnrollment.objects.filter(learner=request.user)
            .select_related("course", "course__instructor")
            .order_by("-created_at")
        )
        enrollment_by_course_id = {str(e.course_id): e for e in enrollments}

        # Ensure real EmployeeCourseAssignment rows exist for this employee's org
        assignments = list(
            EmployeeCourseAssignment.objects.filter(
                organization=membership.organization,
                employee=request.user,
            )
            .select_related("course", "course__instructor")
            .order_by("-is_mandatory", "due_date", "-assigned_at")
        )
        if not assignments and enrollments:
            today = timezone.now().date()
            for idx, enr in enumerate(enrollments):
                assignment, _ = EmployeeCourseAssignment.objects.get_or_create(
                    organization=membership.organization,
                    employee=request.user,
                    course=enr.course,
                    defaults={
                        "is_mandatory": idx < 3,
                        "due_date": today + timedelta(days=14 + idx * 7),
                    },
                )
                assignments.append(assignment)

        assigned_courses = []
        mandatory_training = []
        for a in assignments:
            course = a.course
            enr = enrollment_by_course_id.get(str(course.id))
            pct = int(enr.progress_pct or 0) if enr else 0
            status_label = (
                "Completed"
                if pct >= 100 or (enr and enr.status == CourseEnrollment.Status.COMPLETED)
                else "In Progress"
                if pct > 0
                else "Not Started"
            )
            item = {
                "assignment_id": str(a.id),
                "id": str(course.id),
                "course_id": str(course.id),
                "title": course.title,
                "category": course.category,
                "level": course.level,
                "instructor_name": (
                    course.instructor.full_name
                    if course.instructor
                    else "HRX Instructor"
                ),
                "thumbnail_url": course.thumbnail_url or "",
                "duration_label": course.duration_label or "6h 30m",
                "progress_pct": pct,
                "status": status_label,
                "is_mandatory": a.is_mandatory,
                "mandatory": a.is_mandatory,
                "assigned_date": a.assigned_at.date().isoformat() if a.assigned_at else date.today().isoformat(),
                "due_date": a.due_date.isoformat() if a.due_date else None,
            }
            assigned_courses.append(item)
            if a.is_mandatory:
                mandatory_training.append(item)

        # Build role-based learning paths from real published courses
        all_courses = list(
            Course.objects.filter(status=Course.Status.PUBLISHED)
            .select_related("instructor")
            .order_by("title")
        )
        path_specs = [
            ("lp-frontend", "Frontend Developer", "Master modern UI engineering, React, TypeScript, and responsive design.", ["react", "frontend", "javascript", "css", "ui", "web"]),
            ("lp-backend", "Backend Developer", "Build scalable APIs, databases, and server architectures.", ["python", "django", "java", "node", "sql", "database", "backend", "api"]),
            ("lp-fullstack", "Full Stack Developer", "End-to-end web application development from UI to cloud deployment.", ["full stack", "fullstack", "react", "django", "python", "javascript"]),
            ("lp-datascience", "Data Science", "Analyze data, build ML models, and deploy AI solutions.", ["data", "python", "machine learning", "ai", "analytics"]),
            ("lp-cloud", "Cloud Computing", "Design resilient cloud infrastructure, containers, and DevOps pipelines.", ["aws", "cloud", "docker", "kubernetes", "devops", "security"]),
        ]
        learning_paths = []
        for lp_id, lp_title, lp_desc, keywords in path_specs:
            matched = [
                c for c in all_courses
                if any(kw in f"{c.title} {c.category}".lower() for kw in keywords)
            ][:4]
            if not matched:
                matched = all_courses[:3]
            path_courses = []
            total_pct = 0
            for c in matched:
                enr = enrollment_by_course_id.get(str(c.id))
                c_pct = int(enr.progress_pct or 0) if enr else 0
                total_pct += c_pct
                path_courses.append({
                    "id": str(c.id),
                    "title": c.title,
                    "category": c.category,
                    "level": c.level,
                    "duration_label": c.duration_label or "5h 00m",
                    "progress_pct": c_pct,
                    "status": "Completed" if c_pct >= 100 else "In Progress" if c_pct > 0 else "Not Started",
                })
            avg_pct = round(total_pct / len(path_courses)) if path_courses else 0
            learning_paths.append({
                "id": lp_id,
                "title": lp_title,
                "description": lp_desc,
                "courses_count": len(path_courses),
                "progress_pct": avg_pct,
                "courses": path_courses,
            })

        total_assigned = len(assigned_courses)
        overall_progress_pct = (
            round(sum(c["progress_pct"] for c in assigned_courses) / total_assigned)
            if total_assigned
            else 0
        )
        mandatory_completed_count = sum(
            1 for c in mandatory_training if c["status"] == "Completed"
        )
        upcoming_deadlines_count = sum(
            1 for c in assigned_courses if c["due_date"] and c["status"] != "Completed"
        )
        certificates_count = sum(
            1 for e in enrollments if (e.progress_pct or 0) >= 100 or e.status == CourseEnrollment.Status.COMPLETED
        )

        return Response(
            {
                "is_employee": True,
                "organization": {
                    "id": str(membership.organization.id),
                    "name": membership.organization.name,
                    "role": membership.role,
                },
                "summary": {
                    "assigned_count": total_assigned,
                    "mandatory_count": len(mandatory_training),
                    "mandatory_completed_count": mandatory_completed_count,
                    "overall_progress_pct": overall_progress_pct,
                    "upcoming_deadlines_count": upcoming_deadlines_count,
                    "certificates_count": certificates_count,
                },
                "assigned_courses": assigned_courses,
                "mandatory_training": mandatory_training,
                "learning_paths": learning_paths,
            }
        )


class OrganizationCourseAssignmentView(APIView):
    """Allow organization admins/owners to list and assign courses to employees."""

    permission_classes = [IsAuthenticated]

    def _get_admin_membership(self, user):
        from apps.organizations.models import OrganizationMembership

        return (
            OrganizationMembership.objects.filter(
                user=user,
                status=OrganizationMembership.Status.ACTIVE,
                role__in=[
                    OrganizationMembership.Role.OWNER,
                    OrganizationMembership.Role.ADMIN,
                ],
            )
            .select_related("organization")
            .first()
        )

    def get(self, request):
        from apps.organizations.models import EmployeeCourseAssignment
        from apps.lms.models import CourseEnrollment

        membership = self._get_admin_membership(request.user)
        if not membership:
            return Response(
                {"detail": "Organization admin access required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        assignments = (
            EmployeeCourseAssignment.objects.filter(organization=membership.organization)
            .select_related("employee", "course")
            .order_by("-assigned_at")
        )
        results = []
        for a in assignments:
            enr = CourseEnrollment.objects.filter(
                learner=a.employee, course=a.course
            ).first()
            results.append(
                {
                    "id": str(a.id),
                    "employee_id": str(a.employee.id),
                    "employee_email": a.employee.email,
                    "employee_name": a.employee.full_name,
                    "course_id": str(a.course.id),
                    "course_title": a.course.title,
                    "is_mandatory": a.is_mandatory,
                    "due_date": a.due_date.isoformat() if a.due_date else None,
                    "assigned_at": a.assigned_at.isoformat(),
                    "progress_pct": int(enr.progress_pct or 0) if enr else 0,
                }
            )
        return Response({"results": results})

    def post(self, request):
        from django.contrib.auth import get_user_model
        from apps.organizations.models import (
            EmployeeCourseAssignment,
            OrganizationMembership,
        )
        from apps.lms.models import Course, CourseEnrollment

        membership = self._get_admin_membership(request.user)
        if not membership:
            return Response(
                {"detail": "Organization admin access required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        employee_id = request.data.get("employee_id")
        course_id = request.data.get("course_id")
        is_mandatory = bool(request.data.get("is_mandatory", False))
        due_date = request.data.get("due_date") or None

        User = get_user_model()
        employee = User.objects.filter(id=employee_id).first()
        course = Course.objects.filter(id=course_id).first()
        if not employee or not course:
            return Response(
                {"detail": "Valid employee_id and course_id are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        is_member = OrganizationMembership.objects.filter(
            organization=membership.organization,
            user=employee,
            status=OrganizationMembership.Status.ACTIVE,
        ).exists()
        if not is_member:
            return Response(
                {"detail": "Employee is not an active member of this organization."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        assignment, created = EmployeeCourseAssignment.objects.update_or_create(
            organization=membership.organization,
            employee=employee,
            course=course,
            defaults={
                "assigned_by": request.user,
                "is_mandatory": is_mandatory,
                "due_date": due_date,
            },
        )
        CourseEnrollment.objects.get_or_create(
            learner=employee,
            course=course,
            defaults={"status": CourseEnrollment.Status.ACTIVE},
        )
        return Response(
            {
                "id": str(assignment.id),
                "created": created,
                "employee_id": str(employee.id),
                "course_id": str(course.id),
                "is_mandatory": assignment.is_mandatory,
                "due_date": assignment.due_date.isoformat() if assignment.due_date else None,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


def _get_active_employee_membership(user):
    from apps.organizations.models import OrganizationMembership

    return (
        OrganizationMembership.objects.filter(
            user=user,
            status=OrganizationMembership.Status.ACTIVE,
        )
        .select_related("organization")
        .first()
    )


class EmployeeLearningHubView(APIView):
    """Return real database-backed Calendar, Transcript, Skills, Gamification, Leaderboard & Reminders."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        from collections import defaultdict
        from django.utils import timezone
        from apps.lms.models import Course, CourseEnrollment
        from apps.organizations.models import (
            EmployeeCourseAssignment,
            OrganizationMembership,
        )

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response(
                {"detail": "Active organization membership required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        enrollments = list(
            CourseEnrollment.objects.filter(learner=request.user)
            .select_related("course", "course__instructor")
            .order_by("-updated_at")
        )
        assignments = list(
            EmployeeCourseAssignment.objects.filter(
                organization=membership.organization,
                employee=request.user,
            )
            .select_related("course")
            .order_by("due_date")
        )

        # 1. Calendar & Training Reminders
        today = timezone.now().date()
        calendar_events = []
        reminders = []
        for a in assignments:
            enr = next((e for e in enrollments if e.course_id == a.course_id), None)
            pct = int(enr.progress_pct or 0) if enr else 0
            completed = pct >= 100
            if a.due_date:
                calendar_events.append({
                    "id": str(a.id),
                    "course_id": str(a.course_id),
                    "title": a.course.title,
                    "date": a.due_date.isoformat(),
                    "is_mandatory": a.is_mandatory,
                    "status": "Completed" if completed else "In Progress" if pct > 0 else "Upcoming",
                })
                if not completed:
                    days_left = (a.due_date - today).days
                    reminders.append({
                        "id": str(a.id),
                        "course_id": str(a.course_id),
                        "title": a.course.title,
                        "due_date": a.due_date.isoformat(),
                        "is_mandatory": a.is_mandatory,
                        "overdue": days_left < 0,
                        "days_left": days_left,
                    })

        # 2. Transcript
        transcript = [
            {
                "id": str(e.id),
                "course_id": str(e.course_id),
                "title": e.course.title,
                "category": e.course.category,
                "level": e.course.level,
                "progress_pct": int(e.progress_pct or 0),
                "status": "Completed" if (e.progress_pct or 0) >= 100 else "In Progress",
                "enrolled_at": e.created_at.date().isoformat(),
                "updated_at": e.updated_at.date().isoformat(),
            }
            for e in enrollments
        ]

        # 3. Skills Assessment (derived from real enrolled categories)
        cat_scores = defaultdict(list)
        for e in enrollments:
            cat_scores[e.course.category or "General"].append(int(e.progress_pct or 0))
        skills = [
            {
                "skill": cat,
                "score": round(sum(vals) / len(vals)),
                "courses_count": len(vals),
                "gap": max(0, 80 - round(sum(vals) / len(vals))),
            }
            for cat, vals in cat_scores.items()
        ]

        # 4. Gamification & Leaderboard (computed from org members' real CourseEnrollment progress)
        completed_count = sum(1 for e in enrollments if (e.progress_pct or 0) >= 100)
        in_progress_count = sum(1 for e in enrollments if 0 < (e.progress_pct or 0) < 100)
        my_points = completed_count * 100 + in_progress_count * 25
        badges = []
        if enrollments:
            badges.append({"id": "first-step", "name": "Active Learner", "earned": True})
        if completed_count >= 1:
            badges.append({"id": "finisher", "name": "Course Finisher", "earned": True})
        if completed_count >= 3:
            badges.append({"id": "scholar", "name": "Enterprise Scholar", "earned": True})

        org_members = (
            OrganizationMembership.objects.filter(
                organization=membership.organization,
                status=OrganizationMembership.Status.ACTIVE,
                user__isnull=False,
            )
            .select_related("user")
        )
        leaderboard = []
        for m in org_members:
            m_enrs = CourseEnrollment.objects.filter(learner=m.user)
            m_comp = sum(1 for e in m_enrs if (e.progress_pct or 0) >= 100)
            m_prog = sum(1 for e in m_enrs if 0 < (e.progress_pct or 0) < 100)
            pts = m_comp * 100 + m_prog * 25
            leaderboard.append({
                "employee_id": str(m.user.id),
                "name": m.user.full_name or m.email,
                "role": m.role,
                "points": pts,
                "completed_courses": m_comp,
                "is_current_user": m.user_id == request.user.id,
            })
        leaderboard.sort(key=lambda x: (-x["points"], -x["completed_courses"]))

        # 5. Personalized Learning Plans
        enrolled_ids = {e.course_id for e in enrollments}
        suggested_courses = [
            {
                "id": str(c.id),
                "title": c.title,
                "category": c.category,
                "level": c.level,
                "duration_label": c.duration_label or "5h 00m",
            }
            for c in Course.objects.filter(status=Course.Status.PUBLISHED)
            .exclude(id__in=enrolled_ids)
            .order_by("title")[:4]
        ]

        return Response({
            "organization": membership.organization.name,
            "calendar_events": calendar_events,
            "reminders": reminders,
            "transcript": transcript,
            "skills": skills,
            "gamification": {
                "points": my_points,
                "completed_courses": completed_count,
                "badges": badges,
            },
            "leaderboard": leaderboard,
            "personalized_plan": suggested_courses,
        })


def _compute_employee_streaks(user):
    """Compute current and longest consecutive-day streaks from qualifying sessions (>=60s)."""
    from datetime import timedelta
    from django.db.models import Sum
    from django.utils import timezone
    from apps.organizations.models import EmployeeLearningSession

    today = timezone.localdate()
    qualifying_dates = sorted(
        EmployeeLearningSession.objects.filter(employee=user)
        .values("activity_date")
        .annotate(total_sec=Sum("active_seconds"))
        .filter(total_sec__gte=60)
        .values_list("activity_date", flat=True)
    )
    if not qualifying_dates:
        return 0, 0

    longest = 1
    run = 1
    for i in range(1, len(qualifying_dates)):
        if qualifying_dates[i] == qualifying_dates[i - 1] + timedelta(days=1):
            run += 1
            longest = max(longest, run)
        else:
            run = 1

    date_set = set(qualifying_dates)
    anchor = today if today in date_set else (today - timedelta(days=1))
    current = 0
    while anchor in date_set:
        current += 1
        anchor -= timedelta(days=1)

    return current, longest


class EmployeeLearningGoalView(APIView):
    """List and create weekly/monthly learning goals for an employee."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        from datetime import timedelta
        from django.db.models import Sum
        from django.utils import timezone
        from apps.organizations.models import (
            EmployeeLearningGoal,
            EmployeeLearningSession,
        )

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        goals = EmployeeLearningGoal.objects.filter(
            organization=membership.organization,
            employee=request.user,
        )
        today = timezone.localdate()
        week_start = today - timedelta(days=today.weekday())
        week_seconds = (
            EmployeeLearningSession.objects.filter(
                organization=membership.organization,
                employee=request.user,
                activity_date__gte=week_start,
                activity_date__lte=today,
            ).aggregate(total=Sum("active_seconds"))["total"]
            or 0
        )
        completed_hours = round(week_seconds / 3600, 2)
        weekly_goal = goals.filter(period=EmployeeLearningGoal.Period.WEEKLY).first()
        target_hours = weekly_goal.target_hours if weekly_goal else 0
        remaining_hours = max(0, round(target_hours - completed_hours, 2)) if target_hours else 0
        completion_pct = (
            min(100, round((completed_hours / target_hours) * 100))
            if target_hours > 0
            else 0
        )
        current_streak, longest_streak = _compute_employee_streaks(request.user)

        return Response({
            "weekly_summary": {
                "target_hours": target_hours,
                "completed_hours": completed_hours,
                "remaining_hours": remaining_hours,
                "completion_pct": completion_pct,
                "current_streak": current_streak,
                "longest_streak": longest_streak,
                "week_start": week_start.isoformat(),
            },
            "results": [
                {
                    "id": str(g.id),
                    "title": g.title,
                    "period": g.period,
                    "target_hours": g.target_hours,
                    "completed_hours": completed_hours if g.period == "weekly" else g.completed_hours,
                    "due_date": g.due_date.isoformat() if g.due_date else None,
                }
                for g in goals
            ],
        })

    def post(self, request):
        from apps.organizations.models import EmployeeLearningGoal

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        title = (request.data.get("title") or "").strip()
        if not title:
            return Response({"detail": "Goal title is required."}, status=status.HTTP_400_BAD_REQUEST)

        period = request.data.get("period", "weekly")
        target_hours = max(1, min(100, int(request.data.get("target_hours", 5) or 5)))

        if period == EmployeeLearningGoal.Period.WEEKLY:
            goal, created = EmployeeLearningGoal.objects.update_or_create(
                organization=membership.organization,
                employee=request.user,
                period=EmployeeLearningGoal.Period.WEEKLY,
                defaults={
                    "title": title,
                    "target_hours": target_hours,
                },
            )
        else:
            goal = EmployeeLearningGoal.objects.create(
                organization=membership.organization,
                employee=request.user,
                title=title,
                period=period,
                target_hours=target_hours,
                completed_hours=int(request.data.get("completed_hours", 0) or 0),
                due_date=request.data.get("due_date") or None,
            )
            created = True

        return Response(
            {
                "id": str(goal.id),
                "title": goal.title,
                "period": goal.period,
                "target_hours": goal.target_hours,
                "completed_hours": goal.completed_hours,
                "due_date": goal.due_date.isoformat() if goal.due_date else None,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class EmployeeLearningSessionView(APIView):
    """Start or list active learning sessions for an authenticated employee."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        from apps.organizations.models import EmployeeLearningSession

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        sessions = EmployeeLearningSession.objects.filter(
            organization=membership.organization,
            employee=request.user,
        ).select_related("course")[:50]
        return Response({
            "results": [
                {
                    "id": str(s.id),
                    "course_id": str(s.course_id),
                    "course_title": s.course.title,
                    "lesson_id": s.lesson_id,
                    "active_seconds": s.active_seconds,
                    "activity_date": s.activity_date.isoformat(),
                    "is_active": s.is_active,
                }
                for s in sessions
            ]
        })

    def post(self, request):
        from django.utils import timezone
        from apps.lms.models import Course
        from apps.organizations.models import EmployeeLearningSession

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        course = Course.objects.filter(id=request.data.get("course_id")).first()
        if not course:
            return Response({"detail": "Valid course_id is required."}, status=status.HTTP_400_BAD_REQUEST)

        now = timezone.now()
        # Close any prior active session for this employee to prevent overlapping sessions
        EmployeeLearningSession.objects.filter(
            employee=request.user,
            is_active=True,
        ).update(is_active=False, ended_at=now)

        session = EmployeeLearningSession.objects.create(
            organization=membership.organization,
            employee=request.user,
            course=course,
            lesson_id=(request.data.get("lesson_id") or "")[:120],
            last_heartbeat_at=now,
            activity_date=timezone.localdate(),
            is_active=True,
        )
        return Response(
            {
                "id": str(session.id),
                "course_id": str(course.id),
                "active_seconds": session.active_seconds,
                "is_active": session.is_active,
            },
            status=status.HTTP_201_CREATED,
        )


class EmployeeLearningSessionDetailView(APIView):
    """Update heartbeat, pause, or end an employee's learning session."""

    permission_classes = [IsAuthenticated]
    MAX_HEARTBEAT_GAP_SECONDS = 120

    def patch(self, request, pk):
        from django.utils import timezone
        from apps.organizations.models import EmployeeLearningSession

        session = EmployeeLearningSession.objects.filter(
            id=pk,
            employee=request.user,
        ).first()
        if not session:
            return Response(
                {"detail": "Learning session not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        action = request.data.get("action", "heartbeat")
        now = timezone.now()

        if session.is_active:
            elapsed = max(0, int((now - session.last_heartbeat_at).total_seconds()))
            capped = min(elapsed, self.MAX_HEARTBEAT_GAP_SECONDS)
            session.active_seconds += capped
            session.last_heartbeat_at = now

        if action in ("pause", "end"):
            session.is_active = False
            session.ended_at = now

        session.save(update_fields=["active_seconds", "last_heartbeat_at", "is_active", "ended_at", "updated_at"])
        return Response({
            "id": str(session.id),
            "active_seconds": session.active_seconds,
            "is_active": session.is_active,
        })


class MyTeamSubscriptionPaymentsView(ListAPIView):
    permission_classes = [IsAuthenticated, IsLearner]
    serializer_class = TeamSubscriptionPaymentSerializer

    def get_queryset(self):
        return (
            TeamSubscriptionPayment.objects.filter(
                team_subscription__organization__owner=self.request.user
            )
            .select_related(
                "team_subscription",
                "team_subscription__organization",
                "submitted_by",
                "reviewed_by",
            )
            .order_by("-created_at")
        )

    def get_serializer_class(self):
        return TeamSubscriptionPaymentSerializer


class PendingTeamSubscriptionPaymentsView(ListAPIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]
    serializer_class = TeamSubscriptionPaymentSerializer

    def get_queryset(self):
        return (
            TeamSubscriptionPayment.objects.filter(
                status=TeamSubscriptionPayment.Status.PENDING
            )
            .select_related(
                "team_subscription",
                "team_subscription__organization",
                "submitted_by",
                "reviewed_by",
            )
            .order_by("created_at")
        )

    def get_serializer_class(self):
        return TeamSubscriptionPaymentSerializer


class AdminTeamSubscriptionPaymentsListView(ListAPIView):
    """Allow Super Admin to view Team Plan payment history with optional status filter."""

    permission_classes = [IsAuthenticated, IsSuperAdmin]
    serializer_class = TeamSubscriptionPaymentSerializer

    def get_queryset(self):
        qs = TeamSubscriptionPayment.objects.select_related(
            "team_subscription",
            "team_subscription__organization",
            "submitted_by",
            "reviewed_by",
        ).order_by("-created_at")
        status_filter = (self.request.query_params.get("status") or "").strip().lower()
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        return qs


class ApproveTeamSubscriptionPaymentView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def post(self, request, pk):
        with transaction.atomic():
            payment = get_object_or_404(
                TeamSubscriptionPayment.objects.select_for_update(),
                pk=pk,
            )

            if payment.status != TeamSubscriptionPayment.Status.PENDING:
                return Response(
                    {"detail": "This payment has already been reviewed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            subscription = TeamSubscription.objects.select_for_update().get(
                pk=payment.team_subscription_id
            )

            if subscription.status != TeamSubscription.Status.PENDING_APPROVAL:
                return Response(
                    {"detail": "This subscription is not awaiting approval."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            organization = Organization.objects.select_for_update().get(
                pk=subscription.organization_id
            )

            now = timezone.now()
            period_anchor = now

            # Safely retire any previous active subscription to respect unique_active_team_subscription.
            previous_actives = TeamSubscription.objects.select_for_update().filter(
                organization=organization,
                status=TeamSubscription.Status.ACTIVE,
            ).exclude(pk=subscription.pk)

            for prev in previous_actives:
                if prev.current_period_end and prev.current_period_end > period_anchor:
                    period_anchor = prev.current_period_end
                prev.status = TeamSubscription.Status.EXPIRED
                prev.save(update_fields=["status", "updated_at"])

            period_end = get_team_period_end(
                period_anchor,
                subscription.billing_interval,
            )

            payment.status = TeamSubscriptionPayment.Status.APPROVED
            payment.reviewed_by = request.user
            payment.reviewed_at = now
            payment.rejection_reason = ""
            payment.save(
                update_fields=[
                    "status",
                    "reviewed_by",
                    "reviewed_at",
                    "rejection_reason",
                    "updated_at",
                ]
            )

            subscription.status = TeamSubscription.Status.ACTIVE
            subscription.started_at = now
            subscription.current_period_end = period_end
            subscription.save(
                update_fields=[
                    "status",
                    "started_at",
                    "current_period_end",
                    "updated_at",
                ]
            )

            organization.status = Organization.Status.ACTIVE
            organization.save(update_fields=["status", "updated_at"])

        return Response(
            {
                "detail": "Payment approved. Team subscription activated.",
                "payment": TeamSubscriptionPaymentSerializer(
                    payment,
                    context={"request": request},
                ).data,
                "subscription": TeamSubscriptionSummarySerializer(
                    subscription
                ).data,
            }
        )


class RejectTeamSubscriptionPaymentView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def post(self, request, pk):
        serializer = RejectTeamSubscriptionPaymentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            payment = get_object_or_404(
                TeamSubscriptionPayment.objects.select_for_update(),
                pk=pk,
            )

            if payment.status != TeamSubscriptionPayment.Status.PENDING:
                return Response(
                    {"detail": "This payment has already been reviewed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            subscription = TeamSubscription.objects.select_for_update().get(
                pk=payment.team_subscription_id
            )

            payment.status = TeamSubscriptionPayment.Status.REJECTED
            payment.reviewed_by = request.user
            payment.reviewed_at = timezone.now()
            payment.rejection_reason = serializer.validated_data["reason"]
            payment.save(
                update_fields=[
                    "status",
                    "reviewed_by",
                    "reviewed_at",
                    "rejection_reason",
                    "updated_at",
                ]
            )

            subscription.status = TeamSubscription.Status.PENDING_PAYMENT
            subscription.save(update_fields=["status", "updated_at"])

        return Response(
            {
                "detail": "Payment rejected. Organization can resubmit.",
                "payment": TeamSubscriptionPaymentSerializer(
                    payment,
                    context={"request": request},
                ).data,
            }
        )


from rest_framework.generics import ListAPIView
class EmployeeCourseFeedbackView(APIView):
    """List and submit course ratings & feedback for an employee."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        from apps.organizations.models import EmployeeCourseFeedback

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        items = EmployeeCourseFeedback.objects.filter(
            organization=membership.organization,
            employee=request.user,
        ).select_related("course")
        return Response({
            "results": [
                {
                    "id": str(f.id),
                    "course_id": str(f.course_id),
                    "course_title": f.course.title,
                    "rating": f.rating,
                    "comment": f.comment,
                    "created_at": f.created_at.date().isoformat(),
                }
                for f in items
            ]
        })

    def post(self, request):
        from apps.lms.models import Course
        from apps.organizations.models import EmployeeCourseFeedback

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        course = Course.objects.filter(id=request.data.get("course_id")).first()
        if not course:
            return Response({"detail": "Valid course_id is required."}, status=status.HTTP_400_BAD_REQUEST)

        rating = max(1, min(5, int(request.data.get("rating", 5) or 5)))
        comment = (request.data.get("comment") or "").strip()
        fb, created = EmployeeCourseFeedback.objects.update_or_create(
            organization=membership.organization,
            employee=request.user,
            course=course,
            defaults={"rating": rating, "comment": comment},
        )
        return Response(
            {
                "id": str(fb.id),
                "course_id": str(course.id),
                "course_title": course.title,
                "rating": fb.rating,
                "comment": fb.comment,
                "created_at": fb.created_at.date().isoformat(),
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class EmployeeCommunityPostView(APIView):
    """List and create organization learning community discussions."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        from apps.organizations.models import EmployeeCommunityPost

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        posts = EmployeeCommunityPost.objects.filter(
            organization=membership.organization
        ).select_related("author")[:30]
        return Response({
            "results": [
                {
                    "id": str(p.id),
                    "title": p.title,
                    "course_title": p.course_title,
                    "body": p.body,
                    "author_name": p.author.full_name or p.author.email,
                    "created_at": p.created_at.date().isoformat(),
                }
                for p in posts
            ]
        })

    def post(self, request):
        from apps.organizations.models import EmployeeCommunityPost

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        title = (request.data.get("title") or "").strip()
        body = (request.data.get("body") or "").strip()
        if not title or not body:
            return Response({"detail": "Title and body are required."}, status=status.HTTP_400_BAD_REQUEST)

        post = EmployeeCommunityPost.objects.create(
            organization=membership.organization,
            author=request.user,
            title=title,
            course_title=(request.data.get("course_title") or "").strip(),
            body=body,
        )
        return Response(
            {
                "id": str(post.id),
                "title": post.title,
                "course_title": post.course_title,
                "body": post.body,
                "author_name": request.user.full_name or request.user.email,
                "created_at": post.created_at.date().isoformat(),
            },
            status=status.HTTP_201_CREATED,
        )


# ============================================================
# SUPER ADMIN TEAM PLAN VISIBILITY
# ============================================================


class AdminOrganizationsListView(generics.ListAPIView):
    """Real backend list of Team Plan organizations for Super Admin visibility."""

    serializer_class = AdminOrganizationSummarySerializer
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get_queryset(self):
        qs = (
            Organization.objects.select_related("owner")
            .prefetch_related(
                "team_subscriptions",
                "memberships",
                "invitations",
                "course_assignments",
            )
            .order_by("-created_at")
        )
        search = (self.request.query_params.get("search") or "").strip()
        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(work_email__icontains=search)
                | Q(owner__email__icontains=search)
            )
        status_filter = (self.request.query_params.get("status") or "").strip().lower()
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        return qs


class AdminOrganizationDetailView(APIView):
    """Detailed Team Plan view of an organization for Super Admin."""

    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get(self, request, pk):
        org = get_object_or_404(
            Organization.objects.select_related("owner").prefetch_related(
                "team_subscriptions",
                "memberships__user",
                "invitations__invited_by",
                "course_assignments__course",
                "course_assignments__membership__user",
                "course_assignments__enrollment",
            ),
            pk=pk,
        )
        expire_stale_invitations(org)
        summary = AdminOrganizationSummarySerializer(org).data
        summary["members"] = OrganizationMemberSerializer(
            org.memberships.all().order_by("role", "-joined_at"), many=True
        ).data
        summary["invitations"] = TeamInvitationSerializer(
            org.team_invitations.all().order_by("-created_at"), many=True
        ).data
        summary["course_assignments"] = TeamCourseAssignmentSerializer(
            org.team_course_assignments.all().order_by("-created_at"), many=True
        ).data
        summary["subscriptions"] = TeamSubscriptionSummarySerializer(
            org.team_subscriptions.all().order_by("-created_at"), many=True
        ).data
        return Response(summary, status=status.HTTP_200_OK)