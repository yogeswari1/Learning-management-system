"""URL routes for Learner Portal authentication and registration endpoints."""

from django.urls import path

from .views import (
    CurrentLearnerView,
    LearnerLoginView,
    LearnerLogoutView,
    LearnerRefreshTokenView,
    LearnerRegisterView,
)

app_name = "learner_accounts"

urlpatterns = [
    path("login/", LearnerLoginView.as_view(), name="login"),
    path("refresh/", LearnerRefreshTokenView.as_view(), name="token-refresh"),
    path("logout/", LearnerLogoutView.as_view(), name="logout"),
    path("me/", CurrentLearnerView.as_view(), name="me"),
    path("register/", LearnerRegisterView.as_view(), name="register"),
]
