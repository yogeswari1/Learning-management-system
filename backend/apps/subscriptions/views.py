
from django.db import transaction
from django.shortcuts import get_object_or_404

from rest_framework import status
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.generics import ListAPIView
from rest_framework.exceptions import ValidationError

from apps.accounts.permissions import IsLearner, IsSuperAdmin
from apps.enrollments.models import Enrollment as LegacyEnrollment
from apps.lms.models import Course, CourseEnrollment
from apps.lms.serializers import CourseLectureSerializer

from .models import (
    Subscription,
    SubscriptionPlan,
    SubscriptionPayment,
    SubscriptionPaymentSettings,
)
from .serializers import (
    SubscriptionPlanSerializer,
    SubscriptionSerializer,
    SubmitSubscriptionPaymentSerializer,
    SubscriptionPaymentSerializer,
    SubscriptionPaymentSettingsSerializer,
    RejectSubscriptionPaymentSerializer,
)
from .services import (
    approve_subscription_payment,
    cancel_subscription,
    expire_subscription_if_needed,
    get_current_subscription,
    get_valid_organization_assignments,
    reject_subscription_payment,
)


class SubscriptionPlanListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        plans = SubscriptionPlan.objects.filter(
            is_active=True
        ).order_by("display_order", "price")

        return Response({
            "plans": SubscriptionPlanSerializer(plans, many=True).data,
        })


class CurrentSubscriptionView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request):
        subscription = get_current_subscription(request.user)

        return Response({
            "subscription": (
                SubscriptionSerializer(subscription).data
                if subscription else None
            ),
            "has_active_subscription": subscription is not None,
        })


