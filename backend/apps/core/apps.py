from django.apps import AppConfig


class CoreConfig(AppConfig):
    """App configuration for core foundational utilities."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.core"
    verbose_name = "Core Foundation"
