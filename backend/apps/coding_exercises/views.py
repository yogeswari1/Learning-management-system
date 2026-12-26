
"""API views for Super Admin and Learner Coding Exercises."""
import uuid

from rest_framework.pagination import PageNumberPagination
from django.db import transaction
from django.shortcuts import get_object_or_404

from rest_framework import status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsSuperAdmin, IsLearner

from .models import (
    CodingExercise,
    CodingSubmission,
    CourseExerciseMapping,
    ExerciseTestCase,
    LearnerCourseAccess,
    SubmissionTestResult,
)

from .serializers import (
    AdminCodingExerciseSerializer,
    AdminCourseExerciseMappingSerializer,
    AdminExerciseTestCaseSerializer,
    CodeRunInputSerializer,
    CodingSubmissionSerializer,
    LearnerCodingExerciseSerializer,
    LearnerCourseAccessSerializer,
    LearnerSubmissionTestResultSerializer,
)

from .services.judge0 import (
    Judge0Error,
    execute_code,
    execute_test_cases,
)


# =========================================================
# COMMON HELPERS
# =========================================================

def get_active_course_access(user, course_id):
    """Check whether learner has active access via LearnerCourseAccess or Enrollment."""
    access = LearnerCourseAccess.objects.filter(
        learner=user,
        course_id=str(course_id),
        status="active",
    ).first()
    if access:
        return access

    try:
        course_uuid = uuid.UUID(str(course_id))
    except (ValueError, TypeError):
        return None

    from apps.enrollments.models import Enrollment

    return Enrollment.objects.filter(
        learner=user,
        course_id=course_uuid,
        status__in=[Enrollment.Status.ACTIVE, Enrollment.Status.COMPLETED],
    ).first()


def get_published_exercise(course_id, exercise_id):
    """Get a published exercise mapped to the requested course."""
    return get_object_or_404(
        CourseExerciseMapping.objects.select_related("exercise"),
        course_id=str(course_id),
        exercise_id=exercise_id,
        is_published=True,
        exercise__status="published",
    )


def learner_access_denied():
    return Response(
        {"detail": "You do not have active access to this course."},
        status=status.HTTP_403_FORBIDDEN,
    )


def judge0_error_response(exc):
    """Return a safe service-unavailable response."""
    return Response(
        {"detail": str(exc)},
        status=status.HTTP_503_SERVICE_UNAVAILABLE,
    )


# =========================================================
# SUPER ADMIN: EXERCISE MANAGEMENT
# =========================================================

class AdminExerciseListCreateView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get(self, request):
        exercises = CodingExercise.objects.all().order_by("-created_at")
        serializer = AdminCodingExerciseSerializer(exercises, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = AdminCodingExerciseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(created_by=request.user)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED,
        )


class AdminExerciseDetailView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get_object(self, exercise_id):
        return get_object_or_404(CodingExercise, id=exercise_id)

    def get(self, request, exercise_id):
        exercise = self.get_object(exercise_id)
        serializer = AdminCodingExerciseSerializer(exercise)
        return Response(serializer.data)

    def put(self, request, exercise_id):
        exercise = self.get_object(exercise_id)
        serializer = AdminCodingExerciseSerializer(
            exercise,
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def patch(self, request, exercise_id):
        exercise = self.get_object(exercise_id)
        serializer = AdminCodingExerciseSerializer(
            exercise,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, exercise_id):
        exercise = self.get_object(exercise_id)
        exercise.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# =========================================================
# SUPER ADMIN: TEST CASE MANAGEMENT
# =========================================================

class AdminExerciseTestCaseListCreateView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get(self, request, exercise_id):
        exercise = get_object_or_404(CodingExercise, id=exercise_id)
        test_cases = exercise.test_cases.all().order_by("order_index")

        serializer = AdminExerciseTestCaseSerializer(
            test_cases,
            many=True,
        )
        return Response(serializer.data)

    def post(self, request, exercise_id):
        exercise = get_object_or_404(CodingExercise, id=exercise_id)

        serializer = AdminExerciseTestCaseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(exercise=exercise)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED,
        )


