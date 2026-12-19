"""Custom User model and manager for the Enterprise LMS Super Admin Portal."""

from django.contrib.auth.base_user import AbstractBaseUser, BaseUserManager
from django.contrib.auth.models import PermissionsMixin
from django.db import models

from apps.core.models import UUIDTimeStampedModel


class UserManager(BaseUserManager["User"]):
    """Custom manager using email as the unique user identifier."""

    use_in_migrations = True

    def create_user(
        self,
        email: str,
        password: str | None = None,
        **extra_fields: object,
    ) -> "User":
        """Create and save a standard (non-Super-Admin) user account."""
        if not email or not email.strip():
            raise ValueError("An email address is required.")

        normalized_email = self.normalize_email(email.strip().lower())
        extra_fields.setdefault("is_active", True)
        extra_fields.setdefault("is_staff", False)
        extra_fields.setdefault("is_superuser", False)
        extra_fields.setdefault("is_super_admin", False)

        user = self.model(email=normalized_email, **extra_fields)
        if password:
            user.set_password(password)
        else:
            user.set_unusable_password()
        user.save(using=self._db)
        return user

    def create_superuser(
        self,
        email: str,
        password: str | None = None,
        **extra_fields: object,
    ) -> "User":
        """Create and save a Super Admin account with full portal privileges."""
        if not password:
            raise ValueError("Super Admin accounts require a password.")

        extra_fields.setdefault("is_active", True)
        extra_fields.setdefault("is_staff", True)
        extra_fields.setdefault("is_superuser", True)
        extra_fields.setdefault("is_super_admin", True)

        if extra_fields.get("is_staff") is not True:
            raise ValueError("Super Admin must have is_staff=True.")
        if extra_fields.get("is_superuser") is not True:
            raise ValueError("Super Admin must have is_superuser=True.")
        if extra_fields.get("is_super_admin") is not True:
            raise ValueError("Super Admin must have is_super_admin=True.")
        if extra_fields.get("is_active") is not True:
            raise ValueError("Super Admin must have is_active=True.")

        return self.create_user(email=email, password=password, **extra_fields)


class User(UUIDTimeStampedModel, AbstractBaseUser, PermissionsMixin):
    """Custom User model supporting email-based Super Admin authentication."""

    email = models.EmailField(unique=True, max_length=255)
    full_name = models.CharField(max_length=150, blank=True)
    is_active = models.BooleanField(default=True)
    is_staff = models.BooleanField(default=False)
    is_super_admin = models.BooleanField(default=False)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS: list[str] = []

    class Meta:
        verbose_name = "user"
        verbose_name_plural = "users"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return self.email

    @property
    def has_portal_access(self) -> bool:
        """Return True only when the user is an active Super Admin."""
        return bool(
            self.is_active
            and self.is_staff
            and self.is_superuser
            and self.is_super_admin
        )

    @property
    def has_learner_access(self) -> bool:
        """Return True only for active standard Learner accounts (never Super Admin/staff)."""
        return bool(
            self.is_active
            and not self.is_super_admin
            and not self.is_staff
            and not self.is_superuser
        )

    @property
    def has_instructor_access(self) -> bool:
        """Return True only when a standard Learner holds an active approved InstructorProfile."""
        if not self.has_learner_access:
            return False
        profile = getattr(self, "instructor_profile", None)
        return bool(profile is not None and profile.status == "active")
