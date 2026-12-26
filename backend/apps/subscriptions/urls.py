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
        "courses/<uuid:course_id>/content/",
        LearnerSubscriptionCourseContentView.as_view(),
        name="learner-course-content",
    ),
    path(
    "my-learning/",
    LearnerMyLearningView.as_view(),
    name="my-learning",
),
]
