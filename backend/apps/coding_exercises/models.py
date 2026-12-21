"""PostgreSQL models for Udemy-style coding exercises, test cases, mappings, and submissions."""

from django.conf import settings
from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from apps.core.models import UUIDTimeStampedModel


class CodingLanguage(models.TextChoices):
    PYTHON = "python", "Python 3"
    JAVASCRIPT = "javascript", "JavaScript (Node.js)"
    JAVA = "java", "Java"
    TYPESCRIPT = "typescript", "TypeScript"
    CPP = "cpp", "C++"
    C = "c", "C"
    GO = "go", "Go"


class ExerciseDifficulty(models.TextChoices):
    BEGINNER = "beginner", "Beginner"
    INTERMEDIATE = "intermediate", "Intermediate"
    ADVANCED = "advanced", "Advanced"


class ExerciseStatus(models.TextChoices):
    DRAFT = "draft", "Draft"
    PUBLISHED = "published", "Published"
    ARCHIVED = "archived", "Archived"


class CodingExercise(UUIDTimeStampedModel):
    """A coding exercise authored by Super Admin for one or more courses."""

    title = models.CharField(max_length=200)
    description = models.TextField(help_text="Problem statement shown to learners.")
    instructions = models.TextField(
        blank=True,
        help_text="Step-by-step instructions, input/output format, and constraints.",
    )
    language = models.CharField(
        max_length=32,
        choices=CodingLanguage.choices,
        default=CodingLanguage.PYTHON,
        db_index=True,
    )
    starter_code = models.TextField(
        blank=True,
        help_text="Initial code loaded into Monaco Editor for learners.",
    )
    solution_code = models.TextField(
        blank=True,
        help_text="Reference solution visible only to Super Admins.",
    )
    difficulty = models.CharField(
        max_length=24,
        choices=ExerciseDifficulty.choices,
        default=ExerciseDifficulty.BEGINNER,
    )
    time_limit_seconds = models.FloatField(
        default=5.0,
        validators=[MinValueValidator(0.5), MaxValueValidator(15.0)],
    )
    memory_limit_kb = models.PositiveIntegerField(
        default=128000,
        validators=[MinValueValidator(16000), MaxValueValidator(512000)],
    )
    max_score = models.PositiveIntegerField(
        default=100,
        validators=[MinValueValidator(1), MaxValueValidator(1000)],
    )
    status = models.CharField(
        max_length=24,
        choices=ExerciseStatus.choices,
        default=ExerciseStatus.DRAFT,
        db_index=True,
    )
    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_coding_exercises",
    )

    class Meta:
        verbose_name = "coding exercise"
        verbose_name_plural = "coding exercises"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.title} ({self.language})"


class CourseExerciseMapping(UUIDTimeStampedModel):
    """Maps a coding exercise to a course curriculum lesson slot."""

    exercise = models.ForeignKey(
        CodingExercise,
        on_delete=models.CASCADE,
        related_name="course_mappings",
    )
    course_id = models.CharField(max_length=128, db_index=True)
    course_title = models.CharField(max_length=255, blank=True)
    lesson_title = models.CharField(
        max_length=255,
        blank=True,
        help_text="Optional custom lesson title in the course curriculum.",
    )
    order_index = models.PositiveIntegerField(default=1)
    is_required = models.BooleanField(default=True)
    is_published = models.BooleanField(default=True, db_index=True)

    class Meta:
        verbose_name = "course exercise mapping"
        verbose_name_plural = "course exercise mappings"
        ordering = ["order_index", "created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["exercise", "course_id"],
                name="unique_coding_exercise_per_course",
            )
        ]

    def __str__(self) -> str:
        return f"{self.course_id} -> {self.exercise.title}"


class ExerciseTestCase(UUIDTimeStampedModel):
    """Sample or hidden test case belonging to a coding exercise."""

    exercise = models.ForeignKey(
        CodingExercise,
        on_delete=models.CASCADE,
        related_name="test_cases",
    )
    name = models.CharField(max_length=150)
    stdin = models.TextField(blank=True)
    expected_output = models.TextField()
    is_hidden = models.BooleanField(default=False, db_index=True)
    weight = models.PositiveIntegerField(
        default=1,
        validators=[MinValueValidator(1), MaxValueValidator(100)],
    )
    order_index = models.PositiveIntegerField(default=1)

    class Meta:
        verbose_name = "exercise test case"
        verbose_name_plural = "exercise test cases"
        ordering = ["is_hidden", "order_index", "created_at"]

    def __str__(self) -> str:
        kind = "Hidden" if self.is_hidden else "Sample"
        return f"{self.exercise.title} - {kind}: {self.name}"


