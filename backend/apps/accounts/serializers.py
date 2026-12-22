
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

from .models import LearnerProfile, LearnerSettings

User = get_user_model()


def _issue_role_tokens(user: object, role: str) -> tuple[str, str]:
    """Issue JWT tokens with the verified portal role."""
    refresh = RefreshToken.for_user(user)
    refresh["role"] = role

    access = refresh.access_token
    access["role"] = role

    return str(access), str(refresh)


# --------------------------------------------------
# PORTAL USER SERIALIZER
# --------------------------------------------------

class PortalUserSerializer(serializers.ModelSerializer):
    """Read-only representation of an authenticated portal user."""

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

    def _instructor_summary(self, obj: object) -> dict:
        from apps.instructors.models import get_user_instructor_summary

        return get_user_instructor_summary(obj)

    def get_role(self, obj: object) -> str:
        explicit_role = self.context.get("portal_role")

        if explicit_role == "instructor" and getattr(
            obj, "has_instructor_access", False
        ):
            return "instructor"

        return (
            "super_admin"
            if getattr(obj, "has_portal_access", False)
            else "learner"
        )

    def get_is_instructor(self, obj: object) -> bool:
        return bool(self._instructor_summary(obj)["is_instructor"])

    def get_instructor_status(self, obj: object) -> str:
        return str(self._instructor_summary(obj)["instructor_status"])

    def get_can_publish_directly(self, obj: object) -> bool:
        return bool(self._instructor_summary(obj)["can_publish_directly"])


SuperAdminUserSerializer = PortalUserSerializer
LearnerUserSerializer = PortalUserSerializer


# --------------------------------------------------
# LOGIN SERIALIZERS
# --------------------------------------------------

class _BasePortalLoginSerializer(serializers.Serializer):
    """Shared credential validation and role enforcement."""

    role: str = "super_admin"
    access_attr: str = "has_portal_access"
    forbidden_message: str = (
        "Super Admin privileges are required to access this portal."
    )

    email = serializers.EmailField()
    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
    )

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
    """Super Admin login."""

    role = "super_admin"
    access_attr = "has_portal_access"
    forbidden_message = (
        "Super Admin privileges are required to access this portal."
    )


class LearnerLoginSerializer(_BasePortalLoginSerializer):
    """Learner login."""

    role = "learner"
    access_attr = "has_learner_access"
    forbidden_message = (
        "Learner portal access is restricted to learner accounts."
    )


# --------------------------------------------------
# TOKEN REFRESH SERIALIZERS
# --------------------------------------------------

class _BaseRoleTokenRefreshSerializer(TokenRefreshSerializer):
    """Refresh tokens while checking portal access."""

    access_attr: str = "has_portal_access"
    inactive_message: str = (
        "Super Admin account is inactive or unauthorized."
    )

    def validate(self, attrs: dict) -> dict:
        try:
            incoming = RefreshToken(attrs["refresh"])
        except TokenError as exc:
            raise AuthenticationFailed(
                "Refresh token is invalid or expired."
            ) from exc

        user_id = incoming.get(api_settings.USER_ID_CLAIM)

        user = (
            User.objects.filter(id=user_id).first()
            if user_id
            else None
        )

        if user is None or not getattr(user, self.access_attr, False):
            raise AuthenticationFailed(self.inactive_message)

        try:
            data = super().validate(attrs)
        except TokenError as exc:
            raise AuthenticationFailed(
                "Refresh token is invalid or expired."
            ) from exc

        return data


class SuperAdminTokenRefreshSerializer(_BaseRoleTokenRefreshSerializer):
    access_attr = "has_portal_access"
    inactive_message = (
        "Super Admin account is inactive or unauthorized."
    )


class LearnerTokenRefreshSerializer(_BaseRoleTokenRefreshSerializer):
    access_attr = "has_learner_access"
    inactive_message = (
        "Learner account is inactive or unauthorized."
    )


