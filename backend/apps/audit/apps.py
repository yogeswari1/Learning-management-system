from django.apps import AppConfig


class AuditConfig(AppConfig):
    """App configuration for Super Admin audit logging."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.audit"
    verbose_name = "Audit Logs"
