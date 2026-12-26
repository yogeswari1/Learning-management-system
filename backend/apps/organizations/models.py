"""Enterprise Udemy Business-inspired organization, team, learning path, Team Plan, and analytics models."""

from __future__ import annotations

import uuid
from datetime import timedelta

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import (
    FileExtensionValidator,
    MaxValueValidator,
    MinValueValidator,
)
from django.db import models
from django.db.models import Q
from django.utils import timezone
from django.utils.text import slugify

from apps.core.models import UUIDTimeStampedModel


def _default_invite_expiry():
    return timezone.now() + timedelta(days=7)


def validate_team_payment_proof_size(file):
    """Limit uploaded team payment proof to 5 MB."""
    if file.size > 5 * 1024 * 1024:
        raise ValidationError("Payment proof must not exceed 5 MB.")


class Organization(UUIDTimeStampedModel):
    """Enterprise organization workspace & Team Plan organization."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        TRIAL = "trial", "Trial"
        PENDING = "pending", "Pending"
        SUSPENDED = "suspended", "Suspended"

    name = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220, unique=True, blank=True)
    logo_url = models.URLField(max_length=500, blank=True)
    industry = models.CharField(max_length=120, blank=True)
    company_size = models.CharField(max_length=64, blank=True)
    website = models.URLField(max_length=300, blank=True)
    contact_email = models.EmailField(max_length=255, blank=True)
    work_email = models.EmailField(max_length=255, blank=True)
    contact_name = models.CharField(max_length=150, blank=True)
    phone = models.CharField(max_length=30, blank=True)
    requirements = models.TextField(blank=True)
    description = models.TextField(blank=True)
    seat_limit = models.PositiveIntegerField(
        default=50,
        validators=[MinValueValidator(1), MaxValueValidator(100000)],
    )
    plan_name = models.CharField(max_length=80, default="HRX Business Enterprise (Placeholder)")
    billing_cycle = models.CharField(max_length=24, default="annual")
    subscription_status = models.CharField(max_length=24, default="active")
    sso_enabled = models.BooleanField(default=False)
    sso_provider = models.CharField(max_length=64, blank=True)
    sso_metadata_url = models.URLField(max_length=500, blank=True)
    scim_enabled = models.BooleanField(default=False)
    lms_integration_provider = models.CharField(max_length=64, blank=True)
    allow_self_enrollment = models.BooleanField(default=True)
    digest_frequency = models.CharField(max_length=24, default="weekly")
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="owned_organizations",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_organizations",
    )

    class Meta:
        ordering = ["name"]
        verbose_name = "organization"
        verbose_name_plural = "organizations"

    def save(self, *args, **kwargs):
        if not self.slug:
            base = slugify(self.name) or "org"
            self.slug = f"{base[:190]}-{uuid.uuid4().hex[:8]}"
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        return self.name


class Department(UUIDTimeStampedModel):
    """Department inside an enterprise organization."""

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="departments",
    )
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    head_email = models.EmailField(max_length=255, blank=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "name"],
                name="unique_department_per_org",
            )
        ]

    def __str__(self) -> str:
        return f"{self.organization.name} - {self.name}"


class Team(UUIDTimeStampedModel):
    """Team or learning group within an organization (optionally under a department)."""

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="teams",
    )
    department = models.ForeignKey(
        Department,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="teams",
    )
    name = models.CharField(max_length=150)
    description = models.TextField(blank=True)
    lead_email = models.EmailField(max_length=255, blank=True)
    seat_limit = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        ordering = ["name"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "name"],
                name="unique_team_per_org",
            )
        ]

    def __str__(self) -> str:
        return f"{self.organization.name} - {self.name}"


class OrganizationMembership(UUIDTimeStampedModel):
    """Links an authenticated user to an organization with an organization-scoped role."""

    class Role(models.TextChoices):
        ORG_ADMIN = "org_admin", "Organization Admin"
        MANAGER = "manager", "Team Manager"
        GROUP_ADMIN = "group_admin", "Group Admin"
        EMPLOYEE = "employee", "Employee"
        OWNER = "owner", "Owner"
        ADMIN = "admin", "Admin"
        MEMBER = "member", "Member"

    class Status(models.TextChoices):
        INVITED = "invited", "Invited"
        ACTIVE = "active", "Active"
        REMOVED = "removed", "Removed"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="memberships",
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="organization_memberships",
    )
    email = models.EmailField(max_length=255, blank=True)
    role = models.CharField(
        max_length=24,
        choices=Role.choices,
        default=Role.EMPLOYEE,
        db_index=True,
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )
    department = models.ForeignKey(
        Department,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="members",
    )
    team = models.ForeignKey(
        Team,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="members",
    )
    job_title = models.CharField(max_length=150, blank=True)
    employee_code = models.CharField(max_length=64, blank=True)
    is_active = models.BooleanField(default=True, db_index=True)
    joined_at = models.DateTimeField(null=True, blank=True, default=timezone.now)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "user"],
                condition=Q(user__isnull=False),
                name="unique_user_per_organization",
            ),
            models.UniqueConstraint(
                fields=["organization", "email"],
                condition=Q(email__gt=""),
                name="unique_org_member_email",
            ),
        ]

    def save(self, *args, **kwargs):
        if not self.email and self.user_id:
            self.email = self.user.email
        super().save(*args, **kwargs)

    def __str__(self) -> str:
        ident = self.user.email if self.user_id else self.email
        return f"{ident} @ {self.organization.name} ({self.role})"


class OrganizationInvitation(UUIDTimeStampedModel):
    """Secure invitation workflow for onboarding employees, managers, or org admins."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        REVOKED = "revoked", "Revoked"
        EXPIRED = "expired", "Expired"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="invitations",
    )
    email = models.EmailField(max_length=255, db_index=True)
    full_name = models.CharField(max_length=150, blank=True)
    role = models.CharField(
        max_length=24,
        choices=OrganizationMembership.Role.choices,
        default=OrganizationMembership.Role.EMPLOYEE,
    )
    department = models.ForeignKey(
        Department,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="invitations",
    )
    team = models.ForeignKey(
        Team,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="invitations",
    )
    job_title = models.CharField(max_length=150, blank=True)
    token = models.UUIDField(default=uuid.uuid4, unique=True, editable=False, db_index=True)
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    invited_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sent_org_invitations",
    )
    expires_at = models.DateTimeField(default=_default_invite_expiry)
    accepted_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"Invite {self.email} -> {self.organization.name} ({self.status})"


