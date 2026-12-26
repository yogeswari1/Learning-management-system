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


def get_user_organization(user):
    """Return the user's organization."""
    if not user or not user.is_authenticated:
        return None

    from .models import Organization

    owned = Organization.objects.filter(
        owner=user
    ).order_by("-created_at").first()

    if owned:
        return owned

    membership = get_active_membership(user)
    return membership.organization if membership else None


def get_user_org_role(user, organization):
    """Return the user's role within the specified organization."""
    if not user or not user.is_authenticated or not organization:
        return None

    if organization.owner_id == user.pk:
        return OrganizationMembership.Role.OWNER

    membership = OrganizationMembership.objects.filter(
        user=user,
        organization=organization,
        is_active=True,
        status=OrganizationMembership.Status.ACTIVE,
    ).first()

    return membership.role if membership else None


def is_org_owner(user, organization):
    """Check actual organization ownership."""
    return bool(
        user
        and user.is_authenticated
        and organization
        and organization.owner_id == user.pk
    )


def is_org_manager(user, organization):
    """Allow owner or organization admin management actions."""
    if not organization or organization.status not in [
        "active",
        "trial",
    ]:
        return False

    role = get_user_org_role(user, organization)

    return role in {
        OrganizationMembership.Role.OWNER,
        OrganizationMembership.Role.ADMIN,
        OrganizationMembership.Role.ORG_ADMIN,
    }


def can_manage_role(actor_role, target_role):
    """Check whether an organization role can manage another role."""
    Role = OrganizationMembership.Role

    manageable_roles = {
        Role.OWNER: {
            Role.ADMIN,
            Role.ORG_ADMIN,
            Role.MANAGER,
            Role.GROUP_ADMIN,
            Role.EMPLOYEE,
            Role.MEMBER,
        },
        Role.ADMIN: {
            Role.MANAGER,
            Role.GROUP_ADMIN,
            Role.EMPLOYEE,
            Role.MEMBER,
        },
        Role.ORG_ADMIN: {
            Role.MANAGER,
            Role.GROUP_ADMIN,
            Role.EMPLOYEE,
            Role.MEMBER,
        },
        Role.MANAGER: {
            Role.EMPLOYEE,
            Role.MEMBER,
        },
        Role.GROUP_ADMIN: {
            Role.EMPLOYEE,
            Role.MEMBER,
        },
    }

    return target_role in manageable_roles.get(actor_role, set())