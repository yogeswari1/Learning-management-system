from django.utils import timezone

from apps.lms.models import (
    LearningActivityEvent,
    LectureProgress,
)

from .services import get_seat_summary

from .models import (
    OrganizationMembership,
    TeamCourseAssignment,
    TeamInvitation,
)


def get_organization_adoption_funnel(*, organization):
    """
    All-time adoption funnel for current organization members.
    Uses real database records only.
    """

    memberships = list(
        OrganizationMembership.objects.filter(
            organization=organization,
            status=OrganizationMembership.Status.ACTIVE,
        ).values("id", "user_id", "email")
    )

    membership_ids = {member["id"] for member in memberships}

    pending_emails = {
        email.strip().lower()
        for email in TeamInvitation.objects.filter(
            organization=organization,
            status=TeamInvitation.Status.PENDING,
            expires_at__gt=timezone.now(),
        ).values_list("email", flat=True)
    }

    accepted_emails = {
        email.strip().lower()
        for email in TeamInvitation.objects.filter(
            organization=organization,
            status=TeamInvitation.Status.ACCEPTED,
        ).values_list("email", flat=True)
    }

    invited_emails = accepted_emails | pending_emails

    memberships = [
        member for member in memberships
        if member["email"].strip().lower() in accepted_emails
    ]

    membership_ids = {member["id"] for member in memberships}

    joined_emails = {
        member["email"].strip().lower()
        for member in memberships
    }

    assignments = list(
        TeamCourseAssignment.objects.filter(
            organization=organization,
            membership_id__in=membership_ids,
            status=TeamCourseAssignment.Status.ACTIVE,
        ).values(
            "membership_id",
            "membership__user_id",
            "course_id",
            "enrollment_id",
            "created_at",
        )
    )

    assigned_members = {
        row["membership_id"] for row in assignments
    }

    enrollment_ids = {
        row["enrollment_id"]
        for row in assignments
        if row["enrollment_id"] is not None
    }

    enrolled_members = {
        row["membership_id"]
        for row in assignments
        if row["enrollment_id"] is not None
    }

    started_members = set()
    completed_members = set()

    for row in assignments:
        membership_id = row["membership_id"]
        user_id = row["membership__user_id"]
        course_id = row["course_id"]
        enrollment_id = row["enrollment_id"]
        assigned_at = row["created_at"]

        if enrollment_id is None or user_id is None:
            continue

        events = LearningActivityEvent.objects.filter(
            learner_id=user_id,
            course_id=course_id,
            enrollment_id=enrollment_id,
            occurred_at__gte=assigned_at,
        )

        started = events.filter(
            activity_type__in=[
                LearningActivityEvent.ActivityType.LECTURE_STARTED,
                LearningActivityEvent.ActivityType.VIDEO_PROGRESS,
                LearningActivityEvent.ActivityType.LECTURE_COMPLETED,
                LearningActivityEvent.ActivityType.COURSE_COMPLETED,
            ]
        ).exists()

        completed = events.filter(
            activity_type=LearningActivityEvent.ActivityType.COURSE_COMPLETED
        ).exists()

        if not started:
            started = LectureProgress.objects.filter(
                enrollment_id=enrollment_id,
                completed_at__gte=assigned_at,
            ).exists()

        if completed:
            started = True

        if started:
            started_members.add(membership_id)

        if completed:
            completed_members.add(membership_id)

    counts = [
        ("invited", "Invited Members", len(invited_emails)),
        ("joined", "Joined Team", len(memberships)),
        ("assigned", "Course Assigned", len(assigned_members)),
        ("enrolled", "Enrolled Members", len(enrolled_members)),
        ("started", "Started Learning", len(started_members)),
        ("completed", "Completed Course", len(completed_members)),
    ]

    baseline = counts[0][2]
    stages = []

    for index, (key, label, count) in enumerate(counts):
        previous_count = counts[index - 1][2] if index else baseline

        stages.append({
            "key": key,
            "label": label,
            "count": count,
            "percentage": round(count / baseline * 100, 1) if baseline else 0,
            "conversion_rate": (
                round(count / previous_count * 100, 1)
                if previous_count else 0
            ),
        })

    joined_count = len(memberships)
    total_licenses = get_seat_summary(organization)["total_seats"]

    adoption_rate = (
        round(len(started_members) / total_licenses * 100, 1)
        if total_licenses else 0
    )

    return {
        "organization_id": str(organization.id),
        "organization_name": organization.name,
        "range": "all_time",
        "total_licenses": total_licenses,
        "adoption_rate": adoption_rate,
        "not_started": joined_count - len(started_members),
        "pending_invitations": len(pending_emails - joined_emails),
        "stages": stages,
    }
