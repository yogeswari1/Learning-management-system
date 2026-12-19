"""Views for Learner instructor onboarding, Super Admin review, and Instructor profile."""

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsApprovedInstructor, IsLearner, IsSuperAdmin
from apps.audit.models import AuditLog
from apps.audit.services import record_audit_event

from .models import (
    InstructorApplication,
    InstructorProfile,
    get_user_instructor_summary,
)
from .serializers import (
    InstructorApplicationCreateSerializer,
    InstructorApplicationSerializer,
    InstructorProfileSerializer,
)


class LearnerInstructorOnboardingView(APIView):
    """Allow an authenticated Learner to check status or submit an Instructor application."""

    permission_classes = [IsLearner]

    def get(self, request: Request) -> Response:
        summary = get_user_instructor_summary(request.user)
        latest = (
            InstructorApplication.objects.filter(applicant=request.user)
            .order_by("-created_at")
            .first()
        )
        profile = getattr(request.user, "instructor_profile", None)
        return Response(
            {
                **summary,
                "application": (
                    InstructorApplicationSerializer(latest).data if latest else None
                ),
                "profile": (
                    InstructorProfileSerializer(profile).data if profile else None
                ),
            }
        )

    def post(self, request: Request) -> Response:
        serializer = InstructorApplicationCreateSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        application = serializer.save()

        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.LEARNER,
            action="instructor.application.submitted",
            resource_type="InstructorApplication",
            resource_id=str(application.id),
            summary=f"{request.user.email} applied to Teach on HRX ({application.area_of_expertise}).",
        )

        return Response(
            {
                **get_user_instructor_summary(request.user),
                "application": InstructorApplicationSerializer(application).data,
            },
            status=status.HTTP_201_CREATED,
        )


class AdminInstructorApplicationListView(APIView):
    """Super Admin list of instructor onboarding applications with search & status filter."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        status_filter = request.query_params.get("status", "").strip().lower()
        search = request.query_params.get("search", "").strip()

        qs = InstructorApplication.objects.select_related("applicant", "reviewed_by")
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        if search:
            qs = qs.filter(
                Q(full_name__icontains=search)
                | Q(email__icontains=search)
                | Q(area_of_expertise__icontains=search)
                | Q(applicant__email__icontains=search)
            )

        return Response(
            {
                "count": qs.count(),
                "results": InstructorApplicationSerializer(qs, many=True).data,
            }
        )


class AdminApproveInstructorApplicationView(APIView):
    """Approve an instructor application and activate Instructor Portal access."""

    permission_classes = [IsSuperAdmin]

    @transaction.atomic
    def post(self, request: Request, application_id: str) -> Response:
        application = get_object_or_404(
            InstructorApplication.objects.select_related("applicant"),
            id=application_id,
        )
        if application.status != InstructorApplication.Status.PENDING:
            return Response(
                {"detail": f"Application is already {application.status}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        now = timezone.now()
        application.status = InstructorApplication.Status.APPROVED
        application.rejection_reason = ""
        application.reviewed_by = request.user
        application.reviewed_at = now
        application.save(
            update_fields=[
                "status",
                "rejection_reason",
                "reviewed_by",
                "reviewed_at",
                "updated_at",
            ]
        )

        profile, _created = InstructorProfile.objects.update_or_create(
            user=application.applicant,
            defaults={
                "status": InstructorProfile.Status.ACTIVE,
                "headline": f"{application.area_of_expertise} Instructor",
                "area_of_expertise": application.area_of_expertise,
                "professional_experience": application.professional_experience,
                "teaching_experience": application.teaching_experience,
                "biography": application.biography,
                "portfolio_url": application.portfolio_url,
                "approved_by": request.user,
                "approved_at": now,
                "status_reason": "",
            },
        )

        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="instructor.application.approved",
            resource_type="InstructorApplication",
            resource_id=str(application.id),
            summary=f"Approved instructor application for {application.applicant.email}.",
        )

        return Response(
            {
                "application": InstructorApplicationSerializer(application).data,
                "profile": InstructorProfileSerializer(profile).data,
            },
            status=status.HTTP_200_OK,
        )


class AdminRejectInstructorApplicationView(APIView):
    """Reject a pending instructor application with a required reason."""

    permission_classes = [IsSuperAdmin]

    def post(self, request: Request, application_id: str) -> Response:
        application = get_object_or_404(
            InstructorApplication.objects.select_related("applicant"),
            id=application_id,
        )
        if application.status != InstructorApplication.Status.PENDING:
            return Response(
                {"detail": f"Application is already {application.status}."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reason = str(request.data.get("reason") or request.data.get("rejection_reason") or "").strip()
        if len(reason) < 5:
            return Response(
                {"detail": "A rejection reason of at least 5 characters is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        application.status = InstructorApplication.Status.REJECTED
        application.rejection_reason = reason
        application.reviewed_by = request.user
        application.reviewed_at = timezone.now()
        application.save(
            update_fields=[
                "status",
                "rejection_reason",
                "reviewed_by",
                "reviewed_at",
                "updated_at",
            ]
        )

        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="instructor.application.rejected",
            resource_type="InstructorApplication",
            resource_id=str(application.id),
            summary=f"Rejected instructor application for {application.applicant.email}: {reason}",
        )

        return Response(
            {"application": InstructorApplicationSerializer(application).data},
            status=status.HTTP_200_OK,
        )


class AdminInstructorProfileListView(APIView):
    """Super Admin directory of approved, suspended, or deactivated instructor profiles."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        status_filter = request.query_params.get("status", "").strip().lower()
        qs = InstructorProfile.objects.select_related("user")
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        return Response(
            {
                "count": qs.count(),
                "results": InstructorProfileSerializer(qs, many=True).data,
            }
        )


class AdminInstructorProfileStatusView(APIView):
    """Super Admin endpoint to suspend, deactivate, or reactivate an instructor profile."""

    permission_classes = [IsSuperAdmin]

    def post(self, request: Request, profile_id: str) -> Response:
        profile = get_object_or_404(
            InstructorProfile.objects.select_related("user"),
            id=profile_id,
        )
        next_status = str(request.data.get("status", "")).strip().lower()
        reason = str(request.data.get("reason", "")).strip()

        if next_status not in {
            InstructorProfile.Status.ACTIVE,
            InstructorProfile.Status.SUSPENDED,
            InstructorProfile.Status.DEACTIVATED,
        }:
            return Response(
                {"detail": "Invalid status. Choose active, suspended, or deactivated."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        profile.status = next_status
        profile.status_reason = reason
        profile.save(update_fields=["status", "status_reason", "updated_at"])

        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action=f"instructor.profile.{next_status}",
            resource_type="InstructorProfile",
            resource_id=str(profile.id),
            summary=f"Set instructor status for {profile.user.email} to {next_status}.",
        )

        return Response(InstructorProfileSerializer(profile).data, status=status.HTTP_200_OK)


class InstructorSelfProfileView(APIView):
    """Allow an approved Instructor to view and update their profile and payout settings."""

    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        return Response(InstructorProfileSerializer(request.user.instructor_profile).data)

    def patch(self, request: Request) -> Response:
        profile = request.user.instructor_profile
        serializer = InstructorProfileSerializer(profile, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.INSTRUCTOR,
            action="instructor.profile.updated",
            resource_type="InstructorProfile",
            resource_id=str(profile.id),
            summary=f"{request.user.email} updated instructor profile / payout settings.",
        )

        return Response(serializer.data, status=status.HTTP_200_OK)
