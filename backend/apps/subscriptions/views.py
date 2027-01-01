from django.db import transaction
from django.shortcuts import get_object_or_404

from rest_framework import serializers, status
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
    CourseAssessment,
    AssessmentAttempt,
    CourseAnnouncement,
    CourseCertificate,
    CourseEnrollment,
    CourseLecture,
    CourseQuestion,
    CourseReview,
    LearningActivityEvent,
    LectureNote,
    LectureProgress,
    LecturePlaybackProgress,
    LectureProgress,
    LecturePlaybackProgress,
    LectureResource,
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

class LearnerAssessmentListView(APIView):
    """Return published assessments accessible to the logged-in learner."""

    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request):
        assessments = (
            CourseAssessment.objects.filter(
                is_published=True,
                course__status=Course.Status.PUBLISHED,
            )
            .select_related("course")
            .order_by("-created_at")
        )

        results = []

        for assessment in assessments:
            has_access, _, _ = get_learner_course_access(
                request.user,
                assessment.course,
            )

            if not has_access:
                continue

            questions = []

            for index, question in enumerate(assessment.questions or []):
                if not isinstance(question, dict):
                    continue

                options = question.get("options", [])
                prompt = question.get("prompt", "")

                if not isinstance(options, list) or not prompt:
                    continue

                questions.append({
                    "id": str(index),
                    "prompt": prompt,
                    "options": options,
                })

            attempts = AssessmentAttempt.objects.filter(
                assessment=assessment,
                learner=request.user,
            ).order_by("-submitted_at")

            attempt_results = []

            for attempt in attempts:
                attempt_results.append({
                    "id": str(attempt.id),
                    "score_pct": attempt.score_pct,
                    "correct_count": attempt.correct_count,
                    "total_questions": attempt.total_questions,
                    "passed": attempt.passed,
                    "duration_seconds": attempt.duration_seconds,
                    "submitted_at": attempt.submitted_at.isoformat(),
                    "review": attempt.review,
                })

            results.append({
                "id": str(assessment.id),
                "title": assessment.title,
                "description": assessment.description,
                "course_id": str(assessment.course_id),
                "course_title": assessment.course.title,
                "passing_score_pct": assessment.passing_score_pct,
                "duration_minutes": assessment.time_limit_minutes,
                "questions": questions,
                "attempts": attempt_results,
            })

        return Response({
            "count": len(results),
            "results": results,
        })


