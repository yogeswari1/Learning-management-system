"""Authentication API views for the Enterprise LMS Super Admin Portal."""

from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenRefreshView

from apps.accounts.permissions import IsSuperAdmin

from .serializers import (
    LoginSerializer,
    LogoutSerializer,
    SuperAdminTokenRefreshSerializer,
    SuperAdminUserSerializer,
)


class LoginView(APIView):
    """Authenticate an active Super Admin and return JWT access/refresh tokens."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request: Request) -> Response:
        serializer = LoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class RefreshTokenView(TokenRefreshView):
    """Issue a new access token (and rotated refresh token) for an active Super Admin."""

    authentication_classes = []
    permission_classes = [AllowAny]
    serializer_class = SuperAdminTokenRefreshSerializer


class LogoutView(APIView):
    """Blacklist the Super Admin refresh token to revoke future token refreshes."""

    permission_classes = [IsSuperAdmin]

    def post(self, request: Request) -> Response:
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": "Successfully logged out."}, status=status.HTTP_200_OK)


class CurrentSuperAdminView(APIView):
    """Return the profile of the currently authenticated Super Admin."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        serializer = SuperAdminUserSerializer(request.user)
        return Response(serializer.data, status=status.HTTP_200_OK)
