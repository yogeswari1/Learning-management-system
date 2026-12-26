"""URL routes for Enterprise Organizations, Business Learning Paths, Team Plans, and Employee Learning."""

from django.urls import path

from .auth import (
    BusinessCurrentUserView,
    BusinessLoginView,
    BusinessLogoutView,
    BusinessRefreshTokenView,
)
from .views import (
    AcceptInvitationView,
    AdminApproveOnboardingRequestView,
    AdminDemoRequestListView,
    AdminOrganizationProvisionView,
    AdminRejectOnboardingRequestView,
    AdminTeamPlanPricingView,
    ApproveTeamSubscriptionPaymentView,
    BusinessAnalyticsCSVExportView,
    BusinessAnalyticsView,
    BusinessAssignmentSubmissionGradeView,
    BusinessAssignmentSubmitView,
    BusinessCertificatesView,
    BusinessCourseAssignmentDetailView,
    BusinessCourseAssignmentListCreateView,
    BusinessCourseCatalogView,
    BusinessCourseDetailView,
    BusinessDashboardView,
    BusinessDemoDataView,
    BusinessDemoRequestCreateView,
    BusinessEmployeeAssignmentDetailView,
    BusinessEmployeeAssignmentListCreateView,
    BusinessEmployeeLearningView,
    BusinessNotificationListView,
    BusinessQuizDetailView,
    BusinessQuizListCreateView,
    BusinessQuizSubmitView,
    BusinessSendDueRemindersView,
    DepartmentDetailView,
    DepartmentListCreateView,
    EmployeeLearningDashboardView,
    EmployeeLearningHubView,
    EmployeeLearningGoalView,
    EmployeeLearningSessionView,
    EmployeeLearningSessionDetailView,
    EmployeeCourseFeedbackView,
    EmployeeCommunityPostView,
    EmployeeCourseFeedbackView,
    EmployeeLearningDashboardView,
    EmployeeLearningGoalView,
    EmployeeLearningHubView,
    InvitationPreviewView,
    LearningPathAssignmentListCreateView,
    LearningPathCourseRemoveView,
    LearningPathCoursesManageView,
    LearningPathDetailView,
    LearningPathListCreateView,
    MyOrganizationView,
    MyTeamSubscriptionPaymentsView,
    OrganizationCourseAssignmentView,
    OrganizationCustomCourseDetailView,
    OrganizationCustomCourseListCreateView,
    OrganizationCustomLessonCreateView,
    OrganizationCustomLessonDeleteView,
    OrganizationInvitationListCreateView,
    OrganizationInvitationResendView,
    OrganizationInvitationRevokeView,
    OrganizationMemberBulkImportView,
    OrganizationMemberDetailView,
    OrganizationMemberListView,
    OrganizationProfileView,
    OrganizationRegistrationView,
    PendingTeamSubscriptionPaymentsView,
    PendingTeamSubscriptionPricingView,
    PublicTeamPlanPricingView,
    RejectTeamSubscriptionPaymentView,
    SetTeamSubscriptionPriceView,
    SubmitTeamSubscriptionPaymentView,
    TeamDetailView,
    TeamListCreateView,
    TeamPaymentInstructionsView,
    WorkspaceContextView,
)

app_name = "organizations"

