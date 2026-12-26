
from decimal import Decimal, InvalidOperation
from pathlib import Path
from uuid import UUID

from django.db import transaction
from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone

from rest_framework import generics, status
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsLearner, IsSuperAdmin
from apps.courses.models import Course as LegacyCourse
from apps.enrollments.models import Enrollment
from apps.lms.models import Course as LMSCourse, CourseEnrollment
from apps.payments.models import Payment
from apps.payments.serializers import PaymentSerializer

ALLOWED_PROOF_EXT_TO_MIME = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}
ALLOWED_PROOF_EXTENSIONS = tuple(ALLOWED_PROOF_EXT_TO_MIME.keys())
MAX_PROOF_SIZE_BYTES = 5 * 1024 * 1024
VALID_COURSE_TYPES = {"legacy", "lms"}


def detect_proof_content_type(file_obj) -> str | None:
    """Detect real image/PDF MIME type from binary file signature bytes."""
    pos = None
    try:
        pos = file_obj.tell()
    except (AttributeError, OSError, ValueError):
        pos = None
    try:
        file_obj.seek(0)
        header = file_obj.read(16) or b""
    except (AttributeError, OSError, ValueError):
        return None
    finally:
        try:
            file_obj.seek(pos if pos is not None else 0)
        except (AttributeError, OSError, ValueError):
            pass

    if header.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if header.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if len(header) >= 12 and header[:4] == b"RIFF" and header[8:12] == b"WEBP":
        return "image/webp"
    if header.startswith(b"%PDF-"):
        return "application/pdf"
    return None


def _parse_uuid(raw_id, field_name: str = "course_id") -> UUID:
    try:
        return UUID(str(raw_id).strip())
    except (ValueError, TypeError, AttributeError):
        raise ValidationError({field_name: "Enter a valid course UUID."})


def _resolve_published_course(course_uuid: UUID, course_type: str):
    """Resolve a published course from either the legacy or LMS catalog.

    When course_type is explicitly supplied, query only that catalog.
    When omitted (backward compatibility for older callers), check legacy first,
    then LMS.
    """
    if course_type == "legacy":
        course = get_object_or_404(
            LegacyCourse,
            id=course_uuid,
            status=LegacyCourse.Status.PUBLISHED,
        )
        return course, "legacy"

    if course_type == "lms":
        course = get_object_or_404(
            LMSCourse,
            id=course_uuid,
            status=LMSCourse.Status.PUBLISHED,
        )
        return course, "lms"

    legacy_course = LegacyCourse.objects.filter(
        id=course_uuid,
        status=LegacyCourse.Status.PUBLISHED,
    ).first()
    if legacy_course is not None:
        return legacy_course, "legacy"

    lms_course = get_object_or_404(
        LMSCourse,
        id=course_uuid,
        status=LMSCourse.Status.PUBLISHED,
    )
    return lms_course, "lms"


