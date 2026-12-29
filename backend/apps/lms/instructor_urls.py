from django.urls import path

from apps.instructors.views import InstructorSelfProfileView

from .views import (
    InstructorAnnouncementListCreateView,
    InstructorAssessmentListCreateView,
    InstructorAssignmentListCreateView,
    InstructorCourseBundleDetailView,
    InstructorCourseBundleListCreateView,
    InstructorCourseDetailView,
    InstructorCourseListCreateView,
    InstructorCoursePublishToggleView,
    InstructorCourseSubmitView,
    InstructorDashboardView,
    InstructorLectureCreateView,
    InstructorLectureDeleteView,
    InstructorMarketInsightsView,
    InstructorMessageReplyView,
    InstructorMessageThreadListView,
    InstructorNotificationListView,
    InstructorNotificationMarkReadView,
    InstructorPerformanceAnalyticsView,
    InstructorQuestionListReplyView,
    InstructorSectionDeleteView,
    InstructorSectionListCreateView,
    InstructorStudentsAndReviewsView,
    InstructorLectureResourceListCreateView,
    InstructorLectureResourceDeleteView,
)

app_name = "instructor_lms"

urlpatterns = [
    path("dashboard/", InstructorDashboardView.as_view(), name="dashboard"),
    path("profile/", InstructorSelfProfileView.as_view(), name="profile"),
    path("courses/", InstructorCourseListCreateView.as_view(), name="courses-list-create"),
    path(
        "courses/<uuid:course_id>/",
        InstructorCourseDetailView.as_view(),
        name="courses-detail",
    ),
    path(
        "courses/<uuid:course_id>/submit/",
        InstructorCourseSubmitView.as_view(),
        name="courses-submit",
    ),
    path(
        "courses/<uuid:course_id>/publish/",
        InstructorCoursePublishToggleView.as_view(),
        name="courses-publish",
    ),
    path(
        "courses/<uuid:course_id>/sections/",
        InstructorSectionListCreateView.as_view(),
        name="sections-create",
    ),
    path(
        "sections/<uuid:section_id>/",
        InstructorSectionDeleteView.as_view(),
        name="sections-delete",
    ),
    path(
        "sections/<uuid:section_id>/lectures/",
        InstructorLectureCreateView.as_view(),
        name="lectures-create",
    ),
    path(
        "lectures/<uuid:lecture_id>/",
        InstructorLectureDeleteView.as_view(),
        name="lectures-delete",
    ),
    path("assessments/", InstructorAssessmentListCreateView.as_view(), name="assessments"),
    path("assignments/", InstructorAssignmentListCreateView.as_view(), name="assignments"),
    path("questions/", InstructorQuestionListReplyView.as_view(), name="questions"),
    path(
        "questions/<uuid:question_id>/reply/",
        InstructorQuestionListReplyView.as_view(),
        name="question-reply",
    ),
    path(
        "announcements/",
        InstructorAnnouncementListCreateView.as_view(),
        name="announcements",
    ),
    path("students-reviews/", InstructorStudentsAndReviewsView.as_view(), name="students-reviews"),
    path("bundles/", InstructorCourseBundleListCreateView.as_view(), name="bundles-list-create"),
    path(
        "bundles/<uuid:bundle_id>/",
        InstructorCourseBundleDetailView.as_view(),
        name="bundles-detail",
    ),
    path(
        "performance-analytics/",
        InstructorPerformanceAnalyticsView.as_view(),
        name="performance-analytics",
    ),
    path(
        "market-insights/",
        InstructorMarketInsightsView.as_view(),
        name="market-insights",
    ),
    path(
        "messages/",
        InstructorMessageThreadListView.as_view(),
        name="messages-list",
    ),
    path(
        "messages/<uuid:thread_id>/reply/",
        InstructorMessageReplyView.as_view(),
        name="messages-reply",
    ),
    path(
        "notifications/",
        InstructorNotificationListView.as_view(),
        name="notifications-list",
    ),
    path(
        "notifications/mark-read/",
        InstructorNotificationMarkReadView.as_view(),
        name="notifications-mark-read",
    ),
    path(
        "lectures/<uuid:lecture_id>/resources/",
        InstructorLectureResourceListCreateView.as_view(),
        name="lecture-resources",
    ),
    path(
        "lectures/<uuid:lecture_id>/resources/<uuid:resource_id>/",
        InstructorLectureResourceDeleteView.as_view(),
        name="lecture-resource-delete",
    ),
]
