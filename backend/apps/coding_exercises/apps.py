"""Coding Exercises app configuration."""

from django.apps import AppConfig


class CodingExercisesConfig(AppConfig):
    """Configuration for the Udemy-style coding exercises module."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.coding_exercises"
    verbose_name = "Coding Exercises"
