
from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.validators import (
    FileExtensionValidator,
    MaxValueValidator,
    MinValueValidator,
)
from django.db import models
from django.db.models import Q

from apps.core.models import UUIDTimeStampedModel


def validate_team_payment_proof_size(file):
    """Limit uploaded team payment proof to 5 MB."""
    if file.size > 5 * 1024 * 1024:
        raise ValidationError("Payment proof must not exceed 5 MB.")


class Organization(UUIDTimeStampedModel):
    """Organization registered for the Team Plan."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        ACTIVE = "active", "Active"
        SUSPENDED = "suspended", "Suspended"

    name = models.CharField(max_length=180)
    work_email = models.EmailField(max_length=255)
    contact_name = models.CharField(max_length=150)
    phone = models.CharField(max_length=30)
    industry = models.CharField(max_length=120)
    requirements = models.TextField(blank=True)

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="owned_organizations",
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return self.name


class OrganizationMembership(UUIDTimeStampedModel):
    """Connects existing learner accounts with an organization."""

    class Role(models.TextChoices):
        OWNER = "owner", "Owner"
        ADMIN = "admin", "Organization Admin"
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

    email = models.EmailField(max_length=255)

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.MEMBER,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.INVITED,
        db_index=True,
    )

    joined_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["organization", "user"],
                condition=Q(user__isnull=False),
                name="unique_org_user_membership",
            ),
            models.UniqueConstraint(
                fields=["organization", "email"],
                name="unique_org_member_email",
            ),
        ]

    def __str__(self):
        return f"{self.email} - {self.organization.name}"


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
        related_name="course_assignments",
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