class AdminTestCaseDetailView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get_object(self, test_case_id):
        return get_object_or_404(
            ExerciseTestCase,
            id=test_case_id,
        )

    def get(self, request, test_case_id):
        test_case = self.get_object(test_case_id)
        serializer = AdminExerciseTestCaseSerializer(test_case)
        return Response(serializer.data)

    def put(self, request, test_case_id):
        test_case = self.get_object(test_case_id)

        serializer = AdminExerciseTestCaseSerializer(
            test_case,
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(serializer.data)

    def patch(self, request, test_case_id):
        test_case = self.get_object(test_case_id)

        serializer = AdminExerciseTestCaseSerializer(
            test_case,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(serializer.data)

    def delete(self, request, test_case_id):
        test_case = self.get_object(test_case_id)
        test_case.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# =========================================================
# SUPER ADMIN: COURSE MAPPING
# =========================================================

class AdminCourseMappingListCreateView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get(self, request):
        mappings = CourseExerciseMapping.objects.select_related(
            "exercise"
        ).all().order_by("order_index")

        course_id = request.query_params.get("course_id")

        if course_id:
            mappings = mappings.filter(course_id=course_id)

        serializer = AdminCourseExerciseMappingSerializer(
            mappings,
            many=True,
        )
        return Response(serializer.data)

    def post(self, request):
        serializer = AdminCourseExerciseMappingSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED,
        )


class AdminCourseMappingDetailView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get_object(self, mapping_id):
        return get_object_or_404(
            CourseExerciseMapping,
            id=mapping_id,
        )

    def get(self, request, mapping_id):
        mapping = self.get_object(mapping_id)
        serializer = AdminCourseExerciseMappingSerializer(mapping)
        return Response(serializer.data)

    def put(self, request, mapping_id):
        mapping = self.get_object(mapping_id)

        serializer = AdminCourseExerciseMappingSerializer(
            mapping,
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(serializer.data)

    def patch(self, request, mapping_id):
        mapping = self.get_object(mapping_id)

        serializer = AdminCourseExerciseMappingSerializer(
            mapping,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(serializer.data)

    def delete(self, request, mapping_id):
        mapping = self.get_object(mapping_id)
        mapping.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


# =========================================================
# SUPER ADMIN: SUBMISSIONS AND ENROLLMENT ACCESS
# =========================================================

class AdminSubmissionListView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get(self, request):
        submissions = CodingSubmission.objects.select_related(
            "exercise",
            "learner",
        ).all().order_by("-created_at")

        course_id = request.query_params.get("course_id")

        if course_id:
            submissions = submissions.filter(course_id=course_id)

        serializer = CodingSubmissionSerializer(
            submissions,
            many=True,
        )
        return Response(serializer.data)


class AdminEnrollmentAccessView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get(self, request):
        accesses = LearnerCourseAccess.objects.select_related(
            "learner"
        ).all().order_by("-created_at")

        course_id = request.query_params.get("course_id")

        if course_id:
            accesses = accesses.filter(course_id=course_id)

        serializer = LearnerCourseAccessSerializer(
            accesses,
            many=True,
        )
        return Response(serializer.data)

    def post(self, request):
        serializer = LearnerCourseAccessSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED,
        )


# =========================================================
# LEARNER: COURSE ACCESS AND EXERCISES
# =========================================================

class LearnerCourseEnrollView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def post(self, request, course_id):
        # This endpoint checks existing access.
        # It does not create or grant course enrollment.
        access = get_active_course_access(request.user, course_id)

        if not access:
            return learner_access_denied()

        serializer = LearnerCourseAccessSerializer(access)
        return Response(serializer.data)


class LearnerCourseExercisesListView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request, course_id):
        if not get_active_course_access(request.user, course_id):
            return learner_access_denied()

        mappings = CourseExerciseMapping.objects.filter(
            course_id=str(course_id),
            is_published=True,
            exercise__status="published",
        ).select_related(
            "exercise"
        ).order_by("order_index")

        exercises = [mapping.exercise for mapping in mappings]
        paginator = PageNumberPagination()
        page = paginator.paginate_queryset(
            exercises,
            request,
            view=self,
        )

        serializer = LearnerCodingExerciseSerializer(
            page,
            many=True,
            context={"course_id": str(course_id)},
        )

        return paginator.get_paginated_response(serializer.data)
        

class LearnerCourseExerciseDetailView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request, course_id, exercise_id):
        if not get_active_course_access(request.user, course_id):
            return learner_access_denied()

        mapping = get_published_exercise(course_id, exercise_id)

        serializer = LearnerCodingExerciseSerializer(
            mapping.exercise,
            context={"course_id": str(course_id)},
        )

        return Response(serializer.data)


# =========================================================
# LEARNER: RUN CODE
# =========================================================

class LearnerRunCodeView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def post(self, request, course_id, exercise_id):
        if not get_active_course_access(request.user, course_id):
            return learner_access_denied()

        mapping = get_published_exercise(course_id, exercise_id)
        exercise = mapping.exercise

        input_serializer = CodeRunInputSerializer(data=request.data)
        input_serializer.is_valid(raise_exception=True)

        try:
            result = execute_code(
                source_code=input_serializer.validated_data["source_code"],
                language=exercise.language,
                stdin=input_serializer.validated_data.get("stdin", ""),
                time_limit_seconds=exercise.time_limit_seconds,
                memory_limit_kb=exercise.memory_limit_kb,
            )
        except Judge0Error as exc:
            return judge0_error_response(exc)

        return Response(result)


# =========================================================
# LEARNER: RUN SAMPLE TESTS
# =========================================================

