"""Serializers for Super Admin and Learner JWT authentication."""

from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.models import update_last_login
from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()


def _issue_role_tokens(user: object, role: str) -> tuple[str, str]:
    """Issue a JWT access/refresh pair stamped with the verified portal role."""
    refresh = RefreshToken.for_user(user)
    refresh["role"] = role
    access = refresh.access_token
    access["role"] = role
    return str(access), str(refresh)


class PortalUserSerializer(serializers.ModelSerializer):
    """Read-only representation of an authenticated portal user (Super Admin, Learner, or Instructor)."""

    role = serializers.SerializerMethodField()
    is_instructor = serializers.SerializerMethodField()
    instructor_status = serializers.SerializerMethodField()
    can_publish_directly = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "full_name",
            "is_super_admin",
            "role",
            "is_instructor",
            "instructor_status",
            "can_publish_directly",
            "last_login",
            "created_at",
        )
        read_only_fields = fields

    def _instructor_summary(self, obj: object) -> dict[str, object]:
        from apps.instructors.models import get_user_instructor_summary

        return get_user_instructor_summary(obj)

    def get_role(self, obj: object) -> str:
        explicit_role = self.context.get("portal_role")
        if explicit_role == "instructor" and getattr(obj, "has_instructor_access", False):
            return "instructor"
        return "super_admin" if getattr(obj, "has_portal_access", False) else "learner"

    def get_is_instructor(self, obj: object) -> bool:
        return bool(self._instructor_summary(obj)["is_instructor"])

    def get_instructor_status(self, obj: object) -> str:
        return str(self._instructor_summary(obj)["instructor_status"])

    def get_can_publish_directly(self, obj: object) -> bool:
        return bool(self._instructor_summary(obj)["can_publish_directly"])


SuperAdminUserSerializer = PortalUserSerializer
LearnerUserSerializer = PortalUserSerializer


class _BasePortalLoginSerializer(serializers.Serializer):
    """Shared credential validation + strict role enforcement for portal login."""

    role: str = "super_admin"
    access_attr: str = "has_portal_access"
    forbidden_message: str = "Super Admin privileges are required to access this portal."

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs: dict) -> dict:
        email = attrs["email"].strip().lower()
        password = attrs["password"]

        user = authenticate(
            request=self.context.get("request"),
            email=email,
            password=password,
        )
        if user is None:
            raise AuthenticationFailed("Invalid email or password.")

        if not getattr(user, self.access_attr, False):
            raise PermissionDenied(self.forbidden_message)

        update_last_login(None, user)
        access, refresh = _issue_role_tokens(user, self.role)

        return {
            "access": access,
            "refresh": refresh,
            "user": PortalUserSerializer(user).data,
        }


class LoginSerializer(_BasePortalLoginSerializer):
    """Validate Super Admin credentials and issue a JWT token pair."""

    role = "super_admin"
    access_attr = "has_portal_access"
    forbidden_message = "Super Admin privileges are required to access this portal."


class LearnerLoginSerializer(_BasePortalLoginSerializer):
    """Validate Learner credentials and issue a Learner-scoped JWT token pair."""

    role = "learner"
    access_attr = "has_learner_access"
    forbidden_message = "Learner portal access is restricted to learner accounts."


class _BaseRoleTokenRefreshSerializer(TokenRefreshSerializer):
    """Refresh access tokens while enforcing active portal role membership."""

    access_attr: str = "has_portal_access"
    inactive_message: str = "Super Admin account is inactive or unauthorized."

    def validate(self, attrs: dict) -> dict:
        try:
            incoming = RefreshToken(attrs["refresh"])
        except TokenError as exc:
            raise AuthenticationFailed("Refresh token is invalid or expired.") from exc

        user_id = incoming.get(api_settings.USER_ID_CLAIM)
        user = User.objects.filter(id=user_id).first() if user_id else None
        if user is None or not getattr(user, self.access_attr, False):
            raise AuthenticationFailed(self.inactive_message)

        try:
            data = super().validate(attrs)
        except TokenError as exc:
            raise AuthenticationFailed("Refresh token is invalid or expired.") from exc

        return data


class SuperAdminTokenRefreshSerializer(_BaseRoleTokenRefreshSerializer):
    """Refresh access tokens while verifying the user remains an active Super Admin."""

    access_attr = "has_portal_access"
    inactive_message = "Super Admin account is inactive or unauthorized."


class LearnerTokenRefreshSerializer(_BaseRoleTokenRefreshSerializer):
    """Refresh access tokens while verifying the user remains an active Learner."""

    access_attr = "has_learner_access"
    inactive_message = "Learner account is inactive or unauthorized."


class InstructorTokenRefreshSerializer(_BaseRoleTokenRefreshSerializer):
    """Refresh access tokens while verifying the user remains an active approved Instructor."""

    access_attr = "has_instructor_access"
    inactive_message = "Instructor account is suspended, unapproved, or inactive."


class PortalSwitchSerializer(serializers.Serializer):
    """Switch active portal context between Learner and Instructor without re-entering credentials."""

    target_portal = serializers.ChoiceField(choices=("learner", "instructor"))
    refresh = serializers.CharField(required=False, allow_blank=True, write_only=True)

    def validate(self, attrs: dict) -> dict:
        request = self.context.get("request")
        user = getattr(request, "user", None)
        if user is None or not user.is_authenticated:
            raise AuthenticationFailed("Authentication is required.")

        if getattr(user, "has_portal_access", False):
            raise PermissionDenied("Super Admin sessions remain scoped to the Admin Portal.")

        target_portal = attrs["target_portal"]
        if target_portal == "instructor" and not getattr(user, "has_instructor_access", False):
            raise PermissionDenied(
                "Approved instructor status is required before opening the Instructor Portal."
            )
        if target_portal == "learner" and not getattr(user, "has_learner_access", False):
            raise PermissionDenied("Active learner privileges are required.")

        raw_refresh = str(attrs.get("refresh", "")).strip()
        if raw_refresh:
            try:
                old_token = RefreshToken(raw_refresh)
                old_token.blacklist()
            except TokenError:
                pass

        access, refresh = _issue_role_tokens(user, target_portal)
        return {
            "access": access,
            "refresh": refresh,
            "portal": target_portal,
            "user": PortalUserSerializer(
                user, context={"portal_role": target_portal}
            ).data,
        }


class LearnerRegisterSerializer(serializers.Serializer):
    """Public learner self-registration serializer (strictly non-admin account)."""

    full_name = serializers.CharField(max_length=150, min_length=2)
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8, trim_whitespace=False)

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        if User.objects.filter(email=normalized).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return normalized

    def validate(self, attrs: dict) -> dict:
        candidate = User(email=attrs["email"], full_name=attrs["full_name"].strip())
        validate_password(attrs["password"], user=candidate)
        return attrs

    def create(self, validated_data: dict) -> object:
        return User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
            full_name=validated_data["full_name"].strip(),
        )


class LogoutSerializer(serializers.Serializer):
    """Validate and blacklist a refresh token on portal logout."""

    refresh = serializers.CharField(write_only=True)

    def validate_refresh(self, value: str) -> str:
        if not value or not value.strip():
            raise serializers.ValidationError("Refresh token is required.")
        return value.strip()

    def save(self, **kwargs: object) -> None:
        raw_token = self.validated_data["refresh"]
        try:
            token = RefreshToken(raw_token)
            token.blacklist()
        except TokenError as exc:
            raise serializers.ValidationError(
                {"refresh": "Refresh token is invalid, expired, or already revoked."}
            ) from exc