class SubmitManualPaymentView(APIView):
    permission_classes = [IsLearner]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        course_id = request.data.get("course_id")
        course_type = str(request.data.get("course_type", "")).strip().lower()
        utr_number = str(request.data.get("utr_number", "")).strip()
        payment_method = str(request.data.get("payment_method", "")).strip()
        proof_image = request.FILES.get("proof_image")

        if not course_id:
            raise ValidationError({"course_id": "Course ID is required."})

        course_uuid = _parse_uuid(course_id, "course_id")

        if course_type and course_type not in VALID_COURSE_TYPES:
            raise ValidationError({
                "course_type": "Course type must be 'legacy' or 'lms'."
            })

        if not utr_number:
            raise ValidationError({"utr_number": "UTR number is required."})

        if len(utr_number) > 100:
            raise ValidationError({
                "utr_number": "UTR number cannot exceed 100 characters."
            })

        if payment_method not in Payment.Method.values:
            raise ValidationError({
                "payment_method": "Choose UPI or Bank Transfer."
            })

        if not proof_image:
            raise ValidationError({
                "proof_image": "Payment screenshot is required."
            })

        proof_size = getattr(proof_image, "size", 0) or 0
        if proof_size <= 0:
            raise ValidationError({
                "proof_image": "Payment screenshot cannot be empty."
            })

        if proof_size > MAX_PROOF_SIZE_BYTES:
            raise ValidationError({
                "proof_image": "Maximum screenshot size is 5 MB."
            })

        ext = Path(str(getattr(proof_image, "name", ""))).suffix.lower()
        expected_mime = ALLOWED_PROOF_EXT_TO_MIME.get(ext)
        if not expected_mime:
            raise ValidationError({
                "proof_image": "Upload a JPG, JPEG, PNG, or WEBP image."
            })

        # Verify actual file signature bytes rather than trusting browser MIME headers.
        detected_mime = detect_proof_content_type(proof_image)
        if detected_mime != expected_mime:
            raise ValidationError({
                "proof_image": (
                    "File content does not match a valid JPG, PNG, or WEBP image."
                )
            })
        try:
            proof_image.seek(0)
        except (AttributeError, OSError, ValueError):
            pass

        course, resolved_type = _resolve_published_course(
            course_uuid,
            course_type,
        )

        if course.price <= 0:
            raise ValidationError(
                "This is a free course. Use direct enrollment."
            )

        submitted_amount = request.data.get("amount")
        if submitted_amount not in (None, ""):
            try:
                if Decimal(str(submitted_amount).strip()) != course.price:
                    raise ValidationError({
                        "amount": "Submitted amount does not match the course price."
                    })
            except (InvalidOperation, ValueError):
                raise ValidationError({"amount": "Invalid payment amount."})

        submitted_currency = request.data.get("currency")
        if submitted_currency not in (None, ""):
            if str(submitted_currency).strip().upper() != course.currency.upper():
                raise ValidationError({
                    "currency": "Submitted currency does not match the course currency."
                })

        if resolved_type == "lms":
            already_enrolled = (
                CourseEnrollment.objects.filter(
                    course=course,
                    status__in=[
                        CourseEnrollment.Status.ACTIVE,
                        CourseEnrollment.Status.COMPLETED,
                    ],
                )
                .filter(
                    Q(learner=request.user)
                    | Q(learner_email__iexact=request.user.email)
                )
                .exists()
                or Enrollment.objects.filter(
                    learner=request.user,
                    course_id=course.id,
                    status__in=[
                        Enrollment.Status.ACTIVE,
                        Enrollment.Status.COMPLETED,
                    ],
                ).exists()
            )
        else:
            already_enrolled = Enrollment.objects.filter(
                learner=request.user,
                course=course,
                status__in=[
                    Enrollment.Status.ACTIVE,
                    Enrollment.Status.COMPLETED,
                ],
            ).exists()

        if already_enrolled:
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

            pending_filter = (
                {"lms_course": course}
                if resolved_type == "lms"
                else {"course": course}
            )
            if Payment.objects.filter(
                learner=request.user,
                status=Payment.Status.PENDING,
                **pending_filter,
            ).exists():
                raise ValidationError(
                    "You already have a payment awaiting verification."
                )

            payment_kwargs = {
                "learner": request.user,
                "amount": course.price,
                "currency": course.currency,
                "payment_method": payment_method,
                "utr_number": utr_number,
                "proof_image": proof_image,
                "status": Payment.Status.PENDING,
            }
            if resolved_type == "lms":
                payment_kwargs["course"] = None
                payment_kwargs["lms_course"] = course
            else:
                payment_kwargs["course"] = course
                payment_kwargs["lms_course"] = None

            payment = Payment.objects.create(**payment_kwargs)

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
        ).select_related(
            "course",
            "lms_course",
            "enrollment",
            "lms_enrollment",
            "reviewed_by",
        )


class PendingPaymentsView(generics.ListAPIView):
    permission_classes = [IsSuperAdmin]
    serializer_class = PaymentSerializer

    def get_queryset(self):
        return Payment.objects.filter(
            status=Payment.Status.PENDING
        ).select_related(
            "learner",
            "course",
            "lms_course",
        )


class ApprovePaymentView(APIView):
    permission_classes = [IsSuperAdmin]

    def post(self, request, payment_id):
        with transaction.atomic():
            payment = get_object_or_404(
                Payment.objects.select_for_update(of=("self",)).select_related(
                    "learner",
                    "course",
                    "lms_course",
                ),
                id=payment_id,
            )

            if payment.status != Payment.Status.PENDING:
                raise ValidationError(
                    "Only pending payments can be approved."
                )

            # Lock learner row to prevent duplicate concurrent approvals.
            payment.learner.__class__.objects.select_for_update().get(
                pk=payment.learner_id
            )

            now = timezone.now()

            if payment.lms_course_id is not None:
                lms_enrollment = (
                    CourseEnrollment.objects.select_for_update()
                    .filter(course=payment.lms_course)
                    .filter(
                        Q(learner=payment.learner)
                        | Q(learner_email__iexact=payment.learner.email)
                    )
                    .first()
                )

                if lms_enrollment is None:
                    lms_enrollment = CourseEnrollment.objects.create(
                        course=payment.lms_course,
                        learner=payment.learner,
                        learner_name=(
                            payment.learner.full_name or payment.learner.email
                        ),
                        learner_email=payment.learner.email,
                        amount_paid=payment.amount,
                        status=CourseEnrollment.Status.ACTIVE,
                    )
                else:
                    update_fields = []
                    if lms_enrollment.learner_id is None:
                        lms_enrollment.learner = payment.learner
                        update_fields.append("learner")
                    if not lms_enrollment.learner_name:
                        lms_enrollment.learner_name = (
                            payment.learner.full_name or payment.learner.email
                        )
                        update_fields.append("learner_name")
                    if lms_enrollment.status == CourseEnrollment.Status.CANCELLED:
                        lms_enrollment.status = CourseEnrollment.Status.ACTIVE
                        lms_enrollment.amount_paid = payment.amount
                        update_fields.extend(["status", "amount_paid"])
                    if update_fields:
                        update_fields.append("updated_at")
                        lms_enrollment.save(update_fields=update_fields)

                payment.lms_enrollment = lms_enrollment
            else:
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

                payment.enrollment = enrollment

            payment.status = Payment.Status.APPROVED
            payment.reviewed_by = request.user
            payment.reviewed_at = now
            payment.verified_at = now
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
                Payment.objects.select_for_update(of=("self",)).select_related(
                    "learner",
                    "course",
                    "lms_course",
                ),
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
