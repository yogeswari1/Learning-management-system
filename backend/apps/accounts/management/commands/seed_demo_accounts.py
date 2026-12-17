"""Management command to provision dedicated Super Admin and Learner demo accounts."""

import os

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email

User = get_user_model()


class Command(BaseCommand):
    """Idempotently provision dedicated Super Admin and Learner demo accounts from env/CLI."""

    help = "Create or update dedicated demo Super Admin and Learner accounts without hardcoding passwords."

    def add_arguments(self, parser) -> None:
        parser.add_argument("--super-admin-email", type=str, help="Demo Super Admin email.")
        parser.add_argument("--super-admin-password", type=str, help="Demo Super Admin password.")
        parser.add_argument("--super-admin-full-name", type=str, help="Demo Super Admin full name.")
        parser.add_argument("--learner-email", type=str, help="Demo Learner email.")
        parser.add_argument("--learner-password", type=str, help="Demo Learner password.")
        parser.add_argument("--learner-full-name", type=str, help="Demo Learner full name.")

    def _provision_account(
        self,
        *,
        email: str,
        password: str,
        full_name: str,
        is_super_admin: bool,
    ) -> tuple[object, bool]:
        try:
            validate_email(email)
        except ValidationError as exc:
            raise CommandError(f"Invalid demo email address: {email}") from exc

        existing = User.objects.filter(email=email).first()
        if existing is not None:
            if is_super_admin and not existing.has_portal_access:
                raise CommandError(
                    f"Existing account '{email}' is not a Super Admin; refusing role escalation."
                )
            if not is_super_admin and (
                existing.is_super_admin or existing.is_staff or existing.is_superuser
            ):
                raise CommandError(
                    f"Existing account '{email}' holds admin privileges; refusing Learner reuse."
                )
            try:
                validate_password(password, user=existing)
            except ValidationError as exc:
                raise CommandError("; ".join(exc.messages)) from exc
            existing.full_name = full_name
            existing.is_active = True
            existing.set_password(password)
            existing.save(update_fields=["full_name", "is_active", "password"])
            return existing, False

        candidate = User(email=email, full_name=full_name)
        try:
            validate_password(password, user=candidate)
        except ValidationError as exc:
            raise CommandError("; ".join(exc.messages)) from exc

        if is_super_admin:
            user = User.objects.create_superuser(
                email=email,
                password=password,
                full_name=full_name,
            )
        else:
            user = User.objects.create_user(
                email=email,
                password=password,
                full_name=full_name,
            )
        return user, True

    def handle(self, *args, **options) -> None:
        sa_email = (
            (options.get("super_admin_email") or os.environ.get("DEMO_SUPER_ADMIN_EMAIL") or "")
            .strip()
            .lower()
        )
        sa_password = options.get("super_admin_password") or os.environ.get("DEMO_SUPER_ADMIN_PASSWORD") or ""
        sa_name = (
            options.get("super_admin_full_name")
            or os.environ.get("DEMO_SUPER_ADMIN_FULL_NAME")
            or "Demo Super Admin"
        ).strip()

        learner_email = (
            (options.get("learner_email") or os.environ.get("DEMO_LEARNER_EMAIL") or "")
            .strip()
            .lower()
        )
        learner_password = options.get("learner_password") or os.environ.get("DEMO_LEARNER_PASSWORD") or ""
        learner_name = (
            options.get("learner_full_name")
            or os.environ.get("DEMO_LEARNER_FULL_NAME")
            or "Demo Learner"
        ).strip()

        if not sa_email or not sa_password:
            raise CommandError(
                "DEMO_SUPER_ADMIN_EMAIL and DEMO_SUPER_ADMIN_PASSWORD must be provided via CLI or environment."
            )
        if not learner_email or not learner_password:
            raise CommandError(
                "DEMO_LEARNER_EMAIL and DEMO_LEARNER_PASSWORD must be provided via CLI or environment."
            )
        if sa_email == learner_email:
            raise CommandError("Demo Super Admin and Demo Learner must have distinct email addresses.")

        sa_user, sa_created = self._provision_account(
            email=sa_email,
            password=sa_password,
            full_name=sa_name,
            is_super_admin=True,
        )
        learner_user, learner_created = self._provision_account(
            email=learner_email,
            password=learner_password,
            full_name=learner_name,
            is_super_admin=False,
        )

        self.stdout.write(
            self.style.SUCCESS(
                f"{'Created' if sa_created else 'Verified'} demo Super Admin: {sa_user.email}; "
                f"{'created' if learner_created else 'verified'} demo Learner: {learner_user.email}."
            )
        )
