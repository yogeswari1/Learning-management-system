"""URL routes for approved Instructor session refresh, profile, and logout (no separate login)."""

from django.urls import path

from .views import (
    CurrentInstructorView,
    InstructorLogoutView,
    InstructorRefreshTokenView,
)

app_name = "instructor_accounts"

urlpatterns = [
    path("refresh/", InstructorRefreshTokenView.as_view(), name="token-refresh"),
    path("logout/", InstructorLogoutView.as_view(), name="logout"),
    path("me/", CurrentInstructorView.as_view(), name="me"),
]
