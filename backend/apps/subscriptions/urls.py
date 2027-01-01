from .views import AdminSubscriptionPaymentSettingsView

from django.urls import path

from .learner_views import LearnerMyLearningView
from .views import (
    SubscriptionPlanListView,
    CurrentSubscriptionView,
    SubscriptionPaymentInstructionsView,
    SubmitSubscriptionPaymentView,
    MySubscriptionPaymentsView,
    PendingSubscriptionPaymentsView,
    ApproveSubscriptionPaymentView,
    RejectSubscriptionPaymentView,
    CancelSubscriptionView,
    SubscriptionHistoryView,
    LearnerSubscriptionCourseContentView,
    LearnerLectureProgressView,
    LearnerPlaybackProgressView,
    LearnerLectureResourcesView,
    LearnerLectureCaptionsView,
    LearnerLectureActivityView,
    LearnerLectureNoteView,
    LearnerCourseQuestionView,
    LearnerCourseAnnouncementView,
    CourseReviewView,
    LearnerCourseCertificateView,
    LearnerMyCertificatesView,
    LearnerAssessmentListView,
    LearnerAssessmentSubmitView,
    PublicCertificateVerificationView,
)

from .course_list_views import (
    CourseListCollectionView,
    CourseListDetailView,
    CourseListItemView,
)

app_name = "subscriptions"

urlpatterns = [
    path("admin/payment-settings/", AdminSubscriptionPaymentSettingsView.as_view(), name="admin-payment-settings"),
    path(
        "plans/",
        SubscriptionPlanListView.as_view(),
        name="plans",
    ),
    path(
        "current/",
        CurrentSubscriptionView.as_view(),
        name="current",
    ),
    path(
        "payment-instructions/",
        SubscriptionPaymentInstructionsView.as_view(),
        name="payment-instructions",
    ),
    path(
        "payments/submit/",
        SubmitSubscriptionPaymentView.as_view(),
        name="submit-payment",
    ),
    path(
        "payments/my/",
        MySubscriptionPaymentsView.as_view(),
        name="my-payments",
    ),
    path(
        "admin/payments/pending/",
        PendingSubscriptionPaymentsView.as_view(),
        name="pending-payments",
    ),
    path(
        "admin/payments/<uuid:payment_id>/approve/",
        ApproveSubscriptionPaymentView.as_view(),
        name="approve-payment",
    ),
    path(
        "admin/payments/<uuid:payment_id>/reject/",
        RejectSubscriptionPaymentView.as_view(),
        name="reject-payment",
    ),
    path(
        "cancel/",
        CancelSubscriptionView.as_view(),
        name="cancel",
    ),
    path(
        "history/",
        SubscriptionHistoryView.as_view(),
        name="history",
    ),
    path(
        "my-learning/",
        LearnerMyLearningView.as_view(),
        name="my-learning",
    ),
    path(
        "courses/<uuid:course_id>/lectures/<uuid:lecture_id>/progress/",
        LearnerLectureProgressView.as_view(),
        name="learner-lecture-progress",
    ),
    path(
        "courses/<uuid:course_id>/lectures/<uuid:lecture_id>/activity/",
        LearnerLectureActivityView.as_view(),
        name="learner-lecture-activity",
    ),
    path("courses/<uuid:course_id>/playback/", LearnerPlaybackProgressView.as_view(), name="learner-playback"),
    path(
        "courses/<uuid:course_id>/lectures/<uuid:lecture_id>/resources/",
        LearnerLectureResourcesView.as_view(),
        name="learner-lecture-resources",
    ),
    path("courses/<uuid:course_id>/reviews/", CourseReviewView.as_view(), name="course-reviews"),
    path("courses/<uuid:course_id>/reviews/<uuid:review_id>/", CourseReviewView.as_view(), name="course-review-detail"),
    path("courses/<uuid:course_id>/announcements/", LearnerCourseAnnouncementView.as_view(), name="learner-course-announcements"),
    path("courses/<uuid:course_id>/questions/", LearnerCourseQuestionView.as_view(), name="learner-course-questions"),
    path("courses/<uuid:course_id>/questions/<uuid:question_id>/", LearnerCourseQuestionView.as_view(), name="learner-course-question-detail"),
    path(
        "courses/<uuid:course_id>/notes/",
        LearnerLectureNoteView.as_view(),
        name="learner-course-notes",
    ),
    path(
        "courses/<uuid:course_id>/notes/<uuid:note_id>/",
        LearnerLectureNoteView.as_view(),
        name="learner-course-note-detail",
    ),
    path(
        "courses/<uuid:course_id>/content/",
        LearnerSubscriptionCourseContentView.as_view(),
        name="learner-course-content",
    ),
    path(
        "courses/<uuid:course_id>/lectures/<uuid:lecture_id>/captions/",
        LearnerLectureCaptionsView.as_view(),
        name="learner-lecture-captions",
    ),
    path(
        "courses/<uuid:course_id>/certificate/",
        LearnerCourseCertificateView.as_view(),
        name="learner-course-certificate",
    ),

        path(
        "my-certificates/",
        LearnerMyCertificatesView.as_view(),
        name="learner-my-certificates",
    ),

    path(
        "course-lists/",
        CourseListCollectionView.as_view(),
        name="course-lists",
    ),
    path(
        "course-lists/<uuid:list_id>/",
        CourseListDetailView.as_view(),
        name="course-list-detail",
    ),
    path(
        "course-lists/<uuid:list_id>/courses/",
        CourseListItemView.as_view(),
        name="course-list-add-course",
    ),
    path(
        "course-lists/<uuid:list_id>/courses/<uuid:course_id>/",
        CourseListItemView.as_view(),
        name="course-list-remove-course",
    ),
    path(
        "assessments/",
        LearnerAssessmentListView.as_view(),
        name="learner-assessments",
    ),
    path(
        "assessments/<uuid:assessment_id>/submit/",
        LearnerAssessmentSubmitView.as_view(),
        name="learner-assessment-submit",
    ),
    path(
        "verify-certificate/<str:certificate_code>/",
        PublicCertificateVerificationView.as_view(),
        name="public-certificate-verification",
    ),
]