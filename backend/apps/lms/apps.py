from django.apps import AppConfig


class LmsConfig(AppConfig):
    """App configuration for Courses, Curriculum, Assessments, and Instructor Workflows."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.lms"
    verbose_name = "LMS Catalog & Courses"
