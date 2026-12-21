
from django.urls import path

from apps.payments.views import (
    SubmitManualPaymentView,
    MyPaymentsView,
    PendingPaymentsView,
    ApprovePaymentView,
    RejectPaymentView,
)

urlpatterns = [
    path("submit/", SubmitManualPaymentView.as_view(), name="submit-payment"),
    path("my/", MyPaymentsView.as_view(), name="my-payments"),

    path(
        "admin/pending/",
        PendingPaymentsView.as_view(),
        name="pending-payments",
    ),
    path(
        "admin/<uuid:payment_id>/approve/",
        ApprovePaymentView.as_view(),
        name="approve-payment",
    ),
    path(
        "admin/<uuid:payment_id>/reject/",
        RejectPaymentView.as_view(),
        name="reject-payment",
    ),
]