class LearnerAssessmentSubmitView(APIView):
    """Validate, score, and persist a learner's assessment submission."""

    permission_classes = [IsAuthenticated, IsLearner]

    def post(self, request, assessment_id):
        assessment = get_object_or_404(
            CourseAssessment.objects.select_related("course"),
            id=assessment_id,
            is_published=True,
            course__status=Course.Status.PUBLISHED,
        )

        has_access, _, _ = get_learner_course_access(
            request.user,
            assessment.course,
        )

        if not has_access:
            return Response(
                {"detail": "You do not have access to this course assessment."},
                status=status.HTTP_403_FORBIDDEN,
            )

        submitted_answers = request.data.get("answers", {})

        if not isinstance(submitted_answers, dict):
            raise ValidationError({
                "answers": "Answers must be supplied as an object."
            })

        questions = assessment.questions or []
        valid_questions = []

        for index, question in enumerate(questions):
            if not isinstance(question, dict):
                continue

            options = question.get("options", [])
            correct_index = question.get("correct_index")

            if (
                not isinstance(options, list)
                or not options
                or not isinstance(correct_index, int)
                or isinstance(correct_index, bool)
                or correct_index < 0
                or correct_index >= len(options)
            ):
                continue

            valid_questions.append((index, question, options, correct_index))

        if not valid_questions:
            raise ValidationError({
                "detail": "This assessment does not contain valid questions."
            })

        normalized_answers = {}
        review = []
        correct_count = 0

        for index, question, options, correct_index in valid_questions:
            key = str(index)
            selected = submitted_answers.get(key)

            if selected is not None:
                if (
                    not isinstance(selected, int)
                    or isinstance(selected, bool)
                    or selected < 0
                    or selected >= len(options)
                ):
                    raise ValidationError({
                        "answers": f"Invalid selected option for question {index + 1}."
                    })

                normalized_answers[key] = selected

            is_correct = selected == correct_index

            if is_correct:
                correct_count += 1

            review.append({
                "question_id": key,
                "prompt": question.get("prompt", ""),
                "options": options,
                "selected_index": selected,
                "correct_index": correct_index,
                "is_correct": is_correct,
            })

        total_questions = len(valid_questions)

        score_pct = round(
            (correct_count / total_questions) * 100
        )

        passed = score_pct >= assessment.passing_score_pct

        duration_seconds = request.data.get("duration_seconds", 0)

        if (
            not isinstance(duration_seconds, int)
            or isinstance(duration_seconds, bool)
            or duration_seconds < 0
        ):
            duration_seconds = 0

        duration_seconds = min(
            duration_seconds,
            assessment.time_limit_minutes * 60,
        )

        attempt = AssessmentAttempt.objects.create(
            assessment=assessment,
            learner=request.user,
            answers=normalized_answers,
            score_pct=score_pct,
            correct_count=correct_count,
            total_questions=total_questions,
            passed=passed,
            duration_seconds=duration_seconds,
            review=review,
        )

        return Response(
            {
                "attempt": {
                    "id": str(attempt.id),
                    "score_pct": attempt.score_pct,
                    "correct_count": attempt.correct_count,
                    "total_questions": attempt.total_questions,
                    "passed": attempt.passed,
                    "duration_seconds": attempt.duration_seconds,
                    "submitted_at": attempt.submitted_at.isoformat(),
                    "review": attempt.review,
                }
            },
            status=status.HTTP_201_CREATED,
        )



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

            if total > 0 and completed_count >= total:
                enrollment.status = CourseEnrollment.Status.COMPLETED
            elif enrollment.status != CourseEnrollment.Status.CANCELLED:
                enrollment.status = CourseEnrollment.Status.ACTIVE

            enrollment.save(
                update_fields=[
                    "progress_pct",
                    "status",
                    "updated_at",
                ]
            )


                        # Automatically issue one permanent certificate
            # when the learner completes every course lecture.
            certificate = None

            if total > 0 and completed_count >= total:
                certificate, certificate_created = (
                    CourseCertificate.objects.get_or_create(
                        enrollment=enrollment,
                        defaults={
                            "learner_name": enrollment.learner_name,
                            "learner_email": enrollment.learner_email,
                            "course_title": course.title,
                        },
                    )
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


class LearnerPlaybackProgressView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request, course_id):
        course = get_object_or_404(
            Course,
            id=course_id,
            status=Course.Status.PUBLISHED,
        )

        if not get_learner_course_access(request.user, course)[0]:
            return Response(
                {"detail": "Full course access required."},
                status=403,
            )

        progress = LecturePlaybackProgress.objects.filter(
            learner=request.user,
            lecture__section__course=course,
        )

        lecture_id = request.query_params.get("lecture_id")

        if lecture_id:
            lecture = get_object_or_404(
                CourseLecture,
                id=lecture_id,
                section__course=course,
                lecture_type=CourseLecture.LectureType.VIDEO,
            )

            item = progress.filter(lecture=lecture).first()
        else:
            item = progress.order_by("-updated_at").first()

        if not item:
            return Response({
                "lecture_id": None,
                "position_seconds": 0,
            })

        return Response({
            "lecture_id": str(item.lecture_id),
            "position_seconds": item.position_seconds,
        })

    def put(self, request, course_id):
        course = get_object_or_404(
            Course,
            id=course_id,
            status=Course.Status.PUBLISHED,
        )

        if not get_learner_course_access(request.user, course)[0]:
            return Response(
                {"detail": "Full course access required."},
                status=403,
            )

        data = PlaybackInput(data=request.data)
        data.is_valid(raise_exception=True)

        lecture = get_object_or_404(
            CourseLecture,
            id=data.validated_data["lecture_id"],
            section__course=course,
            lecture_type=CourseLecture.LectureType.VIDEO,
        )

        if not lecture.video_url:
            return Response(
                {"detail": "Video unavailable."},
                status=400,
            )

        item, _ = LecturePlaybackProgress.objects.update_or_create(
            learner=request.user,
            lecture=lecture,
            defaults={
                "position_seconds": data.validated_data[
                    "position_seconds"
                ],
            },
        )

        return Response({
            "lecture_id": str(item.lecture_id),
            "position_seconds": item.position_seconds,
        })


