"""URL routes for Super Admin Dashboard, Courses, Categories, and Enrollments."""

from django.urls import path

from .superadmin_views import (
    AdminAssessmentDetailView,
    AdminAssessmentListCreateView,
    AdminAssignmentDetailView,
    AdminAssignmentListCreateView,
    AdminCategoryDetailView,
    AdminCategoryListCreateView,
    AdminCertificateDetailView,
    AdminCertificateListView,
    AdminCertificateRevokeView,
    AdminCourseDetailView,
    AdminCourseListCreateView,
    AdminDashboardOverviewView,
    AdminDashboardTrendsView,
    AdminEnrollmentDetailView,
    AdminEnrollmentListCreateView,
    AdminOrderDetailView,
    AdminOrderListView,
    AdminQuestionBankDetailView,
    AdminQuestionBankListCreateView,
    AdminRecentEnrollmentsView,
    AdminRecentOrdersView,
)

app_name = "superadmin_lms"

urlpatterns = [
    path("dashboard/overview/", AdminDashboardOverviewView.as_view(), name="dashboard-overview"),
    path("dashboard/trends/", AdminDashboardTrendsView.as_view(), name="dashboard-trends"),
    path("enrollments/recent/", AdminRecentEnrollmentsView.as_view(), name="recent-enrollments"),
    path("orders/recent/", AdminRecentOrdersView.as_view(), name="recent-orders"),
    path("courses/", AdminCourseListCreateView.as_view(), name="courses-list-create"),
    path("courses/<uuid:course_id>/", AdminCourseDetailView.as_view(), name="courses-detail"),
    path("categories/", AdminCategoryListCreateView.as_view(), name="categories-list-create"),
    path("categories/<uuid:category_id>/", AdminCategoryDetailView.as_view(), name="categories-detail"),
    path("enrollments/", AdminEnrollmentListCreateView.as_view(), name="enrollments-list-create"),
    path("enrollments/<uuid:enrollment_id>/", AdminEnrollmentDetailView.as_view(), name="enrollments-detail"),
    path("orders/", AdminOrderListView.as_view(), name="orders-list"),
    path("orders/<uuid:order_id>/", AdminOrderDetailView.as_view(), name="orders-detail"),
    path("assessments/", AdminAssessmentListCreateView.as_view(), name="assessments-list-create"),
    path("assessments/<uuid:assessment_id>/", AdminAssessmentDetailView.as_view(), name="assessments-detail"),
    path("assignments/", AdminAssignmentListCreateView.as_view(), name="assignments-list-create"),
    path("assignments/<uuid:assignment_id>/", AdminAssignmentDetailView.as_view(), name="assignments-detail"),
    path("certificates/", AdminCertificateListView.as_view(), name="certificates-list"),
    path("certificates/<uuid:certificate_id>/", AdminCertificateDetailView.as_view(), name="certificates-detail"),
    path("certificates/<uuid:certificate_id>/revoke/", AdminCertificateRevokeView.as_view(), name="certificates-revoke"),
    path("question-banks/", AdminQuestionBankListCreateView.as_view(), name="question-banks-list-create"),
    path("question-banks/<uuid:assessment_id>/", AdminQuestionBankDetailView.as_view(), name="question-banks-detail"),
]
