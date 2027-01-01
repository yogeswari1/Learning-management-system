"""Course, curriculum, assessment, assignment, Q&A, announcement, and review models."""
import uuid
from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models
from django.utils import timezone

from apps.core.models import UUIDTimeStampedModel


class Course(UUIDTimeStampedModel):
    """Course created by an approved Instructor and reviewed/published by Super Admin."""

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        SUBMITTED = "submitted", "Submitted"
        UNDER_REVIEW = "under_review", "Under Review"
        APPROVED = "approved", "Approved"
        PUBLISHED = "published", "Published"
        REJECTED = "rejected", "Rejected"
        ARCHIVED = "archived", "Archived"

    class Level(models.TextChoices):
        BEGINNER = "Beginner", "Beginner"
        INTERMEDIATE = "Intermediate", "Intermediate"
        ADVANCED = "Advanced", "Advanced"

    class MarketAvailability(models.TextChoices):
        MARKETPLACE_ONLY = "marketplace_only", "Marketplace Only"
        ORGANIZATION_ONLY = "organization_only", "Organization Only"
        BOTH = "both", "Both Markets"

    class Visibility(models.TextChoices):
        PUBLIC = "public", "Public"
        RESTRICTED = "restricted", "Restricted"
        HIDDEN = "hidden", "Hidden"

    instructor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="instructor_courses",
    )
    title = models.CharField(max_length=200)
    subtitle = models.CharField(max_length=255, blank=True)
    description = models.TextField()
    domain = models.CharField(max_length=120, default="Development")
    category = models.CharField(max_length=120)
    level = models.CharField(
        max_length=24, choices=Level.choices, default=Level.INTERMEDIATE
    )
    thumbnail_url = models.URLField(max_length=500, blank=True)
    price = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0)],
    )
    is_subscription_eligible = models.BooleanField(
        default=False,
        db_index=True,
        help_text="Whether active subscribers can access this course.",
    )
    market_availability = models.CharField(
        max_length=24,
        choices=MarketAvailability.choices,
        default=MarketAvailability.BOTH,
        db_index=True,
        help_text="Controls whether this course serves Individual Marketplace, Organizations, or Both.",
    )
    visibility = models.CharField(
        max_length=16,
        choices=Visibility.choices,
        default=Visibility.PUBLIC,
        db_index=True,
        help_text="Controls public catalog discoverability.",
    )
    currency = models.CharField(max_length=8, default="USD")
    duration_label = models.CharField(max_length=60, default="Self-paced")
    learning_outcomes = models.JSONField(default=list, blank=True)

    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.DRAFT,
        db_index=True,
    )
    review_notes = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reviewed_courses",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    published_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.status})"


class CourseSection(UUIDTimeStampedModel):
    """Structured section inside an Instructor course curriculum."""

    course = models.ForeignKey(
        Course, on_delete=models.CASCADE, related_name="sections"
    )
    title = models.CharField(max_length=180)
    order_index = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["order_index", "created_at"]

    def __str__(self) -> str:
        return f"{self.course.title} — {self.title}"


class CourseLecture(UUIDTimeStampedModel):
    """Video lesson or downloadable resource lecture belonging to a CourseSection."""

    class LectureType(models.TextChoices):
        VIDEO = "video", "Video Lesson"
        ARTICLE = "article", "Article / Notes"
        RESOURCE = "resource", "Downloadable Resource"

    section = models.ForeignKey(
        CourseSection, on_delete=models.CASCADE, related_name="lectures"
    )
    title = models.CharField(max_length=180)
    lecture_type = models.CharField(
        max_length=24, choices=LectureType.choices, default=LectureType.VIDEO
    )
    video_url = models.URLField(max_length=500, blank=True)
    duration_minutes = models.PositiveIntegerField(default=10)
    resource_title = models.CharField(max_length=180, blank=True)
    resource_url = models.URLField(max_length=500, blank=True)
    content_summary = models.TextField(blank=True)
    is_free_preview = models.BooleanField(default=False)
    order_index = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["order_index", "created_at"]

    def __str__(self) -> str:
        return self.title

