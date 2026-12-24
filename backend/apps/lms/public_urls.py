from django.urls import path

from .public_views import PublicPublishedLMSCourseDetailView
from .views import PublicPublishedInstructorCoursesView

app_name = "public_lms"

urlpatterns = [
    path("courses/", PublicPublishedInstructorCoursesView.as_view(), name="public-courses"),
    path(
        "courses/<uuid:course_id>/",
        PublicPublishedLMSCourseDetailView.as_view(),
        name="public-course-detail",
    ),
]
