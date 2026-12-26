
from django.conf import settings
from django.db import models

from apps.core.models import UUIDTimeStampedModel


class Payment(UUIDTimeStampedModel):
    class Status(models.TextChoices):
        CREATED = "created", "Created"
        PENDING = "pending", "Pending Verification"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

        # Retain old statuses for existing payment records.
        PAID = "paid", "Paid"
        FAILED = "failed", "Failed"
        REFUNDED = "refunded", "Refunded"

    class Method(models.TextChoices):
        UPI = "upi", "UPI"
        BANK_TRANSFER = "bank_transfer", "Bank Transfer"

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.PROTECT,
        related_name="payments",
    )
    course = models.ForeignKey(
        "courses.Course",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="payments",
    )
    lms_course = models.ForeignKey(
        "lms.Course",
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="payments",
    )
    enrollment = models.ForeignKey(
        "enrollments.Enrollment",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="payments",
    )
    lms_enrollment = models.ForeignKey(
        "lms.CourseEnrollment",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="payments",
    )

    # Legacy Razorpay fields retained temporarily
    # to preserve existing database records.
    razorpay_order_id = models.CharField(
        max_length=100,
        unique=True,
        db_index=True,
        null=True,
        blank=True,
    )
    razorpay_payment_id = models.CharField(
        max_length=100,
        unique=True,
        null=True,
        blank=True,
    )
    razorpay_signature = models.CharField(
        max_length=255,
        blank=True,
    )

    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=8, default="INR")

    status = models.CharField(
        max_length=12,
        choices=Status.choices,
        default=Status.CREATED,
        db_index=True,
    )

    payment_method = models.CharField(
        max_length=50,
        choices=Method.choices,
        blank=True,
    )
    utr_number = models.CharField(max_length=100, blank=True)
    proof_image = models.ImageField(
        upload_to="payment_proofs/%Y/%m/",
        null=True,
        blank=True,
    )

    receipt = models.CharField(max_length=100, blank=True)
    failure_reason = models.TextField(blank=True)
    verified_at = models.DateTimeField(null=True, blank=True)

    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviewed_manual_payments",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=(
                    (
                        models.Q(course__isnull=False)
                        & models.Q(lms_course__isnull=True)
                    )
                    | (
                        models.Q(course__isnull=True)
                        & models.Q(lms_course__isnull=False)
                    )
                ),
                name="payment_exactly_one_course",
            ),
        ]
        indexes = [
            models.Index(fields=["learner", "status"]),
            models.Index(fields=["course", "status"]),
            models.Index(fields=["lms_course", "status"]),
        ]

    @property
    def course_type(self) -> str:
        return "lms" if self.lms_course_id else "legacy"

    @property
    def target_course(self):
        return self.lms_course if self.lms_course_id else self.course

    def __str__(self):
        target = self.target_course
        title = target.title if target else "Unknown Course"
        return f"{title} - {self.status}"


class PaymentWebhookEvent(UUIDTimeStampedModel):
    # Retained for compatibility with existing database records.
    event_id = models.CharField(max_length=150, unique=True)
    event_type = models.CharField(max_length=100)
    processed = models.BooleanField(default=False)
    payload = models.JSONField(default=dict)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.event_type} - {self.event_id}"