class BusinessCourseAssignment(UUIDTimeStampedModel):
    """Assigns an existing Course to an individual employee or an entire team."""

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="course_assignments",
    )
    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.CASCADE,
        related_name="business_assignments",
    )
    assignee_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="business_course_assignments",
    )
    assignee_team = models.ForeignKey(
        Team,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="course_assignments",
    )
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="issued_business_course_assignments",
    )
    due_date = models.DateField(null=True, blank=True)
    message = models.TextField(blank=True)
    is_mandatory = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        target = (
            self.assignee_user.email
            if self.assignee_user
            else (self.assignee_team.name if self.assignee_team else "Unassigned")
        )
        return f"{self.course.title} -> {target}"


class LearningPath(UUIDTimeStampedModel):
    """Curated sequence of courses within an organization."""

    class Level(models.TextChoices):
        BEGINNER = "beginner", "Beginner"
        INTERMEDIATE = "intermediate", "Intermediate"
        ADVANCED = "advanced", "Advanced"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="learning_paths",
    )
    title = models.CharField(max_length=200)
    slug = models.SlugField(max_length=220)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=120, blank=True)
    level = models.CharField(
        max_length=24,
        choices=Level.choices,
        default=Level.INTERMEDIATE,
    )
    estimated_hours = models.PositiveIntegerField(default=10)
    is_published = models.BooleanField(default=True, db_index=True)
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_learning_paths",
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "slug"],
                name="unique_learning_path_slug_per_org",
            )
        ]

    def __str__(self) -> str:
        return f"{self.organization.name} - {self.title}"


class LearningPathCourse(UUIDTimeStampedModel):
    """Ordered course item belonging to a LearningPath."""

    learning_path = models.ForeignKey(
        LearningPath,
        on_delete=models.CASCADE,
        related_name="path_courses",
    )
    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.CASCADE,
        related_name="learning_path_items",
    )
    order_index = models.PositiveIntegerField(default=1)
    is_required = models.BooleanField(default=True)

    class Meta:
        ordering = ["order_index", "created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["learning_path", "course"],
                name="unique_course_per_learning_path",
            )
        ]

    def __str__(self) -> str:
        return f"{self.learning_path.title} #{self.order_index}: {self.course.title}"


