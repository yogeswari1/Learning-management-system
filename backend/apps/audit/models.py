"""Audit trail models for HRX LMS platform actions."""

from django.conf import settings
from django.db import models

from apps.core.models import UUIDTimeStampedModel


class AuditLog(UUIDTimeStampedModel):
    """Immutable log of administrative, instructor, and learner portal actions."""

    class Portal(models.TextChoices):
        SUPER_ADMIN = "super_admin", "Super Admin"
        BUSINESS_ADMIN = "business_admin", "Business Admin"
        INSTRUCTOR = "instructor", "Instructor"
        LEARNER = "learner", "Learner"

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="audit_logs",
    )
    actor_email = models.EmailField(max_length=255, blank=True)
    portal = models.CharField(
        max_length=20,
        choices=Portal.choices,
        default=Portal.SUPER_ADMIN,
        db_index=True,
    )
    action = models.CharField(max_length=120, db_index=True)
    resource_type = models.CharField(max_length=80)
    resource_id = models.CharField(max_length=100, blank=True)
    summary = models.TextField()
    metadata = models.JSONField(default=dict, blank=True)

    class Meta:
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"[{self.portal}] {self.action}: {self.resource_type}"