class InstructorTokenRefreshSerializer(_BaseRoleTokenRefreshSerializer):
    access_attr = "has_instructor_access"
    inactive_message = (
        "Instructor account is suspended, unapproved, or inactive."
    )


# --------------------------------------------------
# PORTAL SWITCH SERIALIZER
# --------------------------------------------------

class PortalSwitchSerializer(serializers.Serializer):
    """Switch between Learner and Instructor portals."""

    target_portal = serializers.ChoiceField(
        choices=("learner", "instructor")
    )
    refresh = serializers.CharField(
        required=False,
        allow_blank=True,
        write_only=True,
    )

    def validate(self, attrs: dict) -> dict:
        request = self.context.get("request")
        user = getattr(request, "user", None)

        if user is None or not user.is_authenticated:
            raise AuthenticationFailed("Authentication is required.")

        if getattr(user, "has_portal_access", False):
            raise PermissionDenied(
                "Super Admin sessions remain scoped to the Admin Portal."
            )

        target_portal = attrs["target_portal"]

        if target_portal == "instructor" and not getattr(
            user, "has_instructor_access", False
        ):
            raise PermissionDenied(
                "Approved instructor status is required before "
                "opening the Instructor Portal."
            )

        if target_portal == "learner" and not getattr(
            user, "has_learner_access", False
        ):
            raise PermissionDenied(
                "Active learner privileges are required."
            )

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
                user,
                context={"portal_role": target_portal},
            ).data,
        }


# --------------------------------------------------
# LEARNER REGISTRATION
# --------------------------------------------------

class LearnerRegisterSerializer(serializers.Serializer):
    """Public learner self-registration."""

    full_name = serializers.CharField(
        max_length=150,
        min_length=2,
    )
    email = serializers.EmailField()
    password = serializers.CharField(
        write_only=True,
        min_length=8,
        trim_whitespace=False,
    )

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()

        if User.objects.filter(email=normalized).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )

        return normalized

    def validate(self, attrs: dict) -> dict:
        candidate = User(
            email=attrs["email"],
            full_name=attrs["full_name"].strip(),
        )

        validate_password(attrs["password"], user=candidate)

        return attrs

    def create(self, validated_data: dict) -> object:
        return User.objects.create_user(
            email=validated_data["email"],
            password=validated_data["password"],
            full_name=validated_data["full_name"].strip(),
        )


# --------------------------------------------------
# LOGOUT
# --------------------------------------------------

class LogoutSerializer(serializers.Serializer):
    """Blacklist refresh token during logout."""

    refresh = serializers.CharField(write_only=True)

    def validate_refresh(self, value: str) -> str:
        if not value or not value.strip():
            raise serializers.ValidationError(
                "Refresh token is required."
            )

        return value.strip()

    def save(self, **kwargs: object) -> None:
        raw_token = self.validated_data["refresh"]

        try:
            token = RefreshToken(raw_token)
            token.blacklist()
        except TokenError as exc:
            raise serializers.ValidationError({
                "refresh": (
                    "Refresh token is invalid, expired, "
                    "or already revoked."
                )
            }) from exc


# --------------------------------------------------
# LEARNER PROFILE SERIALIZER
# --------------------------------------------------

