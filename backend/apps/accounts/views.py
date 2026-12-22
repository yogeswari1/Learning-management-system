
"""Authentication API views for HRX LMS Super Admin and Learner Portals."""

from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenRefreshView

from .models import LearnerProfile, LearnerSettings
from apps.accounts.permissions import IsApprovedInstructor, IsLearner, IsSuperAdmin

from .serializers import (
    LearnerChangePasswordSerializer,
    LearnerProfileSerializer,
    LearnerSettingsSerializer,
    InstructorTokenRefreshSerializer,
    LearnerLoginSerializer,
    LearnerRegisterSerializer,
    LearnerTokenRefreshSerializer,
    LearnerUserSerializer,
    LoginSerializer,
    LogoutSerializer,
    PortalSwitchSerializer,
    PortalUserSerializer,
    SuperAdminTokenRefreshSerializer,
    SuperAdminUserSerializer,
)


class _PublicAuthAPIView(APIView):
    """Unauthenticated login view base that preserves HTTP 401 on invalid credentials."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def get_authenticate_header(self, request: Request) -> str:
        return 'Bearer realm="api"'


class LoginView(_PublicAuthAPIView):
    """Authenticate an active Super Admin and return JWT access/refresh tokens."""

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


class LearnerLoginView(_PublicAuthAPIView):
    """Authenticate an active Learner and return Learner-scoped JWT tokens."""

    def post(self, request: Request) -> Response:
        serializer = LearnerLoginSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class LearnerRefreshTokenView(TokenRefreshView):
    """Issue a new access token (and rotated refresh token) for an active Learner."""

    authentication_classes = []
    permission_classes = [AllowAny]
    serializer_class = LearnerTokenRefreshSerializer


class LearnerLogoutView(APIView):
    """Blacklist the Learner refresh token to revoke future token refreshes."""

    permission_classes = [IsLearner]

    def post(self, request: Request) -> Response:
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": "Successfully logged out."}, status=status.HTTP_200_OK)


class CurrentLearnerView(APIView):
    """Return the profile of the currently authenticated Learner."""

    permission_classes = [IsLearner]

    def get(self, request: Request) -> Response:
        serializer = LearnerUserSerializer(request.user)
        return Response(serializer.data, status=status.HTTP_200_OK)


class LearnerRegisterView(APIView):
    """Allow public self-registration for standard Learner accounts only."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def post(self, request: Request) -> Response:
        serializer = LearnerRegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(
            LearnerUserSerializer(user).data,
            status=status.HTTP_201_CREATED,
        )


class PortalSwitchView(APIView):
    """Seamlessly exchange tokens between Learner and approved Instructor contexts."""

    permission_classes = [IsAuthenticated]

    def post(self, request: Request) -> Response:
        serializer = PortalSwitchSerializer(
            data=request.data, context={"request": request}
        )
        serializer.is_valid(raise_exception=True)
        return Response(serializer.validated_data, status=status.HTTP_200_OK)


class InstructorRefreshTokenView(TokenRefreshView):
    """Refresh JWT tokens while enforcing active Instructor eligibility."""

    authentication_classes = []
    permission_classes = [AllowAny]
    serializer_class = InstructorTokenRefreshSerializer


class InstructorLogoutView(APIView):
    """Blacklist Instructor refresh token on logout."""

    permission_classes = [IsApprovedInstructor]

    def post(self, request: Request) -> Response:
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response({"detail": "Successfully logged out."}, status=status.HTTP_200_OK)


class CurrentInstructorView(APIView):
    """Return profile of the currently authenticated approved Instructor."""

    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        serializer = PortalUserSerializer(
            request.user, context={"portal_role": "instructor"}
        )
        return Response(serializer.data, status=status.HTTP_200_OK)


class LearnerProfileView(APIView):
    """Retrieve or update only the authenticated learner's profile."""

    permission_classes = [IsLearner]

    def get(self, request: Request) -> Response:
        profile, _ = LearnerProfile.objects.get_or_create(
            user=request.user
        )
        serializer = LearnerProfileSerializer(
            profile,
            context={"request": request},
        )
        return Response(serializer.data, status=status.HTTP_200_OK)

    def put(self, request: Request) -> Response:
        return self._update_profile(request, partial=False)

    def patch(self, request: Request) -> Response:
        return self._update_profile(request, partial=True)

    def _update_profile(self, request: Request, partial: bool) -> Response:
        profile, _ = LearnerProfile.objects.get_or_create(
            user=request.user
        )
        serializer = LearnerProfileSerializer(
            profile,
            data=request.data,
            partial=partial,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_200_OK)


class LearnerSettingsView(APIView):
    """Retrieve or update only the authenticated learner's settings."""

    permission_classes = [IsLearner]

    def get(self, request: Request) -> Response:
        learner_settings, _ = LearnerSettings.objects.get_or_create(
            user=request.user
        )
        serializer = LearnerSettingsSerializer(learner_settings)
        return Response(serializer.data, status=status.HTTP_200_OK)

    def put(self, request: Request) -> Response:
        return self._update_settings(request, partial=False)

    def patch(self, request: Request) -> Response:
        return self._update_settings(request, partial=True)

    def _update_settings(self, request: Request, partial: bool) -> Response:
        learner_settings, _ = LearnerSettings.objects.get_or_create(
            user=request.user
        )
        serializer = LearnerSettingsSerializer(
            learner_settings,
            data=request.data,
            partial=partial,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data, status=status.HTTP_200_OK)


class LearnerChangePasswordView(APIView):
    """Allow an authenticated learner to securely change their password."""

    permission_classes = [IsLearner]

    def post(self, request: Request) -> Response:
        serializer = LearnerChangePasswordSerializer(
            data=request.data,
            context={"request": request},
        )
        serializer.is_valid(raise_exception=True)

        request.user.set_password(
            serializer.validated_data["new_password"]
        )
        request.user.save(update_fields=["password", "updated_at"])

        return Response(
            {"detail": "Password changed successfully."},
            status=status.HTTP_200_OK,
        )
