"""Aggregated User Activity analytics service for Team Plan organizations."""

from __future__ import annotations

from collections import defaultdict
from datetime import date, datetime, time, timedelta, timezone as dt_timezone

from django.db.models import Count
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from apps.lms.models import LearningActivityEvent, LectureProgress

from .models import (
    Organization,
    OrganizationMembership,
    TeamCourseAssignment,
)

PRESET_RANGE_DAYS = {
    "7d": 7,
    "30d": 30,
    "90d": 90,
}

MAX_CUSTOM_RANGE_DAYS = 366

ACTIVITY_TYPE_ORDER = [
    (
        LearningActivityEvent.ActivityType.LECTURE_STARTED,
        "Lecture Started",
    ),
    (
        LearningActivityEvent.ActivityType.VIDEO_PROGRESS,
        "Video Progress",
    ),
    (
        LearningActivityEvent.ActivityType.LECTURE_COMPLETED,
        "Lecture Completed",
    ),
    (
        LearningActivityEvent.ActivityType.COURSE_COMPLETED,
        "Course Completed",
    ),
    (
        LearningActivityEvent.ActivityType.PRACTICE_ATTEMPTED,
        "Practice Attempted",
    ),
]

ACTIVITY_LABELS = dict(ACTIVITY_TYPE_ORDER)


def parse_activity_date_range(query_params) -> tuple[str, date, date]:
    """Validate and resolve requested date range into (range_key, start_date, end_date)."""
    today = timezone.now().astimezone(dt_timezone.utc).date()
    raw_range = (query_params.get("range") or "").strip().lower()
    raw_start = (query_params.get("start_date") or "").strip()
    raw_end = (query_params.get("end_date") or "").strip()

    if raw_range and raw_range not in {*PRESET_RANGE_DAYS.keys(), "custom"}:
        raise ValidationError(
            {
                "range": (
                    "Invalid range. Use one of: 7d, 30d, 90d, or custom."
                )
            }
        )

    use_custom = raw_range == "custom" or (not raw_range and (raw_start or raw_end))

    if use_custom:
        if not raw_start or not raw_end:
            raise ValidationError(
                {
                    "detail": (
                        "Both start_date and end_date are required for a custom date range "
                        "(format: YYYY-MM-DD)."
                    )
                }
            )
        try:
            start_date = date.fromisoformat(raw_start)
            end_date = date.fromisoformat(raw_end)
        except ValueError as exc:
            raise ValidationError(
                {"detail": "Dates must be in valid YYYY-MM-DD format."}
            ) from exc

        if start_date > end_date:
            raise ValidationError(
                {"detail": "start_date must be on or before end_date."}
            )

        if (end_date - start_date).days + 1 > MAX_CUSTOM_RANGE_DAYS:
            raise ValidationError(
                {
                    "detail": (
                        f"Custom date range cannot exceed {MAX_CUSTOM_RANGE_DAYS} days."
                    )
                }
            )

        if start_date > today:
            raise ValidationError(
                {"detail": "start_date cannot be in the future."}
            )

        return "custom", start_date, end_date

    range_key = raw_range or "30d"
    days = PRESET_RANGE_DAYS[range_key]
    start_date = today - timedelta(days=days - 1)
    return range_key, start_date, today


def _display_name(membership: OrganizationMembership) -> str:
    if membership.user and membership.user.full_name:
        return membership.user.full_name
    return membership.email.split("@", 1)[0]