urlpatterns = [
    # Dedicated HRX Business Authentication
    path("auth/login/", BusinessLoginView.as_view(), name="business-login"),
    path("auth/refresh/", BusinessRefreshTokenView.as_view(), name="business-token-refresh"),
    path("auth/logout/", BusinessLogoutView.as_view(), name="business-logout"),
    path("auth/me/", BusinessCurrentUserView.as_view(), name="business-me"),
    # Public Business Landing & Invitation Preview
    path("demo-requests/", BusinessDemoRequestCreateView.as_view(), name="demo-request-create"),
    path("invitations/preview/", InvitationPreviewView.as_view(), name="invitation-preview"),
    # Super Admin Organization Provisioning
    path("provision/", AdminOrganizationProvisionView.as_view(), name="admin-provision"),
    path("admin/demo-requests/", AdminDemoRequestListView.as_view(), name="admin-demo-requests"),
    path(
        "admin/onboarding-requests/<uuid:request_id>/approve/",
        AdminApproveOnboardingRequestView.as_view(),
        name="admin-onboarding-approve",
    ),
    path(
        "admin/onboarding-requests/<uuid:request_id>/reject/",
        AdminRejectOnboardingRequestView.as_view(),
        name="admin-onboarding-reject",
    ),
    # Workspace Context & Onboarding
    path("workspace/me/", WorkspaceContextView.as_view(), name="workspace-me"),
    path("invitations/accept/", AcceptInvitationView.as_view(), name="invitation-accept"),
    # Organization Profile, Departments & Teams
    path("workspace/profile/", OrganizationProfileView.as_view(), name="workspace-profile"),
    path("workspace/departments/", DepartmentListCreateView.as_view(), name="department-list"),
    path(
        "workspace/departments/<uuid:department_id>/",
        DepartmentDetailView.as_view(),
        name="department-detail",
    ),
    path("workspace/teams/", TeamListCreateView.as_view(), name="team-list"),
    path("workspace/teams/<uuid:team_id>/", TeamDetailView.as_view(), name="team-detail"),
    # Employee Directory & Invitations
    path("workspace/members/", OrganizationMemberListView.as_view(), name="member-list"),
    path(
        "workspace/members/bulk-import/",
        OrganizationMemberBulkImportView.as_view(),
        name="member-bulk-import",
    ),
    path(
        "workspace/members/<uuid:member_id>/",
        OrganizationMemberDetailView.as_view(),
        name="member-detail",
    ),
    path(
        "workspace/invitations/",
        OrganizationInvitationListCreateView.as_view(),
        name="invitation-list",
    ),
    path(
        "workspace/invitations/<uuid:invitation_id>/resend/",
        OrganizationInvitationResendView.as_view(),
        name="invitation-resend",
    ),
    path(
        "workspace/invitations/<uuid:invitation_id>/revoke/",
        OrganizationInvitationRevokeView.as_view(),
        name="invitation-revoke",
    ),
    # Business Course Catalog & Assignments
    path("workspace/courses/", BusinessCourseCatalogView.as_view(), name="workspace-courses"),
    path(
        "workspace/courses/<uuid:course_id>/",
        BusinessCourseDetailView.as_view(),
        name="workspace-course-detail",
    ),
    path(
        "workspace/course-assignments/",
        BusinessCourseAssignmentListCreateView.as_view(),
        name="course-assignment-list",
    ),
    path(
        "workspace/course-assignments/<uuid:assignment_id>/",
        BusinessCourseAssignmentDetailView.as_view(),
        name="course-assignment-detail",
    ),
    # Learning Paths
    path("workspace/learning-paths/", LearningPathListCreateView.as_view(), name="learning-path-list"),
    path(
        "workspace/learning-paths/<uuid:path_id>/",
        LearningPathDetailView.as_view(),
        name="learning-path-detail",
    ),
    path(
        "workspace/learning-paths/<uuid:path_id>/courses/",
        LearningPathCoursesManageView.as_view(),
        name="learning-path-courses",
    ),
    path(
        "workspace/learning-paths/<uuid:path_id>/courses/<uuid:item_id>/",
        LearningPathCourseRemoveView.as_view(),
        name="learning-path-course-remove",
    ),
    path(
        "workspace/learning-path-assignments/",
        LearningPathAssignmentListCreateView.as_view(),
        name="learning-path-assignment-list",
    ),
    # Dashboard, Analytics & CSV Export
    path("workspace/dashboard/", BusinessDashboardView.as_view(), name="workspace-dashboard"),
    path("workspace/analytics/", BusinessAnalyticsView.as_view(), name="workspace-analytics"),
    path(
        "workspace/analytics/export/",
        BusinessAnalyticsCSVExportView.as_view(),
        name="workspace-analytics-export",
    ),
    # Employee Learning Experience
    path("workspace/my-learning/", BusinessEmployeeLearningView.as_view(), name="workspace-my-learning"),
    path("workspace/certificates/", BusinessCertificatesView.as_view(), name="workspace-certificates"),
    path("workspace/demo-data/", BusinessDemoDataView.as_view(), name="workspace-demo-data"),
    # Company-Specific Custom Courses & Notifications
    path(
        "workspace/custom-courses/",
        OrganizationCustomCourseListCreateView.as_view(),
        name="custom-course-list",
    ),
    path(
        "workspace/custom-courses/<uuid:course_id>/",
        OrganizationCustomCourseDetailView.as_view(),
        name="custom-course-detail",
    ),
    path(
        "workspace/custom-courses/<uuid:course_id>/lessons/",
        OrganizationCustomLessonCreateView.as_view(),
        name="custom-course-lesson-create",
    ),
    path(
        "workspace/custom-courses/<uuid:course_id>/lessons/<uuid:lesson_id>/",
        OrganizationCustomLessonDeleteView.as_view(),
        name="custom-course-lesson-delete",
    ),
    path(
        "workspace/notifications/",
        BusinessNotificationListView.as_view(),
        name="workspace-notifications",
    ),
    path(
        "workspace/notifications/send-due-reminders/",
        BusinessSendDueRemindersView.as_view(),
        name="workspace-send-due-reminders",
    ),
    # Organization Employee Assignments & Quizzes Management
    path(
        "workspace/assignments/",
        BusinessEmployeeAssignmentListCreateView.as_view(),
        name="workspace-assignments",
    ),
    path(
        "workspace/assignments/<uuid:assignment_id>/",
        BusinessEmployeeAssignmentDetailView.as_view(),
        name="workspace-assignment-detail",
    ),
    path(
        "workspace/assignments/<uuid:assignment_id>/submit/",
        BusinessAssignmentSubmitView.as_view(),
        name="workspace-assignment-submit",
    ),
    path(
        "workspace/assignment-submissions/<uuid:submission_id>/grade/",
        BusinessAssignmentSubmissionGradeView.as_view(),
        name="workspace-assignment-grade",
    ),
    path(
        "workspace/quizzes/",
        BusinessQuizListCreateView.as_view(),
        name="workspace-quizzes",
    ),
    path(
        "workspace/quizzes/<uuid:quiz_id>/",
        BusinessQuizDetailView.as_view(),
        name="workspace-quiz-detail",
    ),
    path(
        "workspace/quizzes/<uuid:quiz_id>/submit/",
        BusinessQuizSubmitView.as_view(),
        name="workspace-quiz-submit",
    ),
    # Team Plan & Employee Learning Routes (origin/main)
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
    path(
        "team-pricing/",
        PublicTeamPlanPricingView.as_view(),
        name="public-team-pricing",
    ),
    path(
        "admin/team-pricing/",
        AdminTeamPlanPricingView.as_view(),
        name="admin-team-pricing",
    ),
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
        "employee/sessions/",
        EmployeeLearningSessionView.as_view(),
        name="employee-learning-sessions",
    ),
    path(
        "employee/sessions/<uuid:pk>/",
        EmployeeLearningSessionDetailView.as_view(),
        name="employee-learning-session-detail",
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