class LearningPathAssignment(UUIDTimeStampedModel):
    """Assigns a LearningPath to an individual employee or team with a deadline."""

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="learning_path_assignments",
    )
    learning_path = models.ForeignKey(
        LearningPath,
        on_delete=models.CASCADE,
        related_name="assignments",
    )
    assignee_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="learning_path_assignments",
    )
    assignee_team = models.ForeignKey(
        Team,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="learning_path_assignments",
    )
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="issued_learning_path_assignments",
    )
    due_date = models.DateField(null=True, blank=True)
    message = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.learning_path.title} ({self.organization.name})"


class BusinessActivityLog(UUIDTimeStampedModel):
    """Tracks learning and administrative activities within an organization for analytics."""

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="activity_logs",
    )
    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="business_activity_logs",
    )
    action = models.CharField(max_length=120)
    target_type = models.CharField(max_length=64, blank=True)
    target_name = models.CharField(max_length=255, blank=True)
    learning_minutes = models.PositiveIntegerField(default=0)
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.organization.name}: {self.action}"


class BusinessDemoRequest(UUIDTimeStampedModel):
    """Stores Business Organisation onboarding & demo requests with Super Admin approval state."""

    class Status(models.TextChoices):
        NEW = "new", "New"
        CONTACTED = "contacted", "Contacted"
        QUALIFIED = "qualified", "Qualified"

    class ApprovalStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    full_name = models.CharField(max_length=150)
    work_email = models.EmailField(max_length=255, db_index=True)
    company_name = models.CharField(max_length=200)
    company_size = models.CharField(max_length=64, blank=True)
    industry = models.CharField(max_length=120, blank=True)
    number_of_employees = models.PositiveIntegerField(null=True, blank=True)
    learning_requirements = models.TextField(blank=True)
    phone = models.CharField(max_length=40, blank=True)
    message = models.TextField(blank=True)
    password_hash = models.CharField(max_length=255, blank=True)
    approval_status = models.CharField(
        max_length=24,
        choices=ApprovalStatus.choices,
        default=ApprovalStatus.PENDING,
        db_index=True,
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_business_requests",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)
    organization = models.ForeignKey(
        Organization,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="onboarding_requests",
    )
    admin_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="business_onboarding_requests",
    )
    status = models.CharField(
        max_length=24,
        choices=Status.choices,
        default=Status.NEW,
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.company_name} ({self.work_email})"


class BusinessEmployeeAssignment(UUIDTimeStampedModel):
    """Organization-scoped coursework assignment distributed to employees or teams."""

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="employee_assignments",
    )
    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.CASCADE,
        related_name="business_employee_assignments",
    )
    assignee_user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="assigned_business_tasks",
    )
    assignee_team = models.ForeignKey(
        Team,
        on_delete=models.CASCADE,
        null=True,
        blank=True,
        related_name="assigned_business_tasks",
    )
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_business_assignments",
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    instructions = models.TextField(blank=True)
    max_marks = models.PositiveIntegerField(default=100)
    due_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.organization.name})"