class LectureResource(UUIDTimeStampedModel):
    """Downloadable resources attached to a course lecture."""

    lecture = models.ForeignKey(
        CourseLecture,
        on_delete=models.CASCADE,
        related_name="resources",
    )

    title = models.CharField(max_length=180)

    resource_url = models.URLField(max_length=500)

    order_index = models.PositiveIntegerField(default=1)

    class Meta:
        ordering = ["order_index", "created_at"]

    def __str__(self) -> str:
        return self.title

class LectureCaption(UUIDTimeStampedModel):
    """WebVTT caption tracks attached to a video lecture."""

    lecture = models.ForeignKey(
        CourseLecture,
        on_delete=models.CASCADE,
        related_name="captions",
    )

    language_code = models.CharField(max_length=20)

    language_name = models.CharField(max_length=100)

    caption_url = models.URLField(max_length=500)

    class Meta:
        ordering = ["language_name"]
        constraints = [
            models.UniqueConstraint(
                fields=["lecture", "language_code"],
                name="unique_lecture_caption_language",
            )
        ]

    def __str__(self) -> str:
        return f"{self.lecture.title} - {self.language_name}"


class CourseAssessment(UUIDTimeStampedModel):
    """Assessment / quiz configured for an Instructor course."""

    course = models.ForeignKey(
        Course, on_delete=models.CASCADE, related_name="assessments"
    )
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    passing_score_pct = models.PositiveIntegerField(
        default=70, validators=[MinValueValidator(1), MaxValueValidator(100)]
    )
    time_limit_minutes = models.PositiveIntegerField(default=30)
    questions = models.JSONField(default=list, blank=True)
    is_published = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.course.title})"

class AssessmentAttempt(UUIDTimeStampedModel):
    """A learner's individual submission for a course assessment."""

    assessment = models.ForeignKey(
        CourseAssessment,
        on_delete=models.CASCADE,
        related_name="attempts",
    )
    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="assessment_attempts",
    )
    answers = models.JSONField(default=dict, blank=True)
    score_pct = models.PositiveIntegerField(default=0)
    correct_count = models.PositiveIntegerField(default=0)
    total_questions = models.PositiveIntegerField(default=0)
    passed = models.BooleanField(default=False)
    duration_seconds = models.PositiveIntegerField(default=0)
    review = models.JSONField(default=list, blank=True)
    submitted_at = models.DateTimeField(default=timezone.now, db_index=True)

    class Meta:
        ordering = ["-submitted_at"]

    def __str__(self) -> str:
        return (
            f"{self.learner} - {self.assessment.title} "
            f"({self.score_pct}%)"
        )


class CourseAssignment(UUIDTimeStampedModel):
    """Practical coursework assignment created by an Instructor."""

    course = models.ForeignKey(
        Course, on_delete=models.CASCADE, related_name="assignments"
    )
    title = models.CharField(max_length=180)
    description = models.TextField(blank=True)
    instructions = models.TextField()
    max_marks = models.PositiveIntegerField(default=100)
    due_days = models.PositiveIntegerField(default=7)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.course.title})"


