"""Django admin registration for Coding Exercises models."""

from django.contrib import admin

from .models import (
    CodingExercise,
    CodingSubmission,
    CourseExerciseMapping,
    ExerciseTestCase,
    LearnerCourseAccess,
    SubmissionTestResult,
)


class ExerciseTestCaseInline(admin.TabularInline):
    model = ExerciseTestCase
    extra = 1


@admin.register(CodingExercise)
class CodingExerciseAdmin(admin.ModelAdmin):
    list_display = ("title", "language", "difficulty", "status", "max_score", "created_at")
    list_filter = ("language", "difficulty", "status")
    search_fields = ("title", "description")
    inlines = [ExerciseTestCaseInline]


@admin.register(CourseExerciseMapping)
class CourseExerciseMappingAdmin(admin.ModelAdmin):
    list_display = ("course_id", "course_title", "exercise", "order_index", "is_published")
    list_filter = ("is_published", "is_required")
    search_fields = ("course_id", "course_title", "exercise__title")


@admin.register(LearnerCourseAccess)
class LearnerCourseAccessAdmin(admin.ModelAdmin):
    list_display = ("learner", "course_id", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("learner__email", "course_id")


@admin.register(CodingSubmission)
class CodingSubmissionAdmin(admin.ModelAdmin):
    list_display = (
        "learner",
        "exercise",
        "course_id",
        "submission_type",
        "status",
        "score",
        "passed_tests",
        "total_tests",
        "created_at",
    )
    list_filter = ("status", "submission_type", "language")
    search_fields = ("learner__email", "exercise__title", "course_id")


@admin.register(SubmissionTestResult)
class SubmissionTestResultAdmin(admin.ModelAdmin):
    list_display = ("submission", "test_case_name", "is_hidden", "passed", "status_label")
    list_filter = ("is_hidden", "passed")
