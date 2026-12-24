"""Course, curriculum, assessment, assignment, Q&A, announcement, and review models."""

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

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
    status = models.CharField(
        max_length=20, choices=Status.choices, default=Status.ACTIVE
    )

    class Meta:
        ordering = ["-created_at"]
        unique_together = [("course", "learner_email")]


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
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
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