class CourseEnrollment(UUIDTimeStampedModel):
    """Verified learner enrollment linked to an Instructor course."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    class AccessSource(models.TextChoices):
        INDIVIDUAL = "individual", "Individual"
        TEAM = "team", "Team Plan"
        SUBSCRIPTION = "subscription", "Subscription"
        ORGANIZATION = "organization_assignment", "Organization Assignment"

    course = models.ForeignKey(
        Course, on_delete=models.CASCADE, related_name="enrollments"
    )
    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="course_enrollments",
    )
    learner_name = models.CharField(max_length=150)
    learner_email = models.EmailField(max_length=255)
    progress_pct = models.PositiveIntegerField(
        default=0, validators=[MaxValueValidator(100)]
    )
    amount_paid = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    access_source = models.CharField(
        max_length=32,
        choices=AccessSource.choices,
        default=AccessSource.INDIVIDUAL,
        db_index=True,
    )
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.ACTIVE
    )

    class Meta:
        ordering = ["-created_at"]
        unique_together = [("course", "learner_email")]


class CourseCertificate(UUIDTimeStampedModel):
    """Persistent certificate issued to a learner after course completion."""

    class Status(models.TextChoices):
        ISSUED = "issued", "Issued"
        REVOKED = "revoked", "Revoked"

    enrollment = models.OneToOneField(
        CourseEnrollment,
        on_delete=models.PROTECT,
        related_name="certificate",
    )

    certificate_code = models.CharField(
        max_length=40,
        unique=True,
        db_index=True,
    )

    learner_name = models.CharField(max_length=150)
    learner_email = models.EmailField(max_length=255)

    course_title = models.CharField(max_length=200)

    status = models.CharField(
        max_length=16,
        choices=Status.choices,
        default=Status.ISSUED,
        db_index=True,
    )

    issued_at = models.DateTimeField(
        default=timezone.now,
        db_index=True,
    )

    def save(self, *args, **kwargs):
        if not self.certificate_code:
            self.certificate_code = (
                f"HRX-{uuid.uuid4().hex[:16].upper()}"
            )

        super().save(*args, **kwargs)

    class Meta:
        ordering = ["-issued_at"]

    def __str__(self):
        return f"{self.certificate_code} - {self.learner_name}"

class LectureProgress(UUIDTimeStampedModel):
    """Tracks individual lecture completion for a learner enrollment."""

    enrollment = models.ForeignKey(
        CourseEnrollment,
        on_delete=models.CASCADE,
        related_name="lecture_progress",
    )

    lecture = models.ForeignKey(
        CourseLecture,
        on_delete=models.CASCADE,
        related_name="learner_progress",
    )

    completed_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        constraints = [
            models.UniqueConstraint(
                fields=["enrollment", "lecture"],
                name="unique_enrollment_lecture_progress",
            )
        ]

    def __str__(self):
        return (
            f"{self.enrollment.learner_email} - "
            f"{self.lecture.title}"
        )


class LecturePlaybackProgress(UUIDTimeStampedModel):
    """Last video position for a learner, independent of completion."""
    learner = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="video_playback_progress")
    lecture = models.ForeignKey(CourseLecture, on_delete=models.CASCADE, related_name="playback_progress")
    position_seconds = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["learner", "lecture"], name="unique_learner_lecture_playback")]


class LectureNote(UUIDTimeStampedModel):
    """A private, timestamped note belonging to one learner and lecture."""

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE,
        related_name="lecture_notes",
    )
    lecture = models.ForeignKey(
        CourseLecture, on_delete=models.CASCADE, related_name="learner_notes",
    )
    timestamp_seconds = models.PositiveIntegerField(default=0)
    content = models.TextField()

    class Meta:
        ordering = ["lecture__section__order_index", "lecture__order_index", "timestamp_seconds", "created_at"]
        indexes = [models.Index(fields=["learner", "lecture"], name="lms_note_learner_lecture_idx")]

    def __str__(self):
        return f"{self.learner_id} - {self.lecture.title} @ {self.timestamp_seconds}s"


class LearningActivityEvent(UUIDTimeStampedModel):
    """Persistent, append-only record of real authenticated learner activity."""

    class ActivityType(models.TextChoices):
        LECTURE_STARTED = "lecture_started", "Lecture Started"
        VIDEO_PROGRESS = "video_progress", "Video Progress"
        LECTURE_COMPLETED = "lecture_completed", "Lecture Completed"
        COURSE_COMPLETED = "course_completed", "Course Completed"
        PRACTICE_ATTEMPTED = "practice_attempted", "Practice Attempted"

    class Source(models.TextChoices):
        EVENT = "event", "Live Activity Event"
        LECTURE_PROGRESS = "lecture_progress", "Existing Lecture Completion"

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learning_activity_events",
    )
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name="activity_events",
    )
    lecture = models.ForeignKey(
        CourseLecture,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="activity_events",
    )
    enrollment = models.ForeignKey(
        CourseEnrollment,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="activity_events",
    )
    activity_type = models.CharField(
        max_length=32,
        choices=ActivityType.choices,
        db_index=True,
    )
    progress_milestone = models.PositiveSmallIntegerField(
        null=True,
        blank=True,
        validators=[MinValueValidator(1), MaxValueValidator(100)],
    )
    watch_seconds = models.PositiveIntegerField(default=0)
    occurred_at = models.DateTimeField(default=timezone.now, db_index=True)
    source = models.CharField(
        max_length=32,
        choices=Source.choices,
        default=Source.EVENT,
    )
    metadata = models.JSONField(default=dict, blank=True)
    dedup_key = models.CharField(
        max_length=160,
        null=True,
        blank=True,
        unique=True,
    )

    class Meta:
        ordering = ["-occurred_at", "-created_at"]
        indexes = [
            models.Index(
                fields=["learner", "occurred_at"],
                name="lms_act_learner_time_idx",
            ),
            models.Index(
                fields=["course", "occurred_at"],
                name="lms_act_course_time_idx",
            ),
            models.Index(
                fields=["activity_type", "occurred_at"],
                name="lms_act_type_time_idx",
            ),
            models.Index(
                fields=["learner", "activity_type", "occurred_at"],
                name="lms_act_lnr_type_time_idx",
            ),
        ]

    def __str__(self) -> str:
        return f"{self.learner_id} - {self.activity_type} ({self.occurred_at.isoformat()})"


class CourseReview(UUIDTimeStampedModel):
    """Learner rating and review tied to an Instructor course."""

    course = models.ForeignKey(
        Course, on_delete=models.CASCADE, related_name="reviews"
    )
    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="course_reviews",
    )
    reviewer_name = models.CharField(max_length=150)
    rating = models.DecimalField(
        max_digits=2, decimal_places=1,
        validators=[MinValueValidator(1), MaxValueValidator(5)],
    )
    comment = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]


class CourseQuestion(UUIDTimeStampedModel):
    """Learner Q&A thread inside an Instructor course."""

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        ANSWERED = "answered", "Answered"

    course = models.ForeignKey(
        Course, on_delete=models.CASCADE, related_name="questions"
    )
    lecture = models.ForeignKey(CourseLecture, null=True, blank=True, on_delete=models.SET_NULL, related_name="questions")
    title = models.CharField(max_length=200, blank=True)
    timestamp_seconds = models.PositiveIntegerField(default=0)
    student_name = models.CharField(max_length=150)
    student_email = models.EmailField(max_length=255, blank=True)
    question_text = models.TextField()
    instructor_reply = models.TextField(blank=True)
    replied_at = models.DateTimeField(null=True, blank=True)
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.OPEN
    )

    class Meta:
        ordering = ["-created_at"]


class CourseAnnouncement(UUIDTimeStampedModel):
    """Course-wide announcement sent by the course's Instructor."""

    course = models.ForeignKey(
        Course, on_delete=models.CASCADE, related_name="announcements"
    )
    instructor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="course_announcements",
    )
    title = models.CharField(max_length=180)
    body = models.TextField()

    class Meta:
        ordering = ["-created_at"]


