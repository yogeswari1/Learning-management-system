from django.urls import path

from .views import (
    AdminApproveInstructorApplicationView,
    AdminInstructorApplicationListView,
    AdminInstructorProfileListView,
    AdminInstructorProfileStatusView,
    AdminRejectInstructorApplicationView,
)

app_name = "admin_instructors"

urlpatterns = [
    path("applications/", AdminInstructorApplicationListView.as_view(), name="application-list"),
    path(
        "applications/<uuid:application_id>/approve/",
        AdminApproveInstructorApplicationView.as_view(),
        name="application-approve",
    ),
    path(
        "applications/<uuid:application_id>/reject/",
        AdminRejectInstructorApplicationView.as_view(),
        name="application-reject",
    ),
    path("profiles/", AdminInstructorProfileListView.as_view(), name="profile-list"),
    path(
        "profiles/<uuid:profile_id>/status/",
        AdminInstructorProfileStatusView.as_view(),
        name="profile-status",
    ),
]