class BusinessEmployeeAssignmentSubmission(UUIDTimeStampedModel):
    """Employee submission and grading record for a BusinessEmployeeAssignment."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        SUBMITTED = "submitted", "Submitted"
        GRADED = "graded", "Graded"

    assignment = models.ForeignKey(
        BusinessEmployeeAssignment,
        on_delete=models.CASCADE,
        related_name="submissions",
    )
    employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="business_assignment_submissions",
    )
    submission_text = models.TextField(blank=True)
    attachment_url = models.URLField(max_length=500, blank=True)
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    score = models.PositiveIntegerField(null=True, blank=True)
    feedback = models.TextField(blank=True)
    submitted_at = models.DateTimeField(null=True, blank=True)
    graded_at = models.DateTimeField(null=True, blank=True)
    graded_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="graded_business_submissions",
    )

    class Meta:
        ordering = ["-updated_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["assignment", "employee"],
                name="unique_business_assignment_submission",
            )
        ]

    def __str__(self) -> str:
        return f"{self.assignment.title} - {self.employee.email} ({self.status})"


class BusinessQuiz(UUIDTimeStampedModel):
    """Organization-scoped quiz/assessment tied to a Business course."""

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="quizzes",
    )
    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.CASCADE,
        related_name="business_quizzes",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_business_quizzes",
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    passing_score_pct = models.PositiveSmallIntegerField(default=70)
    time_limit_minutes = models.PositiveSmallIntegerField(default=20)
    questions = models.JSONField(default=list, blank=True)
    is_published = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.organization.name})"


class BusinessQuizAttempt(UUIDTimeStampedModel):
    """Employee attempt and score record for a BusinessQuiz."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        COMPLETED = "completed", "Completed"

    quiz = models.ForeignKey(
        BusinessQuiz,
        on_delete=models.CASCADE,
        related_name="attempts",
    )
    employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="business_quiz_attempts",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    score_pct = models.PositiveSmallIntegerField(null=True, blank=True)
    passed = models.BooleanField(default=False)
    answers = models.JSONField(default=dict, blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-updated_at"]

    def __str__(self) -> str:
        return f"{self.quiz.title} - {self.employee.email} ({self.status})"


class OrganizationCustomCourse(UUIDTimeStampedModel):
    """Company-specific custom course created and owned by an Organization."""

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="custom_courses",
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_org_custom_courses",
    )
    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    category = models.CharField(max_length=120, default="Internal Training")
    level = models.CharField(max_length=24, default="Intermediate")
    estimated_minutes = models.PositiveIntegerField(default=30)
    is_published = models.BooleanField(default=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.organization.name})"


class OrganizationCustomLesson(UUIDTimeStampedModel):
    """Lesson module inside an OrganizationCustomCourse (video, PDF, slide, quiz)."""

    class ContentType(models.TextChoices):
        VIDEO = "video", "Video"
        PDF = "pdf", "PDF Document"
        SLIDE = "slide", "Slide Deck"
        QUIZ = "quiz", "Quiz"

    custom_course = models.ForeignKey(
        OrganizationCustomCourse,
        on_delete=models.CASCADE,
        related_name="lessons",
    )
    title = models.CharField(max_length=200)
    content_type = models.CharField(
        max_length=20,
        choices=ContentType.choices,
        default=ContentType.VIDEO,
    )
    resource_url = models.URLField(max_length=500, blank=True)
    content_body = models.TextField(blank=True)
    order_index = models.PositiveIntegerField(default=1)
    duration_minutes = models.PositiveIntegerField(default=10)

    class Meta:
        ordering = ["order_index", "created_at"]

    def __str__(self) -> str:
        return f"{self.order_index}. {self.title} ({self.content_type})"


class BusinessNotification(UUIDTimeStampedModel):
    """In-workspace notifications & reminders (invitations, due dates, updates)."""

    class Kind(models.TextChoices):
        INVITATION = "invitation", "Invitation"
        DUE_DATE_REMINDER = "due_date_reminder", "Due Date Reminder"
        ASSIGNMENT = "assignment", "Assignment"
        SYSTEM = "system", "System"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="notifications",
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="business_notifications",
    )
    kind = models.CharField(
        max_length=24,
        choices=Kind.choices,
        default=Kind.SYSTEM,
    )
    title = models.CharField(max_length=200)
    message = models.TextField(blank=True)
    is_read = models.BooleanField(default=False, db_index=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.title} -> {self.recipient.email}"


class TeamSubscription(UUIDTimeStampedModel):
    """Custom-priced subscription for an organization."""

    class BillingInterval(models.TextChoices):
        MONTHLY = "monthly", "Monthly"
        YEARLY = "yearly", "Yearly"

    class Status(models.TextChoices):
        PENDING_PRICING = "pending_pricing", "Pending Pricing"
        PENDING_PAYMENT = "pending_payment", "Pending Payment"
        PENDING_APPROVAL = "pending_approval", "Pending Approval"
        ACTIVE = "active", "Active"
        EXPIRED = "expired", "Expired"
        CANCELLED = "cancelled", "Cancelled"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.PROTECT,
        related_name="team_subscriptions",
    )

    seat_count = models.PositiveSmallIntegerField(
        validators=[
            MinValueValidator(2),
            MaxValueValidator(50),
        ],
    )

    billing_interval = models.CharField(
        max_length=20,
        choices=BillingInterval.choices,
        default=BillingInterval.YEARLY,
    )

    # HRX-confirmed annual price for one seat.
    price_per_seat = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
    )

    # Only HRX can set the confirmed custom Team Plan price.
    agreed_amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True,
    )

    currency = models.CharField(max_length=8, default="INR")

    status = models.CharField(
        max_length=25,
        choices=Status.choices,
        default=Status.PENDING_PRICING,
        db_index=True,
    )

    started_at = models.DateTimeField(null=True, blank=True)
    current_period_end = models.DateTimeField(null=True, blank=True)
    is_renewal = models.BooleanField(default=False)
    renewal_of = models.ForeignKey(
        "self",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="renewals",
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization"],
                condition=Q(status="active"),
                name="unique_active_team_subscription",
            ),
        ]

    def __str__(self):
        return f"{self.organization.name} - Team Plan"


