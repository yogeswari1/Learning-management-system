from django.urls import path

from .views import PublicPublishedInstructorCoursesView

app_name = "public_lms"

urlpatterns = [
    path("courses/", PublicPublishedInstructorCoursesView.as_view(), name="public-courses"),
]