def get_organization_user_activity(
    *,
    organization: Organization,
    range_key: str,
    start_date: date,
    end_date: date,
) -> dict:
    """Compute real, isolated user activity analytics for an organization.

    Active learner definition:
    A currently active organization member who has at least one qualifying
    learning event (lecture_started, video_progress, lecture_completed,
    course_completed, or practice_attempted) during the selected date range.
    Active members without assigned courses are counted as inactive if they
    have no qualifying learning activity in the selected period.
    """
    period_start_dt = datetime.combine(start_date, time.min, tzinfo=dt_timezone.utc)
    period_end_dt_exclusive = datetime.combine(
        end_date + timedelta(days=1),
        time.min,
        tzinfo=dt_timezone.utc,
    )

    active_members = list(
        OrganizationMembership.objects.filter(
            organization=organization,
            status=OrganizationMembership.Status.ACTIVE,
        )
        .select_related("user")
        .order_by("role", "-joined_at", "-created_at")
    )

    total_members = len(active_members)
    member_user_ids = [m.user_id for m in active_members if m.user_id is not None]

    # Preload active team course assignment counts in a single aggregated query.
    assignment_counts: dict = {}
    if active_members:
        assignment_rows = (
            TeamCourseAssignment.objects.filter(
                organization=organization,
                status=TeamCourseAssignment.Status.ACTIVE,
                membership_id__in=[m.id for m in active_members],
            )
            .values("membership_id")
            .annotate(total=Count("id"))
        )
        assignment_counts = {
            row["membership_id"]: row["total"] for row in assignment_rows
        }

    # Per-learner stats strictly within selected period.
    learner_period_total: dict = defaultdict(int)
    learner_period_lectures_completed: dict = defaultdict(int)
    learner_period_courses_completed: dict = defaultdict(int)
    learner_period_practice_attempts: dict = defaultdict(int)
    learner_period_last_at: dict = {}

    # Breakdown and daily trend buckets.
    breakdown_counts: dict = defaultdict(int)
    daily_activity_counts: dict = defaultdict(int)
    daily_active_learners: dict = defaultdict(set)

    # All-time latest qualifying activity per learner (strictly within this org's members).
    learner_last_event: dict = {}

    # Track (learner_id, lecture_id, date_iso) already covered by live lecture_completed events
    # so existing LectureProgress timestamps are never double-counted.
    covered_lecture_completions: set[tuple] = set()

    event_count_in_period = 0
    legacy_completion_count_in_period = 0

    if member_user_ids:
        # 1. Fetch all live activity events in period in ONE query.
        period_events = (
            LearningActivityEvent.objects.filter(
                learner_id__in=member_user_ids,
                occurred_at__gte=period_start_dt,
                occurred_at__lt=period_end_dt_exclusive,
            )
            .values(
                "learner_id",
                "lecture_id",
                "activity_type",
                "occurred_at",
                "course__title",
            )
            .order_by("-occurred_at")
        )

        for ev in period_events:
            event_count_in_period += 1
            learner_id = ev["learner_id"]
            activity_type = ev["activity_type"]
            occurred_at = ev["occurred_at"]
            day_str = occurred_at.astimezone(dt_timezone.utc).date().isoformat()

            learner_period_total[learner_id] += 1
            breakdown_counts[activity_type] += 1
            daily_activity_counts[day_str] += 1
            daily_active_learners[day_str].add(learner_id)

            if activity_type == LearningActivityEvent.ActivityType.LECTURE_COMPLETED:
                learner_period_lectures_completed[learner_id] += 1
                if ev["lecture_id"] is not None:
                    covered_lecture_completions.add(
                        (learner_id, ev["lecture_id"], day_str)
                    )
            elif activity_type == LearningActivityEvent.ActivityType.COURSE_COMPLETED:
                learner_period_courses_completed[learner_id] += 1
            elif activity_type == LearningActivityEvent.ActivityType.PRACTICE_ATTEMPTED:
                learner_period_practice_attempts[learner_id] += 1

            prev_last = learner_period_last_at.get(learner_id)
            if prev_last is None or occurred_at > prev_last:
                learner_period_last_at[learner_id] = occurred_at

        # 2. Honest fallback for existing LectureProgress rows created before live event tracking.
        #    Never fabricates records; only includes real completed_at timestamps not already recorded.
        legacy_progress_rows = (
            LectureProgress.objects.filter(
                enrollment__learner_id__in=member_user_ids,
                completed_at__gte=period_start_dt,
                completed_at__lt=period_end_dt_exclusive,
            )
            .values(
                "enrollment__learner_id",
                "lecture_id",
                "completed_at",
                "lecture__section__course__title",
            )
            .order_by("-completed_at")
        )

        for row in legacy_progress_rows:
            learner_id = row["enrollment__learner_id"]
            lecture_id = row["lecture_id"]
            completed_at = row["completed_at"]
            day_str = completed_at.astimezone(dt_timezone.utc).date().isoformat()

            if (learner_id, lecture_id, day_str) in covered_lecture_completions:
                continue

            covered_lecture_completions.add((learner_id, lecture_id, day_str))
            legacy_completion_count_in_period += 1

            learner_period_total[learner_id] += 1
            learner_period_lectures_completed[learner_id] += 1
            breakdown_counts[LearningActivityEvent.ActivityType.LECTURE_COMPLETED] += 1
            daily_activity_counts[day_str] += 1
            daily_active_learners[day_str].add(learner_id)

            prev_last = learner_period_last_at.get(learner_id)
            if prev_last is None or completed_at > prev_last:
                learner_period_last_at[learner_id] = completed_at

        # 3. Fetch latest qualifying activity ever per learner (in 2 small ordered queries).
        all_time_events = (
            LearningActivityEvent.objects.filter(learner_id__in=member_user_ids)
            .order_by("learner_id", "-occurred_at")
            .values("learner_id", "occurred_at", "activity_type", "course__title")
        )
        seen_learners = set()
        for ev in all_time_events:
            lid = ev["learner_id"]
            if lid in seen_learners:
                continue
            seen_learners.add(lid)
            learner_last_event[lid] = {
                "occurred_at": ev["occurred_at"],
                "activity_type": ev["activity_type"],
                "course_title": ev["course__title"] or "",
                "source": LearningActivityEvent.Source.EVENT,
            }

        all_time_legacy = (
            LectureProgress.objects.filter(enrollment__learner_id__in=member_user_ids)
            .order_by("enrollment__learner_id", "-completed_at")
            .values(
                "enrollment__learner_id",
                "completed_at",
                "lecture__section__course__title",
            )
        )
        seen_legacy = set()
        for row in all_time_legacy:
            lid = row["enrollment__learner_id"]
            if lid in seen_legacy:
                continue
            seen_legacy.add(lid)
            existing = learner_last_event.get(lid)
            if existing is None or row["completed_at"] > existing["occurred_at"]:
                learner_last_event[lid] = {
                    "occurred_at": row["completed_at"],
                    "activity_type": LearningActivityEvent.ActivityType.LECTURE_COMPLETED,
                    "course_title": row["lecture__section__course__title"] or "",
                    "source": LearningActivityEvent.Source.LECTURE_PROGRESS,
                }

    # Build continuous daily trend series (zero-filled for quiet days).
    daily_trend = []
    cursor = start_date
    while cursor <= end_date:
        day_str = cursor.isoformat()
        daily_trend.append(
            {
                "date": day_str,
                "activities": daily_activity_counts.get(day_str, 0),
                "active_learners": len(daily_active_learners.get(day_str, set())),
            }
        )
        cursor += timedelta(days=1)

    activity_breakdown = [
        {
            "activity_type": activity_type,
            "label": label,
            "count": breakdown_counts.get(activity_type, 0),
        }
        for activity_type, label in ACTIVITY_TYPE_ORDER
    ]

    learners_rows = []
    active_learners_count = 0

    for membership in active_members:
        user_id = membership.user_id
        activity_count = learner_period_total.get(user_id, 0) if user_id else 0
        is_active = activity_count > 0
        if is_active:
            active_learners_count += 1

        last_info = learner_last_event.get(user_id) if user_id else None
        last_in_period = learner_period_last_at.get(user_id) if user_id else None

        learners_rows.append(
            {
                "membership_id": str(membership.id),
                "user_id": str(user_id) if user_id else None,
                "full_name": _display_name(membership),
                "email": membership.email,
                "role": membership.role,
                "role_display": membership.get_role_display(),
                "joined_at": membership.joined_at.isoformat() if membership.joined_at else None,
                "assigned_courses_count": assignment_counts.get(membership.id, 0),
                "is_active": is_active,
                "activity_count": activity_count,
                "lectures_completed": (
                    learner_period_lectures_completed.get(user_id, 0) if user_id else 0
                ),
                "courses_completed": (
                    learner_period_courses_completed.get(user_id, 0) if user_id else 0
                ),
                "practice_attempts": (
                    learner_period_practice_attempts.get(user_id, 0) if user_id else 0
                ),
                "last_activity_in_period_at": (
                    last_in_period.isoformat() if last_in_period else None
                ),
                "last_activity_at": (
                    last_info["occurred_at"].isoformat() if last_info else None
                ),
                "last_activity_type": (
                    ACTIVITY_LABELS.get(
                        last_info["activity_type"],
                        last_info["activity_type"],
                    )
                    if last_info
                    else None
                ),
                "last_course_title": (
                    last_info["course_title"] if last_info else None
                ),
                "last_activity_source": (
                    last_info["source"] if last_info else None
                ),
            }
        )

    learners_rows.sort(
        key=lambda row: (
            -row["activity_count"],
            -(
                datetime.fromisoformat(row["last_activity_at"]).timestamp()
                if row["last_activity_at"]
                else 0
            ),
            row["full_name"].lower(),
        )
    )

    most_active_learners = [
        {
            "membership_id": row["membership_id"],
            "user_id": row["user_id"],
            "full_name": row["full_name"],
            "email": row["email"],
            "role": row["role"],
            "activity_count": row["activity_count"],
            "lectures_completed": row["lectures_completed"],
            "courses_completed": row["courses_completed"],
            "practice_attempts": row["practice_attempts"],
            "last_activity_at": row["last_activity_at"],
        }
        for row in learners_rows
        if row["activity_count"] > 0
    ][:10]

    inactive_learners_count = max(total_members - active_learners_count, 0)
    engagement_percentage = (
        round((active_learners_count / total_members) * 100, 1)
        if total_members > 0
        else 0.0
    )
    total_activities = event_count_in_period + legacy_completion_count_in_period

    return {
        "organization_id": str(organization.id),
        "organization_name": organization.name,
        "date_range": {
            "range": range_key,
            "start_date": start_date.isoformat(),
            "end_date": end_date.isoformat(),
            "days": (end_date - start_date).days + 1,
        },
        "summary": {
            "total_members": total_members,
            "active_learners": active_learners_count,
            "inactive_learners": inactive_learners_count,
            "engagement_percentage": engagement_percentage,
            "total_activities": total_activities,
        },
        "daily_trend": daily_trend,
        "activity_breakdown": activity_breakdown,
        "most_active_learners": most_active_learners,
        "learners": learners_rows,
        "data_sources": {
            "activity_events_count": event_count_in_period,
            "legacy_lecture_completions_count": legacy_completion_count_in_period,
            "legacy_note": (
                "Existing LectureProgress completion timestamps are included when no "
                "corresponding LearningActivityEvent exists for the same learner, lecture, "
                "and UTC date. No historical events have been fabricated."
            ),
            "active_learner_definition": (
                "A currently active organization member with at least one qualifying "
                "learning event during the selected date range."
            ),
        },
    }
