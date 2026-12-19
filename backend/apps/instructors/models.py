"""Instructor onboarding applications and approved instructor profiles."""

from django.conf import settings
from django.db import models
from django.db.models import Q

from apps.core.models import UUIDTimeStampedModel


class InstructorApplication(UUIDTimeStampedModel):
    """Onboarding application submitted by an authenticated Learner to teach on HRX."""

    class Status(models.TextChoices):
        PENDING = "pending", "Pending"
        APPROVED = "approved", "Approved"
        REJECTED = "rejected", "Rejected"

    applicant = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="instructor_applications",
    )
    full_name = models.CharField(max_length=150)
    email = models.EmailField(max_length=255)
    area_of_expertise = models.CharField(max_length=150)
    professional_experience = models.CharField(max_length=120)
    teaching_experience = models.CharField(max_length=120)
    biography = models.TextField()
    portfolio_url = models.URLField(max_length=500, blank=True)
    profile_photo_name = models.CharField(max_length=255, blank=True)
    resume_file_name = models.CharField(max_length=255, blank=True)

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
        db_index=True,
    )
    rejection_reason = models.TextField(blank=True)
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="reviewed_instructor_applications",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["applicant"],
                condition=Q(status="pending"),
                name="unique_pending_instructor_application_per_user",
            )
        ]

    def __str__(self) -> str:
        return f"{self.email} ({self.status})"


class InstructorProfile(UUIDTimeStampedModel):
    """Approved instructor capabilities and payout settings tied 1:1 to an existing User."""

    class Status(models.TextChoices):
        ACTIVE = "active", "Active"
        SUSPENDED = "suspended", "Suspended"
        DEACTIVATED = "deactivated", "Deactivated"

    class PayoutMethod(models.TextChoices):
        BANK_TRANSFER = "bank_transfer", "Direct Bank Transfer"
        PAYPAL = "paypal", "PayPal"
        STRIPE_CONNECT = "stripe_connect", "Stripe Connect"

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="instructor_profile",
    )
    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.ACTIVE,
        db_index=True,
    )
    headline = models.CharField(max_length=180, blank=True)
    area_of_expertise = models.CharField(max_length=150)
    professional_experience = models.CharField(max_length=120)
    teaching_experience = models.CharField(max_length=120)
    biography = models.TextField()
    portfolio_url = models.URLField(max_length=500, blank=True)

    payout_method = models.CharField(
        max_length=32,
        choices=PayoutMethod.choices,
        default=PayoutMethod.BANK_TRANSFER,
    )
    payout_account_label = models.CharField(max_length=180, blank=True)
    payout_currency = models.CharField(max_length=8, default="USD")

    can_publish_directly = models.BooleanField(default=False)
    approved_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="approved_instructors",
    )
    approved_at = models.DateTimeField(null=True, blank=True)
    status_reason = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"InstructorProfile<{self.user.email}: {self.status}>"


def get_user_instructor_summary(user: object) -> dict[str, object]:
    """Resolve current instructor status for auth payloads without N+1 failures."""
    if not getattr(user, "is_authenticated", False):
        return {
            "is_instructor": False,
            "instructor_status": "none",
            "can_publish_directly": False,
        }

    profile = getattr(user, "instructor_profile", None)
    if profile is not None:
        if profile.status == InstructorProfile.Status.ACTIVE and getattr(user, "has_learner_access", False):
            return {
                "is_instructor": True,
                "instructor_status": "approved",
                "can_publish_directly": bool(profile.can_publish_directly),
            }
        return {
            "is_instructor": False,
            "instructor_status": profile.status,
            "can_publish_directly": False,
        }

    latest_app = (
        InstructorApplication.objects.filter(applicant=user)
        .order_by("-created_at")
        .first()
    )
    return {
        "is_instructor": False,
        "instructor_status": latest_app.status if latest_app else "none",
        "can_publish_directly": False,
    }
