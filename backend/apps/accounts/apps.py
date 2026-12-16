from django.apps import AppConfig


class AccountsConfig(AppConfig):
    """App configuration for Super Admin identity and RBAC."""

    default_auto_field = "django.db.models.BigAutoField"
    name = "apps.accounts"
    verbose_name = "Accounts & RBAC"
