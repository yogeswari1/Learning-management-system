from django.urls import path

from apps.enrollments.views import (
    EnrollmentDetailView,
    EnrollmentListCreateView,
)

urlpatterns = [
    path("", EnrollmentListCreateView.as_view(), name="enrollment-list"),
    path("<uuid:id>/", EnrollmentDetailView.as_view(), name="enrollment-detail"),
]