class TeamSubscriptionPayment(UUIDTimeStampedModel):
    """Manual UPI or bank-transfer payment for a Team Subscription."""

    class Method(models.TextChoices):
        UPI = "upi", "UPI"
        BANK_TRANSFER = "bank_transfer", "Bank Transfer"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending Verification"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    team_subscription = models.ForeignKey(
        TeamSubscription,
        on_delete=models.PROTECT,
        related_name="payments",
    )

    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="team_subscription_payments",
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
    )

    currency = models.CharField(
        max_length=8,
        default="INR",
    )

    payment_method = models.CharField(
        max_length=20,
        choices=Method.choices,
    )

    utr_number = models.CharField(
        max_length=100,
        unique=True,
    )

    proof_image = models.FileField(
        upload_to="team_subscription_payments/%Y/%m/",
        validators=[
            FileExtensionValidator(
                allowed_extensions=[
                    "jpg",
                    "jpeg",
                    "png",
                    "webp",
                    "pdf",
                ]
            ),
            validate_team_payment_proof_size,
        ],
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )

    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_team_subscription_payments",
    )

    reviewed_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["team_subscription", "status"],
                name="team_subpay_status_idx",
            ),
        ]

    def __str__(self):
        return (
            f"{self.team_subscription.organization.name} - "
            f"{self.utr_number} - {self.status}"
        )

class TeamPlanPricing(UUIDTimeStampedModel):
    """Global annual per-seat pricing configured by HRX."""
    singleton_key = models.PositiveSmallIntegerField(
        default=1,
        unique=True,
        editable=False,
    )

    price_per_seat = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        null=True,
        blank=True,
    )

    currency = models.CharField(
        max_length=8,
        default="INR",
    )

    is_active = models.BooleanField(default=True)

    def __str__(self):
        return f"Team Plan - {self.currency} {self.price_per_seat} per seat/year"



class EmployeeCourseAssignment(UUIDTimeStampedModel):
    """Organization-assigned course for an employee with mandatory flag and due date."""

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="employee_course_assignments",
    )
    employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="employee_course_assignments",
    )
    course = models.ForeignKey(
        "lms.Course",
        on_delete=models.CASCADE,
        related_name="organization_assignments",
    )
    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_course_assignments",
    )
    is_mandatory = models.BooleanField(default=False, db_index=True)
    assigned_at = models.DateTimeField(auto_now_add=True)
    due_date = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ["-is_mandatory", "due_date", "-assigned_at"]
        unique_together = ("organization", "employee", "course")

    def __str__(self):
        return f"{self.organization.name} -> {self.employee.email}: {self.course.title}"


class EmployeeLearningGoal(UUIDTimeStampedModel):
    """Weekly or monthly learning goal set by an organization employee."""

    class Period(models.TextChoices):
        WEEKLY = "weekly", "Weekly"
        MONTHLY = "monthly", "Monthly"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="learning_goals",
    )
    employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="learning_goals",
    )
    title = models.CharField(max_length=200)
    period = models.CharField(
        max_length=20,
        choices=Period.choices,
        default=Period.WEEKLY,
    )
    target_hours = models.PositiveIntegerField(default=5)
    completed_hours = models.PositiveIntegerField(default=0)
    due_date = models.DateField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.employee.email} - {self.title}"


class EmployeeCourseFeedback(UUIDTimeStampedModel):
    """Course rating and feedback submitted by an organization employee."""

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="course_feedback",
    )
    employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="employee_course_feedback",
    )
    course = models.ForeignKey(
        "lms.Course",
        on_delete=models.CASCADE,
        related_name="employee_feedback",
    )
    rating = models.PositiveSmallIntegerField(
        validators=[MinValueValidator(1), MaxValueValidator(5)]
    )
    comment = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]
        unique_together = ("organization", "employee", "course")


