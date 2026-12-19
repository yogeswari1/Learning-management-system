from django.urls import path

from .views import AdminCourseReviewActionView, AdminCourseReviewListView

app_name = "admin_course_reviews"

urlpatterns = [
    path("", AdminCourseReviewListView.as_view(), name="review-list"),
    path("<uuid:course_id>/review/", AdminCourseReviewActionView.as_view(), name="review-action"),
]
