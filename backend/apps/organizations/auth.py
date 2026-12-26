"""Dedicated HRX Business JWT authentication serializers and views."""

from __future__ import annotations

from django.contrib.auth import authenticate, get_user_model
from django.contrib.auth.hashers import check_password
from django.contrib.auth.models import update_last_login
from rest_framework import serializers, status
from rest_framework.exceptions import AuthenticationFailed, PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.settings import api_settings
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenRefreshView

from .models import BusinessDemoRequest
from .permissions import IsOrganizationMember, get_active_membership
from .serializers import OrganizationMembershipSerializer, OrganizationSerializer

User = get_user_model()


def _issue_business_tokens(user, membership) -> tuple[str, str]:
    """Issue Business-scoped JWT tokens carrying organization membership claims."""
    refresh = RefreshToken.for_user(user)
    refresh["portal"] = "business"
    refresh["org_role"] = membership.role
    refresh["org_id"] = str(membership.organization_id)

    access = refresh.access_token
    access["portal"] = "business"
    access["org_role"] = membership.role
    access["org_id"] = str(membership.organization_id)
    return str(access), str(refresh)


def _build_business_session_payload(user, membership) -> dict:
    is_admin = membership.role == membership.Role.ORG_ADMIN
    can_manage = membership.role in {membership.Role.ORG_ADMIN, membership.Role.MANAGER}
    return {
        "user": {
            "id": str(user.id),
            "email": user.email,
            "full_name": user.full_name,
        },
        "role": membership.role,
        "can_manage": can_manage,
        "is_org_admin": is_admin,
        "organization": OrganizationSerializer(membership.organization).data,
        "membership": OrganizationMembershipSerializer(membership).data,
    }


class BusinessLoginSerializer(serializers.Serializer):
    """Authenticate an authorized organization member into HRX Business."""

    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    def validate(self, attrs: dict) -> dict:
        email = attrs["email"].strip().lower()
        password = attrs["password"]

        pending_req = (
            BusinessDemoRequest.objects.filter(work_email__iexact=email)
            .order_by("-created_at")
            .first()
        )
        if pending_req is not None:
            if pending_req.approval_status == BusinessDemoRequest.ApprovalStatus.PENDING:
                if pending_req.password_hash and not check_password(
                    password, pending_req.password_hash
                ):
                    raise AuthenticationFailed("Invalid business email or password.")
                raise PermissionDenied(
                    "Your request is under review. Thank you for registering your organisation with HRX Business. Your onboarding request is awaiting Super Admin approval. You will be able to access your Business Dashboard once your request is approved."
                )
            if pending_req.approval_status == BusinessDemoRequest.ApprovalStatus.REJECTED:
                if pending_req.password_hash and not check_password(
                    password, pending_req.password_hash
                ):
                    raise AuthenticationFailed("Invalid business email or password.")
                raise PermissionDenied(
                    "Your organisation onboarding request was not approved. Please contact HRX Business support for further assistance."
                )

        user = authenticate(
            request=self.context.get("request"),
            email=email,
            password=password,
        )
        if user is None:
            raise AuthenticationFailed("Invalid business email or password.")
        if not user.is_active:
            raise AuthenticationFailed("This account is inactive.")

        membership = get_active_membership(user)
        if membership is None:
            raise PermissionDenied(
                "This account is not authorized for an active HRX Business organization."
            )

        if api_settings.UPDATE_LAST_LOGIN:
            update_last_login(None, user)

        access, refresh = _issue_business_tokens(user, membership)
        payload = _build_business_session_payload(user, membership)
        payload["access"] = access
        payload["refresh"] = refresh
        return payload


class BusinessTokenRefreshSerializer(TokenRefreshSerializer):
    """Rotate refresh tokens exclusively for active HRX Business members."""

    def validate(self, attrs: dict) -> dict:
        refresh_token = attrs["refresh"]
        try:
            token = RefreshToken(refresh_token)
        except TokenError as exc:
            raise AuthenticationFailed("Invalid or expired business refresh token.") from exc

        if token.get("portal") != "business":
            raise PermissionDenied("Token is not valid for HRX Business.")

        user_id = token.get(api_settings.USER_ID_CLAIM)
        user = User.objects.filter(id=user_id, is_active=True).first()
        if user is None:
            raise AuthenticationFailed("User account not found or inactive.")

        membership = get_active_membership(user)
        if membership is None:
            raise PermissionDenied("Organization membership is no longer active.")

        data = super().validate(attrs)
        return data


class BusinessLogoutSerializer(serializers.Serializer):
    """Blacklist a Business refresh token on logout."""

    refresh = serializers.CharField()

    def validate_refresh(self, value: str) -> str:
        try:
            self._token = RefreshToken(value)
        except TokenError as exc:
            raise serializers.ValidationError("Invalid or expired refresh token.") from exc
        return value

    def save(self, **kwargs) -> None:
        self._token.blacklist()


class BusinessLoginView(APIView):
    """Dedicated HRX Business Sign In endpoint."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def get_authenticate_header(self, request: Request) -> str:
        return 'Bearer realm="business-api"'

    def post(self, request: Request) -> Response:
        serializer = BusinessLoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class BusinessRefreshTokenView(TokenRefreshView):
    """Dedicated HRX Business token refresh endpoint."""

    authentication_classes = []
    permission_classes = [AllowAny]
    serializer_class = BusinessTokenRefreshSerializer


class BusinessLogoutView(APIView):
    """Dedicated HRX Business logout endpoint."""

    permission_classes = [IsOrganizationMember]

    def post(self, request: Request) -> Response:
        serializer = BusinessLogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": "Signed out of HRX Business."}, status=status.HTTP_200_OK)


class BusinessCurrentUserView(APIView):
    """Return the authenticated HRX Business user, membership, and organization context."""

    permission_classes = [IsOrganizationMember]

    def get(self, request: Request) -> Response:
        membership = get_active_membership(request.user)
        if membership is None:
            return Response(
                {"detail": "Active organization membership required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        return Response(
            _build_business_session_payload(request.user, membership),
            status=status.HTTP_200_OK,
        )
