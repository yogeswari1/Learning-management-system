
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone

from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsLearner, IsSuperAdmin
from apps.courses.models import Course
from apps.enrollments.models import Enrollment
from apps.payments.models import Payment
from apps.payments.serializers import PaymentSerializer


class SubmitManualPaymentView(APIView):
    permission_classes = [IsLearner]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        course_id = request.data.get("course_id")
        utr_number = str(request.data.get("utr_number", "")).strip()
        payment_method = request.data.get("payment_method")
        proof_image = request.FILES.get("proof_image")

        if not course_id:
            raise ValidationError({"course_id": "Course ID is required."})

        if not utr_number:
            raise ValidationError({"utr_number": "UTR number is required."})

        if payment_method not in Payment.Method.values:
            raise ValidationError({
                "payment_method": "Choose UPI or Bank Transfer."
            })

        if not proof_image:
            raise ValidationError({
                "proof_image": "Payment screenshot is required."
            })

        if proof_image.size > 5 * 1024 * 1024:
            raise ValidationError({
                "proof_image": "Maximum screenshot size is 5 MB."
            })

        course = get_object_or_404(
            Course,
            id=course_id,
            status=Course.Status.PUBLISHED,
        )

        if course.price <= 0:
            raise ValidationError(
                "This is a free course. Use direct enrollment."
            )

        if Enrollment.objects.filter(
            learner=request.user,
            course=course,
            status__in=[
                Enrollment.Status.ACTIVE,
                Enrollment.Status.COMPLETED,
            ],
        ).exists():
            raise ValidationError(
                "You are already enrolled in this course."
            )

        with transaction.atomic():
            if Payment.objects.filter(
                utr_number__iexact=utr_number
            ).exclude(utr_number="").exists():
                raise ValidationError(
                    {"utr_number": "This transaction reference was already submitted."}
                )

            if Payment.objects.filter(
                learner=request.user,
                course=course,
                status=Payment.Status.PENDING,
            ).exists():
                raise ValidationError(
                    "You already have a payment awaiting verification."
                )

            payment = Payment.objects.create(
                learner=request.user,
                course=course,
                amount=course.price,
                currency=course.currency,
                payment_method=payment_method,
                utr_number=utr_number,
                proof_image=proof_image,
                status=Payment.Status.PENDING,
            )

        return Response(
            {
                "detail": "Payment submitted for verification.",
                "payment": PaymentSerializer(
                    payment,
                    context={"request": request},
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


class MyPaymentsView(generics.ListAPIView):
    permission_classes = [IsLearner]
    serializer_class = PaymentSerializer

    def get_queryset(self):
        return Payment.objects.filter(
            learner=self.request.user
        ).select_related("course", "enrollment", "reviewed_by")


class PendingPaymentsView(generics.ListAPIView):
    permission_classes = [IsSuperAdmin]
    serializer_class = PaymentSerializer

    def get_queryset(self):
        return Payment.objects.filter(
            status=Payment.Status.PENDING
        ).select_related("learner", "course")


class ApprovePaymentView(APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request, payment_id):
        with transaction.atomic():
            payment = get_object_or_404(
                Payment.objects.select_for_update(),
                id=payment_id,
            )

            if payment.status != Payment.Status.PENDING:
                raise ValidationError(
                    "Only pending payments can be approved."
                )

            enrollment = Enrollment.objects.filter(
                learner=payment.learner,
                course=payment.course,
                status__in=[
                    Enrollment.Status.ACTIVE,
                    Enrollment.Status.COMPLETED,
                ],
            ).first()

            if enrollment is None:
                cancelled_enrollment = Enrollment.objects.filter(
                    learner=payment.learner,
                    course=payment.course,
                    status=Enrollment.Status.CANCELLED,
                ).first()

                if cancelled_enrollment:
                    enrollment = cancelled_enrollment
                    enrollment.status = Enrollment.Status.ACTIVE
                    enrollment.cancelled_at = None
                    enrollment.cancellation_reason = ""
                    enrollment.save()
                else:
                    enrollment = Enrollment.objects.create(
                        learner=payment.learner,
                        course=payment.course,
                        status=Enrollment.Status.ACTIVE,
                    )

            payment.status = Payment.Status.APPROVED
            payment.enrollment = enrollment
            payment.reviewed_by = request.user
            payment.reviewed_at = timezone.now()
            payment.verified_at = timezone.now()
            payment.save()

        return Response({
            "detail": "Payment approved. Course enrollment activated.",
            "payment": PaymentSerializer(
                payment,
                context={"request": request},
            ).data,
        })


class RejectPaymentView(APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request, payment_id):
        reason = str(request.data.get("reason", "")).strip()

        if not reason:
            raise ValidationError({
                "reason": "Please provide a rejection reason."
            })

        with transaction.atomic():
            payment = get_object_or_404(
                Payment.objects.select_for_update(),
                id=payment_id,
            )

            if payment.status != Payment.Status.PENDING:
                raise ValidationError(
                    "Only pending payments can be rejected."
                )

            payment.status = Payment.Status.REJECTED
            payment.rejection_reason = reason
            payment.reviewed_by = request.user
            payment.reviewed_at = timezone.now()
            payment.save()

        return Response({
            "detail": "Payment rejected.",
            "payment": PaymentSerializer(
                payment,
                context={"request": request},
            ).data,
        })