class SubscriptionPaymentInstructionsView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request):
        settings_obj = (
            SubscriptionPaymentSettings.objects
            .filter(is_active=True)
            .order_by("-created_at")
            .first()
        )

        if settings_obj is None:
            return Response(
                {
                    "detail": (
                        "Subscription payment instructions "
                        "have not been configured by the administrator."
                    )
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        return Response(
            SubscriptionPaymentSettingsSerializer(settings_obj).data
        )


class SubmitSubscriptionPaymentView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]
    parser_classes = [MultiPartParser, FormParser]

    def post(self, request):
        serializer = SubmitSubscriptionPaymentSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        plan = get_object_or_404(
            SubscriptionPlan,
            id=serializer.validated_data["plan_id"],
            is_active=True,
        )

        if get_current_subscription(request.user):
            raise ValidationError(
                "You already have an active subscription."
            )

        with transaction.atomic():
            request.user.__class__.objects.select_for_update().get(
                pk=request.user.pk
            )

            if SubscriptionPayment.objects.filter(
                learner=request.user,
                status=SubscriptionPayment.Status.PENDING,
            ).exists():
                raise ValidationError(
                    "You already have a subscription payment "
                    "awaiting admin verification."
                )

            payment = SubscriptionPayment.objects.create(
                learner=request.user,
                plan=plan,
                amount=plan.price,
                currency=plan.currency,
                payment_method=serializer.validated_data["payment_method"],
                utr_number=serializer.validated_data["utr_number"],
                proof_image=serializer.validated_data["proof_image"],
                status=SubscriptionPayment.Status.PENDING,
            )

        return Response(
            {
                "detail": "Payment submitted for admin verification.",
                "payment": SubscriptionPaymentSerializer(
                    payment,
                    context={"request": request},
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


class MySubscriptionPaymentsView(ListAPIView):
    permission_classes = [IsAuthenticated, IsLearner]
    serializer_class = SubscriptionPaymentSerializer

    def get_queryset(self):
        return (
            SubscriptionPayment.objects
            .filter(learner=self.request.user)
            .select_related("plan", "subscription")
            .order_by("-created_at")
        )


class PendingSubscriptionPaymentsView(ListAPIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]
    serializer_class = SubscriptionPaymentSerializer

    def get_queryset(self):
        return (
            SubscriptionPayment.objects
            .filter(status=SubscriptionPayment.Status.PENDING)
            .select_related("learner", "plan")
            .order_by("created_at")
        )


class ApproveSubscriptionPaymentView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def post(self, request, payment_id):
        payment = approve_subscription_payment(
            payment_id=payment_id,
            reviewer=request.user,
        )

        return Response({
            "detail": "Payment approved. Subscription activated.",
            "payment": SubscriptionPaymentSerializer(
                payment,
                context={"request": request},
            ).data,
            "subscription": SubscriptionSerializer(
                payment.subscription
            ).data,
        })


class RejectSubscriptionPaymentView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def post(self, request, payment_id):
        serializer = RejectSubscriptionPaymentSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        payment = reject_subscription_payment(
            payment_id=payment_id,
            reviewer=request.user,
            reason=serializer.validated_data["reason"],
        )

        return Response({
            "detail": "Subscription payment rejected.",
            "payment": SubscriptionPaymentSerializer(
                payment,
                context={"request": request},
            ).data,
        })


class CancelSubscriptionView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def post(self, request):
        subscription = cancel_subscription(request.user)

        return Response({
            "message": (
                "Cancellation scheduled. Your access continues "
                "until the current paid period ends. "
                "You must submit a new payment for renewal."
            ),
            "subscription": SubscriptionSerializer(subscription).data,
        })


class SubscriptionHistoryView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request):
        subscriptions = (
            Subscription.objects
            .filter(learner=request.user)
            .select_related("plan")
            .order_by("-created_at")
        )

        for subscription in subscriptions:
            expire_subscription_if_needed(subscription)

        return Response({
            "history": SubscriptionSerializer(
                subscriptions,
                many=True,
            ).data,
        })


class LearnerSubscriptionCourseContentView(APIView):
    """
    Full access:
    - Active subscription and subscription-eligible course.
    - Existing active or completed LMS enrollment.

    Without full access, only free-preview lectures are returned.
    """

    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request, course_id):
        course = get_object_or_404(
            Course.objects.prefetch_related("sections__lectures"),
            id=course_id,
            status=Course.Status.PUBLISHED,
        )

        has_individual_access = CourseEnrollment.objects.filter(
            course=course,
            learner=request.user,
            status__in=[
                CourseEnrollment.Status.ACTIVE,
                CourseEnrollment.Status.COMPLETED,
            ],
        ).exists()

        if not has_individual_access:
            has_individual_access = CourseEnrollment.objects.filter(
                course=course,
                learner_email__iexact=request.user.email,
                status__in=[
                    CourseEnrollment.Status.ACTIVE,
                    CourseEnrollment.Status.COMPLETED,
                ],
            ).exists()

        # Preserve access from the original individual course purchase system.
        # Imported LMS courses retain the same UUID as their legacy course.
        if not has_individual_access:
            has_individual_access = LegacyEnrollment.objects.filter(
                course_id=course.id,
                learner=request.user,
                status__in=[
                    LegacyEnrollment.Status.ACTIVE,
                    LegacyEnrollment.Status.COMPLETED,
                ],
            ).exists()

        subscription = get_current_subscription(request.user)

        has_subscription_access = bool(
            subscription and course.is_subscription_eligible
        )

        # Organization-assigned access (additive, uses teammate's canonical models)
        has_org_assignment_access = False
        if not has_individual_access and not has_subscription_access:
            has_org_assignment_access = bool(
                get_valid_organization_assignments(request.user, course=course)
            )

        has_full_access = (
            has_individual_access or has_subscription_access or has_org_assignment_access
        )

        if has_individual_access:
            access_source = "individual_enrollment"
        elif has_subscription_access:
            access_source = "subscription"
        elif has_org_assignment_access:
            access_source = "organization_assignment"
        else:
            access_source = "preview_only"

        sections_data = []

        for section in course.sections.all().order_by("order_index"):
            lectures = section.lectures.all().order_by("order_index")

            if not has_full_access:
                lectures = lectures.filter(is_free_preview=True)

            sections_data.append({
                "id": str(section.id),
                "title": section.title,
                "order_index": section.order_index,
                "lectures": CourseLectureSerializer(
                    lectures,
                    many=True,
                ).data,
            })

        return Response({
            "course": {
                "id": str(course.id),
                "title": course.title,
                "subtitle": course.subtitle,
                "description": course.description,
                "thumbnail_url": course.thumbnail_url,
                "price": course.price,
                "currency": course.currency,
                "is_subscription_eligible": (
                    course.is_subscription_eligible
                ),
            },
            "has_full_access": has_full_access,
            "access_source": access_source,
            "sections": sections_data,
        })

class AdminSubscriptionPaymentSettingsView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get_settings(self):
        return (
            SubscriptionPaymentSettings.objects
            .order_by("-created_at")
            .first()
        )

    def get(self, request):
        from .serializers import AdminSubscriptionPaymentSettingsSerializer

        settings_obj = self.get_settings()

        if settings_obj is None:
            return Response({
                "upi_id": "",
                "account_holder_name": "",
                "bank_name": "",
                "account_number": "",
                "ifsc_code": "",
                "branch_name": "",
                "instructions": "",
                "is_active": True,
            })

        return Response(
            AdminSubscriptionPaymentSettingsSerializer(settings_obj).data
        )

    def put(self, request):
        from .serializers import AdminSubscriptionPaymentSettingsSerializer

        settings_obj = self.get_settings()

        serializer = AdminSubscriptionPaymentSettingsSerializer(
            settings_obj,
            data=request.data,
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response({
            "detail": "Payment settings saved successfully.",
            "settings": serializer.data,
        })
