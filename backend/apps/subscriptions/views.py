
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
from apps.lms.models import (
    Course,
    CourseEnrollment,
    CourseLecture,
    LearningActivityEvent,
    LectureProgress,
)
from apps.lms.serializers import CourseLectureSerializer
from apps.lms.services import (
    ALLOWED_VIDEO_MILESTONES,
    record_learning_activity,
)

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




def get_or_create_progress_enrollment(user, course):
    """
    Return an enrollment for tracking lesson progress.
    Current course access must be verified before calling.
    """
    email = user.email.strip().lower()

    with transaction.atomic():
        user.__class__.objects.select_for_update().get(pk=user.pk)

        has_access, access_source, enrollment = get_learner_course_access(
            user, course
        )

        if not has_access:
            return None

        source_map = {
            "individual_enrollment": CourseEnrollment.AccessSource.INDIVIDUAL,
            "team_plan": CourseEnrollment.AccessSource.TEAM,
            "subscription": CourseEnrollment.AccessSource.SUBSCRIPTION,
            "organization_assignment": CourseEnrollment.AccessSource.ORGANIZATION,
        }

        if enrollment:
            if enrollment.learner_id is None:
                enrollment.learner = user
                enrollment.save(update_fields=["learner", "updated_at"])

            if enrollment.status == CourseEnrollment.Status.CANCELLED:
                enrollment.status = CourseEnrollment.Status.ACTIVE
                enrollment.access_source = source_map[access_source]
                enrollment.save(
                    update_fields=["status", "access_source", "updated_at"]
                )

            return enrollment

        return CourseEnrollment.objects.create(
            course=course,
            learner=user,
            learner_name=user.full_name or email,
            learner_email=email,
            amount_paid=0,
            access_source=source_map[access_source],
            status=CourseEnrollment.Status.ACTIVE,
        )


def get_learner_course_access(user, course):
    """Resolve current course access without trusting stale enrollments."""
    from apps.organizations.services import has_active_team_course_access

    enrollment = CourseEnrollment.objects.filter(
        course=course,
        learner=user,
    ).first()

    if enrollment is None:
        enrollment = CourseEnrollment.objects.filter(
            course=course,
            learner__isnull=True,
            learner_email__iexact=user.email,
        ).first()

    active_statuses = [
        CourseEnrollment.Status.ACTIVE,
        CourseEnrollment.Status.COMPLETED,
    ]

    individual = bool(
        enrollment
        and enrollment.access_source
        == CourseEnrollment.AccessSource.INDIVIDUAL
        and enrollment.status in active_statuses
    )

    if not individual:
        individual = LegacyEnrollment.objects.filter(
            course_id=course.id,
            learner=user,
            status__in=[
                LegacyEnrollment.Status.ACTIVE,
                LegacyEnrollment.Status.COMPLETED,
            ],
        ).exists()

    if individual:
        return True, "individual_enrollment", enrollment

    if has_active_team_course_access(user, course.id):
        return True, "team_plan", enrollment

    subscription = get_current_subscription(user)

    if subscription and course.is_subscription_eligible:
        return True, "subscription", enrollment

    if get_valid_organization_assignments(user, course=course):
        return True, "organization_assignment", enrollment

    return False, "preview_only", None



