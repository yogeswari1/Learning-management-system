
"""URL routes for Team Plan organization management."""

from django.urls import path

from .views import (
    AdminTeamPlanPricingView,
    EmployeeLearningDashboardView,
    EmployeeLearningHubView,
    EmployeeLearningGoalView,
    EmployeeCourseFeedbackView,
    EmployeeCommunityPostView,
    OrganizationCourseAssignmentView,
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
    path(
        "employee/dashboard/",
        EmployeeLearningDashboardView.as_view(),
        name="employee-dashboard",
    ),
    path(
        "employee/hub/",
        EmployeeLearningHubView.as_view(),
        name="employee-learning-hub",
    ),
    path(
        "employee/goals/",
        EmployeeLearningGoalView.as_view(),
        name="employee-learning-goals",
    ),
    path(
        "employee/feedback/",
        EmployeeCourseFeedbackView.as_view(),
        name="employee-course-feedback",
    ),
    path(
        "employee/community/",
        EmployeeCommunityPostView.as_view(),
        name="employee-learning-community",
    ),
    path(
        "assignments/",
        OrganizationCourseAssignmentView.as_view(),
        name="organization-course-assignments",
    ),
]


# Team Plan manual payment workflow
from .views import (
    TeamPaymentInstructionsView,
    SubmitTeamSubscriptionPaymentView,
    MyTeamSubscriptionPaymentsView,
    PendingTeamSubscriptionPaymentsView,
    ApproveTeamSubscriptionPaymentView,
    RejectTeamSubscriptionPaymentView,
)

urlpatterns += [
    path(
        "team-payment-instructions/",
        TeamPaymentInstructionsView.as_view(),
        name="team-payment-instructions",
    ),
    path(
        "team-subscriptions/<uuid:pk>/submit-payment/",
        SubmitTeamSubscriptionPaymentView.as_view(),
        name="submit-team-subscription-payment",
    ),
    path(
        "my-team-payments/",
        MyTeamSubscriptionPaymentsView.as_view(),
        name="my-team-subscription-payments",
    ),
    path(
        "admin/team-payments/pending/",
        PendingTeamSubscriptionPaymentsView.as_view(),
        name="pending-team-subscription-payments",
    ),
    path(
        "admin/team-payments/<uuid:pk>/approve/",
        ApproveTeamSubscriptionPaymentView.as_view(),
        name="approve-team-subscription-payment",
    ),
    path(
        "admin/team-payments/<uuid:pk>/reject/",
        RejectTeamSubscriptionPaymentView.as_view(),
        name="reject-team-subscription-payment",
    ),
]