class LearnerProfileSerializer(serializers.ModelSerializer):
    """Read and update the authenticated learner's profile."""

    full_name = serializers.CharField(
        source="user.full_name",
        max_length=150,
    )

    email = serializers.EmailField(
        source="user.email",
    )

    profile_completion = serializers.SerializerMethodField()

    class Meta:
        model = LearnerProfile
        fields = (
            "full_name",
            "email",
            "headline",
            "location",
            "primary_track",
            "occupation",
            "skills",
            "learning_interests",
            "bio",
            "linkedin_url",
            "github_url",
            "profile_picture",
            "profile_completion",
        )

    def validate_email(self, value: str) -> str:
        normalized = value.strip().lower()
        request = self.context.get("request")

        if User.objects.filter(
            email__iexact=normalized
        ).exclude(pk=request.user.pk).exists():
            raise serializers.ValidationError(
                "An account with this email already exists."
            )

        return normalized

    def validate_skills(self, value: list) -> list:
        if not isinstance(value, list):
            raise serializers.ValidationError(
                "Skills must be a list."
            )

        cleaned = []

        for item in value:
            skill = str(item).strip()

            if skill and skill.lower() not in [
                existing.lower() for existing in cleaned
            ]:
                cleaned.append(skill)

        if len(cleaned) > 30:
            raise serializers.ValidationError(
                "You can add up to 30 skills."
            )

        return cleaned

    def validate_learning_interests(self, value: list) -> list:
        if not isinstance(value, list):
            raise serializers.ValidationError(
                "Learning interests must be a list."
            )

        cleaned = []

        for item in value:
            interest = str(item).strip()

            if interest and interest.lower() not in [
                existing.lower() for existing in cleaned
            ]:
                cleaned.append(interest)

        if len(cleaned) > 20:
            raise serializers.ValidationError(
                "You can add up to 20 learning interests."
            )

        return cleaned

    def get_profile_completion(self, obj: LearnerProfile) -> int:
        fields = [
            obj.user.full_name,
            obj.headline,
            obj.location,
            obj.primary_track,
            obj.occupation,
            obj.skills,
            obj.learning_interests,
            obj.bio,
            obj.linkedin_url,
            obj.github_url,
            obj.profile_picture,
        ]

        completed = sum(bool(value) for value in fields)

        return round((completed / len(fields)) * 100)

    def update(self, instance, validated_data):
        user_data = validated_data.pop("user", {})
        user_fields = []

        if "full_name" in user_data:
            instance.user.full_name = user_data["full_name"].strip()
            user_fields.append("full_name")

        if "email" in user_data:
            instance.user.email = user_data["email"]
            user_fields.append("email")

        if user_fields:
            user_fields.append("updated_at")
            instance.user.save(update_fields=user_fields)

        return super().update(instance, validated_data)


# --------------------------------------------------
# LEARNER CHANGE PASSWORD
# --------------------------------------------------

class LearnerChangePasswordSerializer(serializers.Serializer):
    """Validate current password before changing it."""

    current_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
    )

    new_password = serializers.CharField(
        write_only=True,
        min_length=8,
        trim_whitespace=False,
    )

    confirm_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
    )

    def validate(self, attrs: dict) -> dict:
        request = self.context.get("request")
        user = request.user

        if not user.check_password(attrs["current_password"]):
            raise serializers.ValidationError({
                "current_password": "Your current password is incorrect."
            })

        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({
                "confirm_password": (
                    "New password and confirmation do not match."
                )
            })

        if user.check_password(attrs["new_password"]):
            raise serializers.ValidationError({
                "new_password": (
                    "New password must be different from your current password."
                )
            })

        validate_password(attrs["new_password"], user=user)

        return attrs


# --------------------------------------------------
# LEARNER SETTINGS
# --------------------------------------------------

class LearnerSettingsSerializer(serializers.ModelSerializer):
    """Validate and update learner preferences."""

    class Meta:
        model = LearnerSettings
        fields = (
            "daily_goal_minutes",
            "weekly_hours_target",
            "playback_speed",
            "autoplay_next_lesson",
            "email_digest",
            "assessment_reminders",
            "profile_public",
        )

    def validate_daily_goal_minutes(self, value: int) -> int:
        if not 5 <= value <= 600:
            raise serializers.ValidationError(
                "Daily goal must be between 5 and 600 minutes."
            )

        return value

    def validate_weekly_hours_target(self, value: int) -> int:
        if not 1 <= value <= 168:
            raise serializers.ValidationError(
                "Weekly target must be between 1 and 168 hours."
            )

        return value

    def validate_playback_speed(self, value: float) -> float:
        if not 0.5 <= value <= 2.0:
            raise serializers.ValidationError(
                "Playback speed must be between 0.5x and 2.0x."
            )

        return value
