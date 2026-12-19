"""DRF permission classes restricting portal APIs to active Super Admins."""

from __future__ import annotations

from typing import TYPE_CHECKING

from rest_framework.permissions import BasePermission

if TYPE_CHECKING:
    from rest_framework.request import Request
    from rest_framework.views import APIView


class IsSuperAdmin(BasePermission):
    """Allow access exclusively to authenticated, active Super Admin accounts."""

    message = "Super Admin authentication is required to access this resource."

    def has_permission(self, request: Request, view: APIView) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and getattr(user, "has_portal_access", False)
        )


class IsLearner(BasePermission):
    """Allow access exclusively to authenticated, active Learner accounts."""

    message = "Learner authentication is required to access this resource."

    def has_permission(self, request: Request, view: APIView) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and getattr(user, "has_learner_access", False)
        )


class IsApprovedInstructor(BasePermission):
    """Allow access exclusively to active, approved Instructor accounts."""

    message = "Approved instructor privileges are required to access this resource."

    def has_permission(self, request: Request, view: APIView) -> bool:
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and getattr(user, "has_instructor_access", False)
        )
