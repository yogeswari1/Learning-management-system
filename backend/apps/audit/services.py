"""Helper service to record audit log events safely."""

from __future__ import annotations

from typing import Any

from .models import AuditLog


def record_audit_event(
    *,
    actor: Any = None,
    actor_email: str = "",
    portal: str = AuditLog.Portal.SUPER_ADMIN,
    action: str,
    resource_type: str,
    resource_id: str = "",
    summary: str,
    metadata: dict[str, Any] | None = None,
) -> AuditLog:
    """Create a persisted AuditLog entry without failing on missing optional fields."""
    resolved_email = actor_email or getattr(actor, "email", "") or ""
    actor_obj = actor if getattr(actor, "is_authenticated", False) else None
    return AuditLog.objects.create(
        actor=actor_obj,
        actor_email=resolved_email,
        portal=portal,
        action=action,
        resource_type=resource_type,
        resource_id=str(resource_id or ""),
        summary=summary,
        metadata=metadata or {},
    )