class Category(UUIDTimeStampedModel):
    """Course category managed by Super Admins."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        INACTIVE = "inactive", "Inactive"

    name = models.CharField(max_length=120, unique=True)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )

    class Meta:
        ordering = ["name"]

    def __str__(self) -> str:
        return self.name


class CourseBundle(UUIDTimeStampedModel):
    """Instructor-curated bundle of existing courses."""

    class Status(models.TextChoices):
        DRAFT = "draft", "Draft"
        PUBLISHED = "published", "Published"

    instructor = models.ForeignKey(
        "instructors.InstructorProfile",
        on_delete=models.CASCADE,
        related_name="course_bundles",
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True)
    thumbnail_url = models.URLField(max_length=500, blank=True)
    courses = models.ManyToManyField(Course, related_name="bundles", blank=True)
    bundle_price = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.DRAFT,
        db_index=True,
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.title


class InstructorPerformanceAnalytics(UUIDTimeStampedModel):
    """Persisted Engagement, Content Quality, and Traffic & Conversion analytics."""

    instructor = models.OneToOneField(
        "instructors.InstructorProfile",
        on_delete=models.CASCADE,
        related_name="performance_analytics",
    )
    engagement_data = models.JSONField(default=dict, blank=True)
    content_quality_data = models.JSONField(default=dict, blank=True)
    traffic_conversion_data = models.JSONField(default=dict, blank=True)
    is_demo = models.BooleanField(default=False)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"PerformanceAnalytics({self.instructor_id})"


class InstructorMessageThread(UUIDTimeStampedModel):
    """Persisted direct message conversation between an instructor and a learner."""

    instructor = models.ForeignKey(
        "instructors.InstructorProfile",
        on_delete=models.CASCADE,
        related_name="message_threads",
    )
    learner_name = models.CharField(max_length=160)
    learner_email = models.EmailField(max_length=254)
    course_title = models.CharField(max_length=255)
    unread = models.BooleanField(default=True, db_index=True)
    online = models.BooleanField(default=False)
    is_demo = models.BooleanField(default=False)
    messages = models.JSONField(default=list, blank=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"{self.learner_name} - {self.course_title}"


class InstructorNotification(UUIDTimeStampedModel):
    """Persisted notifications for an instructor."""

    instructor = models.ForeignKey(
        "instructors.InstructorProfile",
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    title = models.CharField(max_length=160)
    message = models.TextField()
    notification_type = models.CharField(max_length=50, default="general")
    target_url = models.CharField(max_length=255, blank=True, default="/instructor")
    is_read = models.BooleanField(default=False, db_index=True)
    is_demo = models.BooleanField(default=False)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.title
        return self.name


class SupportTicket(UUIDTimeStampedModel):
    """Super Admin support and complaint ticket (supports Individual & Organization learners)."""

    class Category(models.TextChoices):
        TECHNICAL = "technical", "Technical Issue"
        BILLING = "billing", "Billing & Payments"
        COURSE = "course", "Course Access"
        ORGANIZATION = "organization", "Organization Inquiry"
        COMPLAINT = "complaint", "Complaint / Escalation"
        GENERAL = "general", "General"

    class Priority(models.TextChoices):
        LOW = "low", "Low"
        MEDIUM = "medium", "Medium"
        HIGH = "high", "High"
        URGENT = "urgent", "Urgent"

    class Status(models.TextChoices):
        OPEN = "open", "Open"
        IN_PROGRESS = "in_progress", "In Progress"
        WAITING = "waiting_for_response", "Waiting for Response"
        ESCALATED = "escalated", "Escalated"
        RESOLVED = "resolved", "Resolved"
        CLOSED = "closed", "Closed"

    ticket_code = models.CharField(max_length=32, unique=True, db_index=True)
    subject = models.CharField(max_length=200)
    description = models.TextField()
    category = models.CharField(
        max_length=24, choices=Category.choices, default=Category.GENERAL
    )
    priority = models.CharField(
        max_length=16, choices=Priority.choices, default=Priority.MEDIUM, db_index=True
    )
    status = models.CharField(
        max_length=24, choices=Status.choices, default=Status.OPEN, db_index=True
    )
    requester_name = models.CharField(max_length=150)
    requester_email = models.EmailField(max_length=255)
    requester_role = models.CharField(max_length=40, default="individual_learner")
    organization = models.ForeignKey(
        "organizations.Organization",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="support_tickets",
    )
    organization_name = models.CharField(max_length=180, blank=True, default="")
    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="assigned_support_tickets",
    )
    resolution_notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.ticket_code} — {self.subject}"


class SupportTicketNote(UUIDTimeStampedModel):
    """Internal admin note (private) or public response attached to a SupportTicket."""

    class NoteType(models.TextChoices):
        INTERNAL = "internal_note", "Internal Note (Private)"
        RESPONSE = "response", "Public Response"

    ticket = models.ForeignKey(
        SupportTicket, on_delete=models.CASCADE, related_name="notes"
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="support_ticket_notes",
    )
    author_email = models.EmailField(max_length=255, blank=True)
    note_type = models.CharField(
        max_length=20, choices=NoteType.choices, default=NoteType.INTERNAL
    )
    body = models.TextField()

    class Meta:
        ordering = ["created_at"]


class PlatformAnnouncement(UUIDTimeStampedModel):
    """Global or audience-targeted platform announcement managed by Super Admin."""

    class Audience(models.TextChoices):
        ALL = "all", "All Users"
        INDIVIDUAL = "individual_learners", "Individual Marketplace Learners"
        ORGANIZATION = "organization_learners", "Organization Learners"
        INSTRUCTORS = "instructors", "Instructors"
        ORG_ADMINS = "org_admins", "Organization Admins"

    class Priority(models.TextChoices):
        LOW = "low", "Low"
        NORMAL = "normal", "Normal"
        HIGH = "high", "High"
        CRITICAL = "critical", "Critical"

    title = models.CharField(max_length=200)
    body = models.TextField()
    audience = models.CharField(
        max_length=32, choices=Audience.choices, default=Audience.ALL, db_index=True
    )
    category = models.CharField(max_length=40, default="platform")
    priority = models.CharField(
        max_length=16, choices=Priority.choices, default=Priority.NORMAL
    )
    is_active = models.BooleanField(default=True, db_index=True)
    starts_at = models.DateTimeField(null=True, blank=True)
    ends_at = models.DateTimeField(null=True, blank=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="created_platform_announcements",
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.title


class PlatformSetting(UUIDTimeStampedModel):
    """Singleton platform-wide configuration managed by Super Admin."""

    singleton_key = models.PositiveSmallIntegerField(default=1, unique=True, editable=False)
    site_name = models.CharField(max_length=160, default="HRX SOFTWARE SOLUTION")
    support_email = models.EmailField(max_length=255, blank=True, default="support@hrxlms.example")
    default_currency = models.CharField(max_length=8, default="INR")
    require_course_approval = models.BooleanField(default=True)
    platform_fee_pct = models.DecimalField(
        max_digits=5,
        decimal_places=2,
        default=15,
        validators=[MinValueValidator(0), MaxValueValidator(100)],
    )
    maintenance_mode = models.BooleanField(default=False)
    subscription_expiry_notice_days = models.PositiveSmallIntegerField(
        default=14,
        validators=[MinValueValidator(1), MaxValueValidator(90)],
    )

    def __str__(self) -> str:
        return f"Platform Settings ({self.site_name})"

class CourseList(UUIDTimeStampedModel):
    """Personal course collection created by a learner."""

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="personal_course_lists",
    )
    name = models.CharField(max_length=100)
    description = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.name


class CourseListItem(UUIDTimeStampedModel):
    """Course saved inside a learner's personal list."""

    course_list = models.ForeignKey(
        CourseList,
        on_delete=models.CASCADE,
        related_name="items",
    )
    course = models.ForeignKey(
        Course,
        on_delete=models.CASCADE,
        related_name="personal_list_items",
    )

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["course_list", "course"],
                name="unique_course_per_personal_list",
            )
        ]

    def __str__(self):
        return f"{self.course_list.name} - {self.course.title}"