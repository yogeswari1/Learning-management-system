from django.db.models import Q
from django.utils import timezone

from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsLearner
from apps.enrollments.models import Enrollment as LegacyEnrollment
from apps.lms.models import Course, CourseEnrollment
from apps.organizations.models import (
    Organization,
    OrganizationMembership,
    TeamCourseAssignment,
    TeamSubscription,
)

from .services import get_valid_organization_assignments


class LearnerMyLearningView(APIView):
    """
    Returns the logged-in learner's real LMS, legacy, and valid
    organization-assigned enrollments.

    Duplicate courses are merged using the shared course UUID.
    Cancelled enrollments and expired, suspended, or inactive
    organization assignments are excluded.
    Team-sourced enrollments are included only while the organization's
    Team Plan subscription, membership, and assignment remain active.
    """

    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request):
        user = request.user
        now = timezone.now()

        active_statuses = ["active", "completed"]

        active_team_course_ids = set(
            TeamCourseAssignment.objects.filter(
                course__status=Course.Status.PUBLISHED,
                membership__user=user,
                membership__status=OrganizationMembership.Status.ACTIVE,
                organization__status=Organization.Status.ACTIVE,
                team_subscription__status=TeamSubscription.Status.ACTIVE,
                team_subscription__current_period_end__gt=now,
                status=TeamCourseAssignment.Status.ACTIVE,
            ).values_list("course_id", flat=True)
        )

        lms_enrollments = (
            CourseEnrollment.objects
            .filter(
                Q(learner=user)
                | Q(learner__isnull=True, learner_email__iexact=user.email),
                status__in=active_statuses,
            )
            .select_related("course", "course__instructor")
            .order_by("-created_at")
        )

        legacy_enrollments = (
            LegacyEnrollment.objects
            .filter(
                learner=user,
                status__in=active_statuses,
            )
            .select_related("course", "course__category", "course__instructor")
            .order_by("-created_at")
        )


        # Resolve currently valid organization grants only once.
        valid_org_grants = get_valid_organization_assignments(user)

        active_org_course_ids = {
            str(grant["course"].id)
            for grant in valid_org_grants
        }

        assigned_course_ids = active_org_course_ids

        records = {}

        # LMS records are preferred when both systems contain the same course.
        for enrollment in lms_enrollments:
            # Exclude expired, suspended, or revoked organization assignments.
            if (
                enrollment.access_source == CourseEnrollment.AccessSource.ORGANIZATION
                and str(enrollment.course_id) not in active_org_course_ids
            ):
                continue

        # Preserve the existing team-plan access validation.
            if (
                enrollment.access_source == CourseEnrollment.AccessSource.TEAM
                and enrollment.course_id not in active_team_course_ids
            ):
                 continue

            course = enrollment.course
            course_id = str(course.id)

            instructor = course.instructor
            instructor_name = (
                getattr(instructor, "full_name", "")
                if instructor else ""
            )

            records[course_id] = {
                "id": str(enrollment.id),
                "course_id": course_id,
                "course_title": course.title,
                "enrollment_type": (
                    "company_assigned"
                    if course_id in assigned_course_ids
                    else "self_enrolled"
                ),
                "course_category": course.category or "General",
                "course_status": course.status,
                "description": course.description,
                "subtitle": course.subtitle,
                "thumbnail_url": course.thumbnail_url or None,
                "instructor_name": instructor_name,
                "price": str(course.price),
                "currency": course.currency,
                "level": course.level,
                "duration_label": course.duration_label,
                "progress_percent": enrollment.progress_pct,
                "status": enrollment.status,
                "enrolled_at": enrollment.created_at,
                "updated_at": enrollment.updated_at,
                "source": "lms",
                "access_source": enrollment.access_source,
                "is_subscription_eligible": (
                    course.is_subscription_eligible
                ),
            }

        # Add legacy enrollments or merge them with matching LMS records.
        for enrollment in legacy_enrollments:
            course = enrollment.course
            course_id = str(course.id)

            thumbnail_url = None
            if course.thumbnail:
                try:
                    thumbnail_url = request.build_absolute_uri(
                        course.thumbnail.url
                    )
                except (ValueError, AttributeError):
                    thumbnail_url = None

            legacy_progress = enrollment.progress_percent
            existing = records.get(course_id)

            if existing:
                # Preserve the highest persisted progress from either system.
                existing["progress_percent"] = max(
                    existing["progress_percent"],
                    legacy_progress,
                )

                if (
                    enrollment.status == "completed"
                    or existing["status"] == "completed"
                ):
                    existing["status"] = "completed"

                continue

            instructor = course.instructor
            instructor_name = (
                getattr(instructor, "full_name", "")
                if instructor else ""
            )

            records[course_id] = {
                "id": str(enrollment.id),
                "course_id": course_id,
                "course_title": course.title,
                "enrollment_type": (
                    "company_assigned"
                    if course_id in assigned_course_ids
                    else "self_enrolled"
                ),
                "course_category": course.category.name,
                "course_status": course.status,
                "description": course.description,
                "subtitle": "",
                "thumbnail_url": thumbnail_url,
                "instructor_name": instructor_name,
                "price": str(course.price),
                "currency": course.currency,
                "level": "Intermediate",
                "duration_label": (
                    f"{course.duration_minutes} minutes"
                    if course.duration_minutes
                    else "Self-paced"
                ),
                "progress_percent": legacy_progress,
                "status": enrollment.status,
                "enrolled_at": enrollment.created_at,
                "updated_at": enrollment.updated_at,
                "source": "legacy",
                "access_source": "individual",
                "is_subscription_eligible": False,
            }

        # Merge valid organization-assigned courses (EmployeeCourseAssignment /
        # BusinessCourseAssignment) without duplicating courses or overwriting
        # individual enrollment ownership/source.
        for grant in valid_org_grants:
            course = grant["course"]
            course_id = str(course.id)
            if course_id in records:
                continue

            instructor = course.instructor
            instructor_name = (
                getattr(instructor, "full_name", "")
                if instructor else ""
            )

            records[course_id] = {
                "id": grant["id"],
                "course_id": course_id,
                "course_title": course.title,
                "course_category": course.category or "General",
                "course_status": course.status,
                "description": course.description,
                "subtitle": course.subtitle,
                "thumbnail_url": course.thumbnail_url or None,
                "instructor_name": instructor_name,
                "price": str(course.price),
                "currency": course.currency,
                "level": course.level,
                "duration_label": course.duration_label,
                "progress_percent": 0,
                "status": "active",
                "enrolled_at": grant["created_at"],
                "updated_at": grant["updated_at"],
                "source": "organization_assignment",
                "organization_id": grant["organization_id"],
                "organization_name": grant["organization_name"],
                "is_subscription_eligible": course.is_subscription_eligible,
            }

        results = sorted(
            records.values(),
            key=lambda item: item["enrolled_at"],
            reverse=True,
        )

        return Response({
            "count": len(results),
            "results": results,
        })