class EmployeeCommunityPost(UUIDTimeStampedModel):
    """Discussion post in an organization's employee learning community."""

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="community_posts",
    )
    author = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="employee_community_posts",
    )
    title = models.CharField(max_length=200)
    course_title = models.CharField(max_length=200, blank=True)
    body = models.TextField()

    class Meta:
        ordering = ["-created_at"]


class EmployeeLearningSession(UUIDTimeStampedModel):
    """Tracks active learning time for an organization employee in a course."""

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="learning_sessions",
    )
    employee = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="employee_learning_sessions",
    )
    course = models.ForeignKey(
        "lms.Course",
        on_delete=models.CASCADE,
        related_name="employee_learning_sessions",
    )
    lesson_id = models.CharField(max_length=120, blank=True)
    started_at = models.DateTimeField(auto_now_add=True)
    last_heartbeat_at = models.DateTimeField()
    ended_at = models.DateTimeField(null=True, blank=True)
    active_seconds = models.PositiveIntegerField(default=0)
    activity_date = models.DateField(db_index=True)
    is_active = models.BooleanField(default=True, db_index=True)

    class Meta:
        ordering = ["-started_at"]

    def __str__(self):
        return f"{self.employee.email} - {self.course.title} ({self.active_seconds}s)"



class TeamInvitation(UUIDTimeStampedModel):
    """Single-use, expiring invitation for a learner to join an organization."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACCEPTED = "accepted", "Accepted"
        DECLINED = "declined", "Declined"
        CANCELLED = "cancelled", "Cancelled"
        EXPIRED = "expired", "Expired"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="team_invitations",
    )

    email = models.EmailField(max_length=255, db_index=True)

    role = models.CharField(
        max_length=20,
        choices=OrganizationMembership.Role.choices,
        default=OrganizationMembership.Role.MEMBER,
    )

    # Only the SHA-256 hash of the cryptographically generated token is stored.
    token_hash = models.CharField(
        max_length=64,
        unique=True,
        db_index=True,
    )

    invited_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sent_team_invitations",
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )

    expires_at = models.DateTimeField(db_index=True)
    accepted_at = models.DateTimeField(null=True, blank=True)
    accepted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="accepted_team_invitations",
    )
    declined_at = models.DateTimeField(null=True, blank=True)
    cancelled_at = models.DateTimeField(null=True, blank=True)
    last_sent_at = models.DateTimeField(null=True, blank=True)
    send_count = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "email"],
                condition=Q(status="pending"),
                name="unique_pending_org_invitation_email",
            ),
        ]
        indexes = [
            models.Index(
                fields=["organization", "status"],
                name="team_inv_org_status_idx",
            ),
        ]

    def __str__(self):
        return f"{self.email} -> {self.organization.name} ({self.status})"


class TeamCourseAssignment(UUIDTimeStampedModel):
    """Links an eligible LMS course assigned through a Team Plan to a member."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        REVOKED = "revoked", "Revoked"

    organization = models.ForeignKey(
        Organization,
        on_delete=models.CASCADE,
        related_name="team_course_assignments",
    )

    team_subscription = models.ForeignKey(
        TeamSubscription,
        on_delete=models.PROTECT,
        related_name="course_assignments",
    )

    course = models.ForeignKey(
        "lms.Course",
        on_delete=models.PROTECT,
        related_name="team_assignments",
    )

    membership = models.ForeignKey(
        OrganizationMembership,
        on_delete=models.CASCADE,
        related_name="course_assignments",
    )

    # Reuses the existing LMS CourseEnrollment record when applicable.
    enrollment = models.ForeignKey(
        "lms.CourseEnrollment",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="team_assignments",
    )

    assigned_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_team_courses",
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )

    revoked_at = models.DateTimeField(null=True, blank=True)
    revoked_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="revoked_team_courses",
    )

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "membership", "course"],
                condition=Q(status="active"),
                name="unique_active_team_course_assignment",
            ),
        ]
        indexes = [
            models.Index(
                fields=["organization", "status"],
                name="team_ca_org_status_idx",
            ),
            models.Index(
                fields=["membership", "status"],
                name="team_ca_member_status_idx",
            ),
        ]

    def __str__(self):
        return f"{self.course.title} -> {self.membership.email} ({self.status})"