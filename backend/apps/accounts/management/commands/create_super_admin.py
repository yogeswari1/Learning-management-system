"""Management command to securely provision a Super Admin account."""

import getpass
import os

from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.core.validators import validate_email

User = get_user_model()


class Command(BaseCommand):
    """Create or update a Super Admin account using CLI input or environment variables."""

    help = "Create a Super Admin user for the Enterprise LMS Super Admin Portal."

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--email",
            type=str,
            help="Super Admin email address (falls back to SUPER_ADMIN_EMAIL env var).",
        )
        parser.add_argument(
            "--full-name",
            type=str,
            help="Optional full name (falls back to SUPER_ADMIN_FULL_NAME env var).",
        )
        parser.add_argument(
            "--noinput",
            action="store_true",
            help="Read SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD from environment variables without prompting.",
        )

    def handle(self, *args, **options) -> None:
        email = (options.get("email") or os.environ.get("SUPER_ADMIN_EMAIL") or "").strip().lower()
        full_name = (
            options.get("full_name")
            or os.environ.get("SUPER_ADMIN_FULL_NAME")
            or ""
        ).strip()
        noinput = bool(options.get("noinput"))

        if not email:
            if noinput:
                raise CommandError("Email is required via --email or SUPER_ADMIN_EMAIL.")
            email = input("Super Admin email: ").strip().lower()

        try:
            validate_email(email)
        except ValidationError as exc:
            raise CommandError(f"Invalid email address: {email}") from exc

        if User.objects.filter(email=email).exists():
            raise CommandError(f"A user with email '{email}' already exists.")

        password = os.environ.get("SUPER_ADMIN_PASSWORD") or ""
        if not password:
            if noinput:
                raise CommandError("Password is required via SUPER_ADMIN_PASSWORD when --noinput is set.")
            password = getpass.getpass("Password: ")
            confirm = getpass.getpass("Password (again): ")
            if password != confirm:
                raise CommandError("Passwords did not match.")

        if not password:
            raise CommandError("Password cannot be empty.")

        candidate = User(email=email, full_name=full_name)
        try:
            validate_password(password, user=candidate)
        except ValidationError as exc:
            raise CommandError("; ".join(exc.messages)) from exc

        user = User.objects.create_superuser(
            email=email,
            password=password,
            full_name=full_name,
        )
        self.stdout.write(
            self.style.SUCCESS(f"Created Super Admin account: {user.email} (id={user.id})")
        )
