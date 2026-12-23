
from django.conf import settings
from django.core.validators import FileExtensionValidator
from django.db import models
from django.db.models import Q

from apps.core.models import UUIDTimeStampedModel


def validate_payment_proof_size(file):
    max_size = 5 * 1024 * 1024

    if file.size > max_size:
        from django.core.exceptions import ValidationError
        raise ValidationError("Payment proof must not exceed 5 MB.")


class SubscriptionPlan(UUIDTimeStampedModel):
    """Monthly or yearly subscription plan available to learners."""

    class BillingInterval(models.TextChoices):
        MONTHLY = "monthly", "Monthly"
        YEARLY = "yearly", "Yearly"

    name = models.CharField(max_length=120)
    description = models.TextField(blank=True)

    billing_interval = models.CharField(
        max_length=20,
        choices=BillingInterval.choices,
    )

    price = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=8, default="INR")
    features = models.JSONField(default=list, blank=True)
    is_active = models.BooleanField(default=True)
    display_order = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["display_order", "price"]

    def __str__(self):
        return f"{self.name} - {self.billing_interval}"


class Subscription(UUIDTimeStampedModel):
    """A subscription activated only after payment approval."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        CANCELLED = "cancelled", "Cancelled"
        EXPIRED = "expired", "Expired"

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="subscriptions",
    )

    plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.PROTECT,
        related_name="subscriptions",
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )

    started_at = models.DateTimeField()
    current_period_start = models.DateTimeField()
    current_period_end = models.DateTimeField(db_index=True)

    cancel_at_period_end = models.BooleanField(default=False)
    cancelled_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["learner"],
                condition=Q(status="active"),
                name="unique_active_subscription_per_learner",
            )
        ]

    def __str__(self):
        return f"{self.learner.email} - {self.plan.name}"


class SubscriptionPayment(UUIDTimeStampedModel):
    """Manual UPI or bank-transfer payment submitted by a learner."""

    class Method(models.TextChoices):
        UPI = "upi", "UPI"
        BANK_TRANSFER = "bank_transfer", "Bank Transfer"

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="subscription_payments",
    )

    plan = models.ForeignKey(
        SubscriptionPlan,
        on_delete=models.PROTECT,
        related_name="payment_submissions",
    )

    subscription = models.ForeignKey(
        Subscription,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="payments",
    )

    amount = models.DecimalField(max_digits=10, decimal_places=2)
    currency = models.CharField(max_length=8, default="INR")

    payment_method = models.CharField(
        max_length=20,
        choices=Method.choices,
    )

    utr_number = models.CharField(max_length=100, unique=True)

    proof_image = models.FileField(
        upload_to="subscription_payments/%Y/%m/",
        validators=[
            FileExtensionValidator(
                allowed_extensions=["jpg", "jpeg", "png", "webp", "pdf"]
            ),
            validate_payment_proof_size,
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
        related_name="reviewed_subscription_payments",
    )

    reviewed_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]
        indexes = [
            models.Index(
                fields=["learner", "status"],
                name="subpay_learner_status_idx",
            )
        ]

    def __str__(self):
        return f"{self.learner.email} - {self.utr_number} - {self.status}"


class SubscriptionPaymentSettings(UUIDTimeStampedModel):
    """Admin-managed payment instructions shown to learners."""

    upi_id = models.CharField(max_length=150, blank=True)
    account_holder_name = models.CharField(max_length=150, blank=True)
    bank_name = models.CharField(max_length=150, blank=True)
    account_number = models.CharField(max_length=50, blank=True)
    ifsc_code = models.CharField(max_length=20, blank=True)
    branch_name = models.CharField(max_length=150, blank=True)
    instructions = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    class Meta:
        verbose_name = "Subscription payment settings"
        verbose_name_plural = "Subscription payment settings"

    def __str__(self):
        return "Subscription payment instructions"