class PlaybackInput(serializers.Serializer):
    lecture_id = serializers.UUIDField()
    position_seconds = serializers.IntegerField(min_value=0, max_value=2147483647)


class LectureNoteSerializer(serializers.ModelSerializer):
    lecture_id = serializers.UUIDField(read_only=True)

    class Meta:
        model = LectureNote
        fields = ["id", "lecture_id", "timestamp_seconds", "content", "created_at", "updated_at"]
        read_only_fields = ["id", "lecture_id", "created_at", "updated_at"]
        extra_kwargs = {"content": {"max_length": 5000}}


class CreateLectureNoteSerializer(serializers.Serializer):
    lecture_id = serializers.UUIDField()
    timestamp_seconds = serializers.IntegerField(min_value=0, max_value=2147483647)
    content = serializers.CharField(max_length=5000, trim_whitespace=True)


class UpdateLectureNoteSerializer(serializers.Serializer):
    timestamp_seconds = serializers.IntegerField(min_value=0, max_value=2147483647, required=False)
    content = serializers.CharField(max_length=5000, trim_whitespace=True, required=False)


class CourseReviewView(APIView):
    """Public marketplace feedback and enrolled learner review management."""
    permission_classes = [AllowAny]

    def get_course(self, course_id):
        return get_object_or_404(Course, id=course_id, status=Course.Status.PUBLISHED)

    def get(self, request, course_id):
        course = self.get_course(course_id)
        public = course.visibility == Course.Visibility.PUBLIC and course.market_availability in (
            Course.MarketAvailability.MARKETPLACE_ONLY, Course.MarketAvailability.BOTH
        )
        user = request.user
        if not public and not (user.is_authenticated and IsLearner().has_permission(request, self)
                               and get_learner_course_access(user, course)[0]):
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Course access is required.")
        reviews = CourseReview.objects.filter(course=course).order_by("-created_at", "-id")
        from django.db.models import Avg, Count
        stats = reviews.aggregate(average=Avg("rating"), count=Count("id"))
        distribution = {str(float(i)): reviews.filter(rating=i).count() for i in (
            1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5
        )}
        results = [self.serialize(r, user) for r in reviews[:100]]
        mine = reviews.filter(learner=user).first() if user.is_authenticated else None
        return Response({"average_rating": round(float(stats["average"]), 2) if stats["average"] is not None else None,
                         "reviews_count": stats["count"], "distribution": distribution, "results": results,
                         "my_review": self.serialize(mine, user) if mine else None})

    def require_access(self, request, course):
        from rest_framework.exceptions import PermissionDenied
        if not request.user.is_authenticated or not IsLearner().has_permission(request, self):
            raise PermissionDenied("Learner authentication is required.")
        if not get_learner_course_access(request.user, course)[0]:
            raise PermissionDenied("Full course access is required.")

    def serialize(self, review, user):
        return {"id": str(review.id), "reviewer_name": review.reviewer_name,
                "rating": float(review.rating), "comment": review.comment,
                "created_at": review.created_at.isoformat(), "updated_at": review.updated_at.isoformat(),
                "is_mine": bool(user.is_authenticated and review.learner_id == user.id)}

    def validate_review(self, request, partial=False):
        serializer = CourseReviewInput(data=request.data, partial=partial)
        serializer.is_valid(raise_exception=True)
        if not serializer.validated_data:
            raise ValidationError({"detail": "Provide a rating or comment."})
        return serializer.validated_data

    def post(self, request, course_id):
        data = self.validate_review(request)
        with transaction.atomic():
            course = get_object_or_404(Course.objects.select_for_update(), id=course_id, status=Course.Status.PUBLISHED)
            self.require_access(request, course)
            if CourseReview.objects.filter(course=course, learner=request.user).exists():
                return Response({"detail": "You already reviewed this course."}, status=409)
            review = CourseReview.objects.create(course=course, learner=request.user,
                reviewer_name=(request.user.full_name or request.user.email)[:150], **data)
        return Response(self.serialize(review, request.user), status=201)

    def patch(self, request, course_id, review_id):
        data = self.validate_review(request, partial=True)
        with transaction.atomic():
            course = get_object_or_404(Course.objects.select_for_update(), id=course_id, status=Course.Status.PUBLISHED)
            self.require_access(request, course)
            review = get_object_or_404(CourseReview, id=review_id, course=course, learner=request.user)
            for key, value in data.items():
                setattr(review, key, value)
            review.save(update_fields=[*data.keys(), "updated_at"])
        return Response(self.serialize(review, request.user))

    def delete(self, request, course_id, review_id):
        with transaction.atomic():
            course = get_object_or_404(Course.objects.select_for_update(), id=course_id, status=Course.Status.PUBLISHED)
            self.require_access(request, course)
            review = get_object_or_404(CourseReview, id=review_id, course=course, learner=request.user)
            review.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class CourseReviewInput(serializers.Serializer):
    rating = serializers.DecimalField(max_digits=2, decimal_places=1, min_value=1, max_value=5)
    comment = serializers.CharField(max_length=5000, allow_blank=True, required=False)

    def validate_rating(self, value):
        if value * 2 != int(value * 2):
            raise ValidationError("Choose a half-star increment.")
        return value


