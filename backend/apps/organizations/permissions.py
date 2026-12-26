"""Organization-scoped DRF permissions enforcing strict tenant data isolation."""

from __future__ import annotations

from typing import TYPE_CHECKING

from rest_framework.permissions import BasePermission

from .models import OrganizationMembership

if TYPE_CHECKING:
    from rest_framework.request import Request
    from rest_framework.views import APIView


def get_active_membership(user) -> OrganizationMembership | None:
    """Return the user's active OrganizationMembership, if any."""
    if not user or not user.is_authenticated:
        return None
    return (
        OrganizationMembership.objects.select_related("organization", "department", "team")
        .filter(user=user, is_active=True, organization__status__in=["active", "trial"])
        .order_by("created_at")
        .first()
    )


class IsOrganizationMember(BasePermission):
    """Allow access exclusively to active members of an organization."""

    message = "Active organization membership is required to access HRX Business."

    def has_permission(self, request: Request, view: APIView) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False
        return get_active_membership(user) is not None


class IsOrganizationAdminOrManager(BasePermission):
    """Allow access exclusively to Organization Admins, Team Managers, or Group Admins."""

    message = "Organization Admin, Manager, or Group Admin privileges are required."

    def has_permission(self, request: Request, view: APIView) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False
        membership = get_active_membership(user)
        return bool(
            membership
            and membership.role
            in {
                OrganizationMembership.Role.ORG_ADMIN,
                OrganizationMembership.Role.MANAGER,
                OrganizationMembership.Role.GROUP_ADMIN,
            }
        )


class IsOrganizationAdmin(BasePermission):
    """Allow access exclusively to Organization Admins."""

    message = "Organization Admin privileges are required."

    def has_permission(self, request: Request, view: APIView) -> bool:
        user = request.user
        if not user or not user.is_authenticated:
            return False
        membership = get_active_membership(user)
        return bool(
            membership
            and membership.role == OrganizationMembership.Role.ORG_ADMIN
        )
