from django.apps import AppConfig


class OrganizationsConfig(AppConfig):
    """App configuration for enterprise organizations and tenant settings."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.organizations"
    verbose_name = "Organizations"
