from django.apps import AppConfig


class InstructorsConfig(AppConfig):
    """App configuration for Instructor onboarding and profiles."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.instructors"
    verbose_name = "Instructors"