class LearnerCourseAccess(UUIDTimeStampedModel):
    """Tracks learner course enrollment access for coding exercise authorization."""

    class AccessStatus(models.TextChoices):
        ACTIVE = "active", "Active"
        COMPLETED = "completed", "Completed"
        CANCELLED = "cancelled", "Cancelled"

    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="coding_course_access",
    )
    course_id = models.CharField(max_length=128, db_index=True)
    status = models.CharField(
        max_length=24,
        choices=AccessStatus.choices,
        default=AccessStatus.ACTIVE,
        db_index=True,
    )

    class Meta:
        verbose_name = "learner course access"
        verbose_name_plural = "learner course accesses"
        constraints = [
            models.UniqueConstraint(
                fields=["learner", "course_id"],
                name="unique_learner_course_access",
            )
        ]

    def __str__(self) -> str:
        return f"{self.learner.email} -> {self.course_id} ({self.status})"


class CodingSubmission(UUIDTimeStampedModel):
    """Stores a learner's code run or graded submission for a coding exercise."""

    class SubmissionType(models.TextChoices):
        RUN = "run", "Run Code"
        SAMPLE_TEST = "sample_test", "Run Sample Tests"
        SUBMIT = "submit", "Submit Solution"

    class SubmissionStatus(models.TextChoices):
        PENDING = "pending", "Pending"
        PASSED = "passed", "Passed"
        PARTIAL = "partial", "Partial"
        FAILED = "failed", "Failed"
        COMPILE_ERROR = "compile_error", "Compilation Error"
        RUNTIME_ERROR = "runtime_error", "Runtime Error"
        TIME_LIMIT_EXCEEDED = "time_limit_exceeded", "Time Limit Exceeded"
        EXECUTION_ERROR = "execution_error", "Execution Service Error"

    exercise = models.ForeignKey(
        CodingExercise,
        on_delete=models.CASCADE,
        related_name="submissions",
    )
    learner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name="coding_submissions",
    )
    course_id = models.CharField(max_length=128, db_index=True)
    language = models.CharField(max_length=32, choices=CodingLanguage.choices)
    source_code = models.TextField()
    submission_type = models.CharField(
        max_length=24,
        choices=SubmissionType.choices,
        default=SubmissionType.SUBMIT,
    )
    status = models.CharField(
        max_length=32,
        choices=SubmissionStatus.choices,
        default=SubmissionStatus.PENDING,
        db_index=True,
    )
    score = models.PositiveIntegerField(default=0)
    max_score = models.PositiveIntegerField(default=100)
    passed_tests = models.PositiveIntegerField(default=0)
    total_tests = models.PositiveIntegerField(default=0)
    stdout = models.TextField(blank=True)
    stderr = models.TextField(blank=True)
    compile_output = models.TextField(blank=True)
    execution_time_ms = models.FloatField(null=True, blank=True)
    memory_used_kb = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        verbose_name = "coding submission"
        verbose_name_plural = "coding submissions"
        ordering = ["-created_at"]

    def __str__(self) -> str:
        return f"{self.learner.email} - {self.exercise.title} ({self.status})"


class SubmissionTestResult(UUIDTimeStampedModel):
    """Per-test-case execution outcome for a coding submission."""

    submission = models.ForeignKey(
        CodingSubmission,
        on_delete=models.CASCADE,
        related_name="test_results",
    )
    test_case = models.ForeignKey(
        ExerciseTestCase,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="submission_results",
    )
    test_case_name = models.CharField(max_length=150)
    is_hidden = models.BooleanField(default=False)
    passed = models.BooleanField(default=False)
    status_label = models.CharField(max_length=64, default="Accepted")
    actual_output = models.TextField(blank=True)
    expected_output = models.TextField(blank=True)
    stderr = models.TextField(blank=True)
    execution_time_ms = models.FloatField(null=True, blank=True)
    memory_used_kb = models.PositiveIntegerField(null=True, blank=True)

    class Meta:
        verbose_name = "submission test result"
        verbose_name_plural = "submission test results"
        ordering = ["is_hidden", "created_at"]

    def __str__(self) -> str:
        return f"{self.test_case_name} -> {'PASS' if self.passed else 'FAIL'}"
