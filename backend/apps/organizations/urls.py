
"""URL routes for Team Plan organization management."""

from django.urls import path

from .views import (
    AdminTeamPlanPricingView,
    MyOrganizationView,
    OrganizationRegistrationView,
    PendingTeamSubscriptionPricingView,
    PublicTeamPlanPricingView,
    SetTeamSubscriptionPriceView,
)

app_name = "organizations"

urlpatterns = [
    # Organization registration and learner details
    path(
        "register/",
        OrganizationRegistrationView.as_view(),
        name="register",
    ),
    path(
        "my-organization/",
        MyOrganizationView.as_view(),
        name="my-organization",
    ),

    # Public Team Plan pricing
    path(
        "team-pricing/",
        PublicTeamPlanPricingView.as_view(),
        name="public-team-pricing",
    ),

    # Super Admin global Team Plan pricing
    path(
        "admin/team-pricing/",
        AdminTeamPlanPricingView.as_view(),
        name="admin-team-pricing",
    ),

    # Super Admin organization-specific subscription management
    path(
        "admin/team-subscriptions/pending-pricing/",
        PendingTeamSubscriptionPricingView.as_view(),
        name="pending-team-pricing",
    ),
    path(
        "admin/team-subscriptions/<uuid:pk>/set-price/",
        SetTeamSubscriptionPriceView.as_view(),
        name="set-team-price",
    ),
]