class LearnerLectureProgressView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def update_progress(self, request, course_id, lecture_id, completed):
        course = get_object_or_404(
            Course,
            id=course_id,
            status=Course.Status.PUBLISHED,
        )

        lecture = get_object_or_404(
            CourseLecture,
            id=lecture_id,
            section__course=course,
        )

        with transaction.atomic():
            enrollment = get_or_create_progress_enrollment(
                request.user, course
            )

            if enrollment is None:
                return Response(
                    {"detail": "You do not have access to this course."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            if completed:
                _, created = LectureProgress.objects.get_or_create(
                    enrollment=enrollment,
                    lecture=lecture,
                )
            else:
                created = False
                LectureProgress.objects.filter(
                    enrollment=enrollment,
                    lecture=lecture,
                ).delete()

            total = CourseLecture.objects.filter(
                section__course=course
            ).count()

            completed_lecture_ids = list(
                LectureProgress.objects.filter(
                    enrollment=enrollment,
                    lecture__section__course=course,
                ).values_list("lecture_id", flat=True)
            )
            completed_count = len(completed_lecture_ids)

            progress = (
                round((completed_count / total) * 100)
                if total else 0
            )

            enrollment.progress_pct = progress
            enrollment.save(
                update_fields=["progress_pct", "updated_at"]
            )

            # Record persistent learning activity events on completion.
            # Unmarking a lecture deletes LectureProgress only; historical events stay intact.
            if completed and created:
                record_learning_activity(
                    learner=request.user,
                    course=course,
                    lecture=lecture,
                    enrollment=enrollment,
                    activity_type=LearningActivityEvent.ActivityType.LECTURE_COMPLETED,
                )
            if completed and total > 0 and completed_count >= total:
                record_learning_activity(
                    learner=request.user,
                    course=course,
                    lecture=lecture,
                    enrollment=enrollment,
                    activity_type=LearningActivityEvent.ActivityType.COURSE_COMPLETED,
                )

        return Response({
            "lecture_id": str(lecture.id),
            "completed": completed,
            "completed_lecture_ids": [str(lid) for lid in completed_lecture_ids],
            "completed_lessons": completed_count,
            "total_lessons": total,
            "progress_percent": progress,
        })

    def post(self, request, course_id, lecture_id):
        return self.update_progress(
            request, course_id, lecture_id, True
        )

    def delete(self, request, course_id, lecture_id):
        return self.update_progress(
            request, course_id, lecture_id, False
        )


class LearnerLectureActivityView(APIView):
    """Record qualifying lecture start and video playback progress events."""

    permission_classes = [IsAuthenticated, IsLearner]

    ALLOWED_CLIENT_ACTIVITY_TYPES = {
        LearningActivityEvent.ActivityType.LECTURE_STARTED,
        LearningActivityEvent.ActivityType.VIDEO_PROGRESS,
    }

    def post(self, request, course_id, lecture_id):
        course = get_object_or_404(
            Course,
            id=course_id,
            status=Course.Status.PUBLISHED,
        )

        lecture = get_object_or_404(
            CourseLecture,
            id=lecture_id,
            section__course=course,
        )

        activity_type = str(request.data.get("activity_type") or "").strip().lower()
        if activity_type not in self.ALLOWED_CLIENT_ACTIVITY_TYPES:
            return Response(
                {
                    "detail": (
                        "Unsupported activity_type. Allowed values: "
                        "lecture_started, video_progress."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_watch_seconds = request.data.get("watch_seconds", 0)
        try:
            watch_seconds = int(raw_watch_seconds)
        except (TypeError, ValueError):
            return Response(
                {"detail": "watch_seconds must be a non-negative integer."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if watch_seconds < 0 or watch_seconds > 86400:
            return Response(
                {"detail": "watch_seconds must be between 0 and 86400."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        progress_milestone = None
        if activity_type == LearningActivityEvent.ActivityType.VIDEO_PROGRESS:
            raw_milestone = request.data.get("progress_milestone")
            try:
                progress_milestone = int(raw_milestone)
            except (TypeError, ValueError):
                return Response(
                    {
                        "detail": (
                            "progress_milestone must be one of: "
                            f"{', '.join(str(m) for m in ALLOWED_VIDEO_MILESTONES)}."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if progress_milestone not in ALLOWED_VIDEO_MILESTONES:
                return Response(
                    {
                        "detail": (
                            "progress_milestone must be one of: "
                            f"{', '.join(str(m) for m in ALLOWED_VIDEO_MILESTONES)}."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            # Avoid recording meaningless instant play/seek clicks as video learning progress.
            if watch_seconds < 5:
                return Response(
                    {
                        "detail": (
                            "At least 5 seconds of actual playback is required "
                            "to record video_progress."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        enrollment = get_or_create_progress_enrollment(request.user, course)
        if enrollment is None:
            return Response(
                {"detail": "You do not have access to this course."},
                status=status.HTTP_403_FORBIDDEN,
            )

        metadata = {}
        if progress_milestone is not None:
            metadata["progress_milestone"] = progress_milestone

        event, created = record_learning_activity(
            learner=request.user,
            course=course,
            lecture=lecture,
            enrollment=enrollment,
            activity_type=activity_type,
            progress_milestone=progress_milestone,
            watch_seconds=watch_seconds,
            metadata=metadata,
        )

        return Response(
            {
                "id": str(event.id),
                "activity_type": event.activity_type,
                "progress_milestone": event.progress_milestone,
                "watch_seconds": event.watch_seconds,
                "occurred_at": event.occurred_at.isoformat(),
                "recorded": created,
                "deduplicated": not created,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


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

        has_full_access, access_source, enrollment = (
            get_learner_course_access(request.user, course)
        )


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


        # Restore saved lesson progress only for authorized learners.
        completed_lecture_ids = []
        completed_count = 0
        total_lessons = 0
        progress_percent = 0

        if has_full_access:
            enrollment = get_or_create_progress_enrollment(
                request.user, course
            )

            total_lessons = CourseLecture.objects.filter(
                section__course=course
            ).count()

            if enrollment is not None:
                completed_lecture_ids = list(
                    LectureProgress.objects.filter(
                        enrollment=enrollment,
                        lecture__section__course=course,
                    ).values_list("lecture_id", flat=True)
                )

                completed_count = len(completed_lecture_ids)

                progress_percent = (
                    round((completed_count / total_lessons) * 100)
                    if total_lessons else 0
                )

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
            "completed_lecture_ids": completed_lecture_ids,
            "completed_lessons": completed_count,
            "total_lessons": total_lessons,
            "progress_percent": progress_percent,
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
