"""URL routes for Super Admin authentication endpoints."""

from django.urls import path

from .views import (
    CurrentSuperAdminView,
    LoginView,
    LogoutView,
    PortalSwitchView,
    RefreshTokenView,
)

app_name = "accounts"

urlpatterns = [
    path("login/", LoginView.as_view(), name="login"),
    path("refresh/", RefreshTokenView.as_view(), name="token-refresh"),
    path("logout/", LogoutView.as_view(), name="logout"),
    path("me/", CurrentSuperAdminView.as_view(), name="me"),
    path("switch-portal/", PortalSwitchView.as_view(), name="switch-portal"),
]
