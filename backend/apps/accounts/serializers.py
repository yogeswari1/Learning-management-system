"""Serializers for Super Admin JWT authentication."""

from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.models import update_last_login
from rest_framework import serializers
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import RefreshToken

User = get_user_model()


class SuperAdminUserSerializer(serializers.ModelSerializer):
    """Read-only representation of an authenticated Super Admin account."""

    class Meta:
        model = User
        fields = (
            "id",
            "email",
            "full_name",
            "is_super_admin",
            "last_login",
            "created_at",
        )
        read_only_fields = fields


class LoginSerializer(serializers.Serializer):
    """Validate Super Admin credentials and issue a JWT token pair."""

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

        if not getattr(user, "has_portal_access", False):
            raise PermissionDenied("Super Admin privileges are required to access this portal.")

        update_last_login(None, user)

        refresh = RefreshToken.for_user(user)
        refresh["role"] = "super_admin"
        access = refresh.access_token
        access["role"] = "super_admin"

        return {
            "access": str(access),
            "refresh": str(refresh),
            "user": SuperAdminUserSerializer(user).data,
        }


class SuperAdminTokenRefreshSerializer(TokenRefreshSerializer):
    """Refresh access tokens while verifying the user remains an active Super Admin."""

    def validate(self, attrs: dict) -> dict:
        try:
            incoming = RefreshToken(attrs["refresh"])
        except TokenError as exc:
            raise AuthenticationFailed("Refresh token is invalid or expired.") from exc

        user_id = incoming.get(api_settings.USER_ID_CLAIM)
        user = User.objects.filter(id=user_id).first() if user_id else None
        if user is None or not getattr(user, "has_portal_access", False):
            raise AuthenticationFailed("Super Admin account is inactive or unauthorized.")

        try:
            data = super().validate(attrs)
        except TokenError as exc:
            raise AuthenticationFailed("Refresh token is invalid or expired.") from exc

        return data


class LogoutSerializer(serializers.Serializer):
    """Validate and blacklist a refresh token on Super Admin logout."""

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
