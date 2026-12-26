"""Reusable LMS domain services for persistent learning activity tracking."""

from __future__ import annotations

from datetime import datetime, timezone as dt_timezone

from django.db import IntegrityError, transaction
from django.utils import timezone

from .models import (
    Course,
    CourseEnrollment,
    CourseLecture,
    LearningActivityEvent,
)

ALLOWED_VIDEO_MILESTONES = (25, 50, 75, 90, 100)


def build_activity_dedup_key(
    *,
    activity_type: str,
    learner_id,
    course_id=None,
    lecture_id=None,
    progress_milestone: int | None = None,
    submission_id=None,
    occurred_at: datetime | None = None,
) -> str | None:
    """Build a deterministic deduplication key for qualifying learning events."""
    ts = occurred_at or timezone.now()
    day = ts.astimezone(dt_timezone.utc).date().isoformat()

    if activity_type == LearningActivityEvent.ActivityType.LECTURE_STARTED and lecture_id:
        return f"lecture_started:{learner_id}:{lecture_id}:{day}"

    if (
        activity_type == LearningActivityEvent.ActivityType.VIDEO_PROGRESS
        and lecture_id
        and progress_milestone is not None
    ):
        return f"video_progress:{learner_id}:{lecture_id}:{progress_milestone}:{day}"

    if activity_type == LearningActivityEvent.ActivityType.LECTURE_COMPLETED and lecture_id:
        return f"lecture_completed:{learner_id}:{lecture_id}:{day}"

    if activity_type == LearningActivityEvent.ActivityType.COURSE_COMPLETED and course_id:
        return f"course_completed:{learner_id}:{course_id}"

    if activity_type == LearningActivityEvent.ActivityType.PRACTICE_ATTEMPTED and submission_id:
        return f"practice_attempted:{learner_id}:{submission_id}"

    return None


def record_learning_activity(
    *,
    learner,
    course: Course,
    activity_type: str,
    lecture: CourseLecture | None = None,
    enrollment: CourseEnrollment | None = None,
    occurred_at: datetime | None = None,
    progress_milestone: int | None = None,
    watch_seconds: int = 0,
    dedup_key: str | None = None,
    metadata: dict | None = None,
    source: str = LearningActivityEvent.Source.EVENT,
) -> tuple[LearningActivityEvent, bool]:
    """Persist a learning activity event safely, preventing duplicates via dedup_key."""
    ts = occurred_at or timezone.now()
    key = dedup_key or build_activity_dedup_key(
        activity_type=activity_type,
        learner_id=learner.id,
        course_id=course.id,
        lecture_id=lecture.id if lecture else None,
        progress_milestone=progress_milestone,
        occurred_at=ts,
    )

    if key:
        existing = LearningActivityEvent.objects.filter(dedup_key=key).first()
        if existing is not None:
            return existing, False

    safe_watch_seconds = max(0, min(int(watch_seconds or 0), 86400))

    try:
        with transaction.atomic():
            event = LearningActivityEvent.objects.create(
                learner=learner,
                course=course,
                lecture=lecture,
                enrollment=enrollment,
                activity_type=activity_type,
                progress_milestone=progress_milestone,
                watch_seconds=safe_watch_seconds,
                occurred_at=ts,
                source=source,
                metadata=metadata or {},
                dedup_key=key,
            )
            return event, True
    except IntegrityError:
        if key:
            existing = LearningActivityEvent.objects.get(dedup_key=key)
            return existing, False
        raise