class LearnerRunTestsView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def post(self, request, course_id, exercise_id):
        if not get_active_course_access(request.user, course_id):
            return learner_access_denied()

        mapping = get_published_exercise(course_id, exercise_id)
        exercise = mapping.exercise

        input_serializer = CodeRunInputSerializer(data=request.data)
        input_serializer.is_valid(raise_exception=True)

        test_cases = exercise.test_cases.filter(
            is_hidden=False
        ).order_by("order_index")

        try:
            result = execute_test_cases(
                source_code=input_serializer.validated_data["source_code"],
                language=exercise.language,
                test_cases=test_cases,
                time_limit_seconds=exercise.time_limit_seconds,
                memory_limit_kb=exercise.memory_limit_kb,
            )
        except Judge0Error as exc:
            return judge0_error_response(exc)

        return Response(result)


# =========================================================
# LEARNER: SUBMIT SOLUTION
# =========================================================

class LearnerSubmitSolutionView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    @transaction.atomic
    def post(self, request, course_id, exercise_id):
        if not get_active_course_access(request.user, course_id):
            return learner_access_denied()

        mapping = get_published_exercise(course_id, exercise_id)
        exercise = mapping.exercise

        input_serializer = CodeRunInputSerializer(data=request.data)
        input_serializer.is_valid(raise_exception=True)

        source_code = input_serializer.validated_data["source_code"]

        test_cases = exercise.test_cases.all().order_by("order_index")

        try:
            result = execute_test_cases(
                source_code=source_code,
                language=exercise.language,
                test_cases=test_cases,
                time_limit_seconds=exercise.time_limit_seconds,
                memory_limit_kb=exercise.memory_limit_kb,
            )
        except Judge0Error as exc:
            return judge0_error_response(exc)

        submission = CodingSubmission.objects.create(
            exercise=exercise,
            learner=request.user,
            course_id=str(course_id),
            language=exercise.language,
            source_code=source_code,
            submission_type="submit",
            status=result["status"],
            score=result["score"],
            max_score=exercise.max_score,
            passed_tests=result["passed_tests"],
            total_tests=result["total_tests"],
            stdout=result.get("stdout", ""),
            stderr=result.get("stderr", ""),
        )

        for test_result in result["test_results"]:
            SubmissionTestResult.objects.create(
                submission=submission,
                test_case=test_result.get("test_case"),
                test_case_name=test_result["name"],
                is_hidden=test_result["is_hidden"],
                passed=test_result["passed"],
                status_label=test_result["status"],
                actual_output=(
                    "" if test_result["is_hidden"]
                    else test_result.get("actual_output", "")
                ),
                expected_output=(
                    "" if test_result["is_hidden"]
                    else test_result.get("expected_output", "")
                ),
                stderr=(
                    "" if test_result["is_hidden"]
                    else test_result.get("stderr", "")
                ),
                execution_time_ms=test_result.get("execution_time_ms"),
                memory_used_kb=test_result.get("memory_used_kb"),
            )

        serializer = CodingSubmissionSerializer(submission)

        # Record a real practice attempt activity event when course_id matches an LMS course.
        try:
            import uuid
            from apps.lms.models import Course as LmsCourse, LearningActivityEvent
            from apps.lms.services import build_activity_dedup_key, record_learning_activity

            parsed_course_id = uuid.UUID(str(course_id))
            lms_course = LmsCourse.objects.filter(
                id=parsed_course_id,
                status=LmsCourse.Status.PUBLISHED,
            ).first()
            if lms_course is not None:
                record_learning_activity(
                    learner=request.user,
                    course=lms_course,
                    activity_type=LearningActivityEvent.ActivityType.PRACTICE_ATTEMPTED,
                    dedup_key=build_activity_dedup_key(
                        activity_type=LearningActivityEvent.ActivityType.PRACTICE_ATTEMPTED,
                        learner_id=request.user.id,
                        submission_id=submission.id,
                    ),
                    metadata={
                        "submission_id": str(submission.id),
                        "exercise_id": str(exercise.id),
                        "exercise_title": exercise.title,
                        "status": submission.status,
                    },
                )
        except (ValueError, TypeError):
            # Non-UUID legacy/demo course identifier; ignore activity hook.
            pass

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED,
        )


# =========================================================
# LEARNER: SUBMISSION HISTORY
# =========================================================

class LearnerSubmissionHistoryView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request, course_id, exercise_id):
        if not get_active_course_access(request.user, course_id):
            return learner_access_denied()

        get_published_exercise(course_id, exercise_id)

        submissions = CodingSubmission.objects.filter(
            learner=request.user,
            course_id=str(course_id),
            exercise_id=exercise_id,
        ).order_by("-created_at")

        response_data = []

        for submission in submissions:
            submission_data = dict(
                CodingSubmissionSerializer(submission).data
            )

            test_results = SubmissionTestResult.objects.filter(
                submission=submission
            ).order_by("created_at")

            submission_data["test_results"] = (
                LearnerSubmissionTestResultSerializer(
                    test_results,
                    many=True,
                ).data
            )

            response_data.append(submission_data)

        return Response(response_data)
