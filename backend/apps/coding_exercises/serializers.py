"""Serializers for Coding Exercises (Super Admin & Learner views)."""

from __future__ import annotations

from rest_framework import serializers

from .models import (
    CodingExercise,
    CodingSubmission,
    CourseExerciseMapping,
    ExerciseTestCase,
    LearnerCourseAccess,
    SubmissionTestResult,
)


class AdminExerciseTestCaseSerializer(serializers.ModelSerializer):
    """Full test case serializer for Super Admin (includes hidden test cases)."""

    class Meta:
        model = ExerciseTestCase
        fields = [
            "id",
            "exercise",
            "name",
            "stdin",
            "expected_output",
            "is_hidden",
            "weight",
            "order_index",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "exercise", "created_at", "updated_at"]


class LearnerSampleTestCaseSerializer(serializers.ModelSerializer):
    """Sample-only test case serializer for Learners (never exposes hidden test cases)."""

    class Meta:
        model = ExerciseTestCase
        fields = ["id", "name", "stdin", "expected_output", "order_index"]


class AdminCourseExerciseMappingSerializer(serializers.ModelSerializer):
    """Course-exercise mapping serializer for Super Admin."""

    exercise_title = serializers.CharField(source="exercise.title", read_only=True)
    exercise_language = serializers.CharField(source="exercise.language", read_only=True)
    exercise_status = serializers.CharField(source="exercise.status", read_only=True)

    class Meta:
        model = CourseExerciseMapping
        fields = [
            "id",
            "exercise",
            "exercise_title",
            "exercise_language",
            "exercise_status",
            "course_id",
            "course_title",
            "lesson_title",
            "order_index",
            "is_required",
            "is_published",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]


class AdminCodingExerciseSerializer(serializers.ModelSerializer):
    """Full CodingExercise serializer for Super Admin management."""

    test_cases = AdminExerciseTestCaseSerializer(many=True, read_only=True)
    course_mappings = AdminCourseExerciseMappingSerializer(many=True, read_only=True)
    sample_test_count = serializers.SerializerMethodField()
    hidden_test_count = serializers.SerializerMethodField()

    class Meta:
        model = CodingExercise
        fields = [
            "id",
            "title",
            "description",
            "instructions",
            "language",
            "starter_code",
            "solution_code",
            "difficulty",
            "time_limit_seconds",
            "memory_limit_kb",
            "max_score",
            "status",
            "sample_test_count",
            "hidden_test_count",
            "test_cases",
            "course_mappings",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_sample_test_count(self, obj: CodingExercise) -> int:
        return obj.test_cases.filter(is_hidden=False).count()

    def get_hidden_test_count(self, obj: CodingExercise) -> int:
        return obj.test_cases.filter(is_hidden=True).count()


class LearnerCodingExerciseSerializer(serializers.ModelSerializer):
    """Learner-safe CodingExercise serializer (excludes solution_code and hidden tests)."""

    sample_test_cases = serializers.SerializerMethodField()
    hidden_test_count = serializers.SerializerMethodField()
    lesson_title = serializers.SerializerMethodField()
    order_index = serializers.SerializerMethodField()

    class Meta:
        model = CodingExercise
        fields = [
            "id",
            "title",
            "lesson_title",
            "order_index",
            "description",
            "instructions",
            "language",
            "starter_code",
            "difficulty",
            "time_limit_seconds",
            "memory_limit_kb",
            "max_score",
            "sample_test_cases",
            "hidden_test_count",
        ]

    def get_sample_test_cases(self, obj: CodingExercise) -> list[dict]:
        samples = obj.test_cases.filter(is_hidden=False).order_by("order_index", "created_at")
        return LearnerSampleTestCaseSerializer(samples, many=True).data

    def get_hidden_test_count(self, obj: CodingExercise) -> int:
        return obj.test_cases.filter(is_hidden=True).count()

    def get_lesson_title(self, obj: CodingExercise) -> str:
        mapping = self.context.get("mapping")
        if mapping and mapping.lesson_title:
            return mapping.lesson_title
        return obj.title

    def get_order_index(self, obj: CodingExercise) -> int:
        mapping = self.context.get("mapping")
        return mapping.order_index if mapping else 1


class LearnerSubmissionTestResultSerializer(serializers.ModelSerializer):
    """Redacts expected/actual output and stderr for hidden test cases."""

    class Meta:
        model = SubmissionTestResult
        fields = [
            "id",
            "test_case_name",
            "is_hidden",
            "passed",
            "status_label",
            "actual_output",
            "expected_output",
            "stderr",
            "execution_time_ms",
            "memory_used_kb",
        ]

    def to_representation(self, instance: SubmissionTestResult) -> dict:
        data = super().to_representation(instance)
        if instance.is_hidden:
            data["actual_output"] = ""
            data["expected_output"] = ""
            data["stderr"] = ""
        return data


class CodingSubmissionSerializer(serializers.ModelSerializer):
    """Serializer for learner coding submissions and execution results."""

    learner_email = serializers.EmailField(source="learner.email", read_only=True)
    exercise_title = serializers.CharField(source="exercise.title", read_only=True)
    test_results = LearnerSubmissionTestResultSerializer(many=True, read_only=True)

    class Meta:
        model = CodingSubmission
        fields = [
            "id",
            "exercise",
            "exercise_title",
            "learner_email",
            "course_id",
            "language",
            "source_code",
            "submission_type",
            "status",
            "score",
            "max_score",
            "passed_tests",
            "total_tests",
            "stdout",
            "stderr",
            "compile_output",
            "execution_time_ms",
            "memory_used_kb",
            "test_results",
            "created_at",
        ]


class CodeRunInputSerializer(serializers.Serializer):
    """Validates Run Code / Run Tests / Submit payloads from the Monaco editor."""

    source_code = serializers.CharField(allow_blank=False, max_length=65536)
    stdin = serializers.CharField(required=False, allow_blank=True, default="", max_length=32768)


class LearnerCourseAccessSerializer(serializers.ModelSerializer):
    """Serializer for managing learner enrollment access to course coding exercises."""

    learner_email = serializers.EmailField(source="learner.email", read_only=True)

    class Meta:
        model = LearnerCourseAccess
        fields = ["id", "learner", "learner_email", "course_id", "status", "created_at"]
        read_only_fields = ["id", "created_at"]