class LearnerCourseQuestionView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def course(self, request, course_id):
        course = get_object_or_404(Course, id=course_id, status=Course.Status.PUBLISHED)
        if not get_learner_course_access(request.user, course)[0]:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied("Full course access is required.")
        return course

    def serialize(self, question, request):
        return {
            "id": str(question.id), "lecture_id": str(question.lecture_id) if question.lecture_id else None,
            "lecture_title": question.lecture.title if question.lecture else None,
            "title": question.title, "question_text": question.question_text,
            "timestamp_seconds": question.timestamp_seconds, "student_name": question.student_name,
            "instructor_reply": question.instructor_reply, "status": question.status,
            "created_at": question.created_at.isoformat(),
            "is_mine": bool(question.student_email and question.student_email.lower() == request.user.email.lower()),
        }

    def get(self, request, course_id):
        course = self.course(request, course_id)
        questions = CourseQuestion.objects.filter(course=course).select_related("lecture")
        return Response([self.serialize(q, request) for q in questions])

    def post(self, request, course_id):
        course = self.course(request, course_id)
        serializer = LearnerQuestionInput(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        lecture = get_object_or_404(CourseLecture, id=data["lecture_id"], section__course=course)
        q = CourseQuestion.objects.create(course=course, lecture=lecture, title=data["title"],
            question_text=data["question_text"], timestamp_seconds=data.get("timestamp_seconds", 0),
            student_name=(request.user.full_name or request.user.email)[:150], student_email=request.user.email)
        return Response(self.serialize(q, request), status=201)

    def owned(self, request, course, question_id):
        q = get_object_or_404(CourseQuestion.objects.select_related("lecture"), id=question_id, course=course,
                              student_email__iexact=request.user.email)
        if not q.student_email:
            from rest_framework.exceptions import PermissionDenied
            raise PermissionDenied()
        return q

    def patch(self, request, course_id, question_id):
        course = self.course(request, course_id)
        q = self.owned(request, course, question_id)
        if q.instructor_reply:
            return Response({"detail": "Answered questions cannot be edited."}, status=400)
        serializer = LearnerQuestionInput(data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        if "lecture_id" in serializer.validated_data:
            return Response({"detail": "Lecture cannot be changed."}, status=400)
        for key, value in serializer.validated_data.items():
            setattr(q, key, value)
        q.save()
        return Response(self.serialize(q, request))

    def delete(self, request, course_id, question_id):
        course = self.course(request, course_id)
        q = self.owned(request, course, question_id)
        q.delete()
        return Response(status=204)


class LearnerQuestionInput(serializers.Serializer):
    lecture_id = serializers.UUIDField()
    title = serializers.CharField(max_length=200)
    question_text = serializers.CharField(max_length=5000)
    timestamp_seconds = serializers.IntegerField(min_value=0, max_value=2147483647, required=False)


class LearnerCourseAnnouncementView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request, course_id):
        course = get_object_or_404(
            Course, id=course_id, status=Course.Status.PUBLISHED
        )
        if not get_learner_course_access(request.user, course)[0]:
            return Response(
                {"detail": "Full course access is required."},
                status=status.HTTP_403_FORBIDDEN,
            )
        announcements = CourseAnnouncement.objects.filter(
            course=course
        ).select_related("instructor").order_by("-created_at")
        return Response([
            {
                "id": str(item.id),
                "title": item.title,
                "body": item.body,
                "instructor_name": item.instructor.full_name or item.instructor.email,
                "created_at": item.created_at.isoformat(),
            }
            for item in announcements
        ])


class LearnerLectureNoteView(APIView):
    """Course-scoped private notes; access is checked on every request."""

    permission_classes = [IsAuthenticated, IsLearner]

    def get_course(self, request, course_id):
        course = get_object_or_404(Course, id=course_id, status=Course.Status.PUBLISHED)
        has_access, _, _ = get_learner_course_access(request.user, course)
        return course if has_access else None

    def get(self, request, course_id):
        course = self.get_course(request, course_id)
        if course is None:
            return Response({"detail": "You do not have access to this course."}, status=status.HTTP_403_FORBIDDEN)
        notes = LectureNote.objects.filter(learner=request.user, lecture__section__course=course).order_by(
            "lecture__section__order_index", "lecture__order_index", "timestamp_seconds", "created_at"
        )
        return Response(LectureNoteSerializer(notes, many=True).data)

    def post(self, request, course_id):
        course = self.get_course(request, course_id)
        if course is None:
            return Response({"detail": "You do not have access to this course."}, status=status.HTTP_403_FORBIDDEN)
        data = CreateLectureNoteSerializer(data=request.data)
        data.is_valid(raise_exception=True)
        lecture = get_object_or_404(CourseLecture, id=data.validated_data["lecture_id"], section__course=course)
        note = LectureNote.objects.create(
            learner=request.user, lecture=lecture,
            timestamp_seconds=data.validated_data["timestamp_seconds"], content=data.validated_data["content"],
        )
        return Response(LectureNoteSerializer(note).data, status=status.HTTP_201_CREATED)

    def patch(self, request, course_id, note_id):
        course = self.get_course(request, course_id)
        if course is None:
            return Response({"detail": "You do not have access to this course."}, status=status.HTTP_403_FORBIDDEN)
        note = get_object_or_404(LectureNote, id=note_id, learner=request.user, lecture__section__course=course)
        data = UpdateLectureNoteSerializer(data=request.data, partial=True)
        data.is_valid(raise_exception=True)
        if not data.validated_data:
            return Response({"detail": "No note changes were provided."}, status=status.HTTP_400_BAD_REQUEST)
        for field, value in data.validated_data.items():
            setattr(note, field, value)
        note.save(update_fields=[*data.validated_data.keys(), "updated_at"])
        return Response(LectureNoteSerializer(note).data)

    def delete(self, request, course_id, note_id):
        course = self.get_course(request, course_id)
        if course is None:
            return Response({"detail": "You do not have access to this course."}, status=status.HTTP_403_FORBIDDEN)
        note = get_object_or_404(LectureNote, id=note_id, learner=request.user, lecture__section__course=course)
        note.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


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

            lecture_data = CourseLectureSerializer(
                lectures,
                many=True,
            ).data

            for lecture in lecture_data:
                lecture.pop("resource_title", None)
                lecture.pop("resource_url", None)

            sections_data.append({
                "id": str(section.id),
                "title": section.title,
                "order_index": section.order_index,
                "lectures": lecture_data,
            })

        # Restore saved lesson progress only for authorized learners.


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

class LearnerLectureResourcesView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request, course_id, lecture_id):
        course = get_object_or_404(
            Course,
            id=course_id,
            status=Course.Status.PUBLISHED,
        )

        has_full_access, _, _ = get_learner_course_access(
            request.user,
            course,
        )

        if not has_full_access:
            return Response(
                {"detail": "Enrollment is required to access resources."},
                status=status.HTTP_403_FORBIDDEN,
            )

        lecture = get_object_or_404(
            CourseLecture,
            id=lecture_id,
            section__course=course,
        )

        resources = []

        # Preserve the existing single resource.
        if lecture.resource_url:
            resources.append({
                "id": f"legacy-{lecture.id}",
                "title": lecture.resource_title or "Course Resource",
                "resource_url": lecture.resource_url,
                "order_index": 0,
            })

        # Return all newly added resources.
        for resource in lecture.resources.all().order_by("order_index"):
            resources.append({
                "id": str(resource.id),
                "title": resource.title,
                "resource_url": resource.resource_url,
                "order_index": resource.order_index,
            })

        return Response({
            "lecture_id": str(lecture.id),
            "resources": resources,
        })

