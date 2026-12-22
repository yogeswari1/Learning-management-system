"""URL routes for Learner Portal authentication and registration endpoints."""

from django.urls import path

from .views import (
    CurrentLearnerView,
    LearnerLoginView,
    LearnerLogoutView,
    LearnerRefreshTokenView,
    LearnerRegisterView,
    LearnerProfileView,
    LearnerSettingsView,
     LearnerChangePasswordView,
)

app_name = "learner_accounts"

urlpatterns = [
    path("login/", LearnerLoginView.as_view(), name="login"),
    path("refresh/", LearnerRefreshTokenView.as_view(), name="token-refresh"),
    path("logout/", LearnerLogoutView.as_view(), name="logout"),
    path("me/", CurrentLearnerView.as_view(), name="me"),
    path("register/", LearnerRegisterView.as_view(), name="register"),
        path("profile/", LearnerProfileView.as_view(), name="profile"),
    path("settings/", LearnerSettingsView.as_view(), name="settings"),
    path(
    "password/change/",
    LearnerChangePasswordView.as_view(),
    name="password-change",
),
]