class LearnerLectureCaptionsView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request, course_id, lecture_id):
        course = get_object_or_404(
            Course,
            id=course_id,
            status=Course.Status.PUBLISHED,
        )

        has_full_access, _, _ = get_learner_course_access(
            request.user,
            course,
        )

        if not has_full_access:
            return Response(
                {"detail": "Enrollment is required to access captions."},
                status=status.HTTP_403_FORBIDDEN,
            )

        lecture = get_object_or_404(
            CourseLecture,
            id=lecture_id,
            section__course=course,
            lecture_type=CourseLecture.LectureType.VIDEO,
        )

        captions = [
            {
                "id": str(caption.id),
                "language_code": caption.language_code,
                "language_name": caption.language_name,
                "caption_url": caption.caption_url,
            }
            for caption in lecture.captions.all()
        ]

        return Response({
            "lecture_id": str(lecture.id),
            "captions": captions,
        })

class LearnerCourseCertificateView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request, course_id):
        enrollment = (
            CourseEnrollment.objects
            .select_related("course")
            .filter(
                course_id=course_id,
                learner=request.user,
            )
            .first()
        )

        if enrollment is None:
            return Response(
                {"detail": "Course enrollment not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if enrollment.status == CourseEnrollment.Status.CANCELLED:
            return Response(
                {"detail": "Certificate is unavailable."},
                status=status.HTTP_403_FORBIDDEN,
            )

        # Retrieve an existing certificate first.
        certificate = CourseCertificate.objects.filter(
            enrollment=enrollment
        ).first()

        # Support learners who completed their courses before
        # the persistent certificate feature was introduced.
        if (
            certificate is None
            and enrollment.status == CourseEnrollment.Status.COMPLETED
            and enrollment.progress_pct == 100
        ):
            certificate, _ = CourseCertificate.objects.get_or_create(
                enrollment=enrollment,
                defaults={
                    "learner_name": enrollment.learner_name,
                    "learner_email": enrollment.learner_email,
                    "course_title": enrollment.course.title,
                },
            )

        if certificate is None:
            return Response(
                {
                    "detail": (
                        "Complete all course lectures "
                        "to unlock your certificate."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        if certificate.status != CourseCertificate.Status.ISSUED:
            return Response(
                {"detail": "This certificate is no longer valid."},
                status=status.HTTP_403_FORBIDDEN,
            )

        return Response({
            "id": str(certificate.id),
            "certificate_code": certificate.certificate_code,
            "learner_name": certificate.learner_name,
            "course_title": certificate.course_title,
            "course_id": str(enrollment.course_id),
            "status": certificate.status,
            "progress_percent": enrollment.progress_pct,
            "issued_at": certificate.issued_at.isoformat(),
        })


class LearnerMyCertificatesView(APIView):
    """
    Return all issued certificates belonging to the authenticated learner.
    """

    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request):
        certificates = (
            CourseCertificate.objects
            .filter(
                enrollment__learner=request.user,
                status=CourseCertificate.Status.ISSUED,
            )
            .select_related(
                "enrollment",
                "enrollment__course",
            )
            .order_by("-issued_at")
        )

        results = []

        for certificate in certificates:
            enrollment = certificate.enrollment

            results.append({
                "id": str(certificate.id),
                "certificate_code": certificate.certificate_code,
                "learner_name": certificate.learner_name,
                "course_title": certificate.course_title,
                "course_id": str(enrollment.course_id),
                "status": certificate.status,
                "progress_percent": enrollment.progress_pct,
                "issued_at": certificate.issued_at.isoformat(),
            })

        return Response({
            "count": len(results),
            "results": results,
        })


class PublicCertificateVerificationView(APIView):
    """
    Public API for verifying an HRX LMS certificate.
    No learner login is required.
    """

    permission_classes = [AllowAny]

    def get(self, request, certificate_code):
        certificate = (
            CourseCertificate.objects
            .filter(certificate_code__iexact=certificate_code)
            .first()
        )

        if certificate is None:
            return Response(
                {"detail": "Certificate not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        is_valid = (
            certificate.status == CourseCertificate.Status.ISSUED
        )

        return Response({
            "certificate_code": certificate.certificate_code,
            "learner_name": certificate.learner_name,
            "course_title": certificate.course_title,
            "issued_at": certificate.issued_at.isoformat(),
            "status": certificate.status,
            "is_valid": is_valid,
            "message": (
                "This certificate is valid."
                if is_valid
                else "This certificate has been revoked."
            ),
        })
