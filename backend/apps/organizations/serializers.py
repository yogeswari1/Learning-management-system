"""Serializers for Organizations, Departments, Teams, Invitations, Learning Paths, and Analytics."""

from __future__ import annotations

from django.contrib.auth import get_user_model
from django.contrib.auth.hashers import make_password
from django.contrib.auth.password_validation import validate_password
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import serializers

from apps.courses.models import Course
from apps.enrollments.models import Enrollment

from .models import (
    BusinessActivityLog,
    BusinessCourseAssignment,
    BusinessDemoRequest,
    BusinessEmployeeAssignment,
    BusinessEmployeeAssignmentSubmission,
    BusinessNotification,
    BusinessQuiz,
    BusinessQuizAttempt,
    Department,
    LearningPath,
    LearningPathAssignment,
    LearningPathCourse,
    Organization,
    OrganizationCustomCourse,
    OrganizationCustomLesson,
    OrganizationInvitation,
    OrganizationMembership,
    Team,
    TeamPlanPricing,
    TeamSubscription,
)

User = get_user_model()


class BusinessDemoRequestSerializer(serializers.ModelSerializer):
    """Public onboarding & demo request serializer with secure password hashing."""

    password = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
        trim_whitespace=False,
    )
    confirm_password = serializers.CharField(
        write_only=True,
        required=False,
        allow_blank=True,
        trim_whitespace=False,
    )

    class Meta:
        model = BusinessDemoRequest
        fields = [
            "id",
            "full_name",
            "work_email",
            "company_name",
            "company_size",
            "industry",
            "number_of_employees",
            "learning_requirements",
            "phone",
            "message",
            "password",
            "confirm_password",
            "approval_status",
            "reviewed_at",
            "rejection_reason",
            "organization",
            "admin_user",
            "status",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "approval_status",
            "reviewed_at",
            "rejection_reason",
            "organization",
            "admin_user",
            "status",
            "created_at",
        ]

    def validate(self, attrs: dict) -> dict:
        email = attrs.get("work_email", "").strip().lower()
        company_name = attrs.get("company_name", "").strip()
        password = attrs.get("password", "")
        confirm_password = attrs.get("confirm_password", "")

        if email:
            attrs["work_email"] = email
            if BusinessDemoRequest.objects.filter(
                work_email__iexact=email,
                approval_status__in=[
                    BusinessDemoRequest.ApprovalStatus.PENDING,
                    BusinessDemoRequest.ApprovalStatus.APPROVED,
                ],
            ).exists():
                raise serializers.ValidationError(
                    {"work_email": "An onboarding request with this email already exists."}
                )
            if OrganizationMembership.objects.filter(
                user__email__iexact=email, is_active=True
            ).exists():
                raise serializers.ValidationError(
                    {"work_email": "This email is already associated with an active organization."}
                )

        if company_name:
            base_slug = slugify(company_name) or "organization"
            if Organization.objects.filter(slug=base_slug).exists() or BusinessDemoRequest.objects.filter(
                company_name__iexact=company_name,
                approval_status__in=[
                    BusinessDemoRequest.ApprovalStatus.PENDING,
                    BusinessDemoRequest.ApprovalStatus.APPROVED,
                ],
            ).exists():
                raise serializers.ValidationError(
                    {"company_name": "An organisation with this name is already registered or pending approval."}
                )

        if password or confirm_password:
            if password != confirm_password:
                raise serializers.ValidationError(
                    {"confirm_password": "Passwords do not match."}
                )
            validate_password(password)

        return attrs

    def create(self, validated_data: dict) -> BusinessDemoRequest:
        password = validated_data.pop("password", "")
        validated_data.pop("confirm_password", "")
        if password:
            validated_data["password_hash"] = make_password(password)
        validated_data["approval_status"] = BusinessDemoRequest.ApprovalStatus.PENDING
        return super().create(validated_data)


class OrganizationSerializer(serializers.ModelSerializer):
    """Enterprise organization profile serializer."""

    member_count = serializers.SerializerMethodField()
    department_count = serializers.SerializerMethodField()
    team_count = serializers.SerializerMethodField()

    class Meta:
        model = Organization
        fields = [
            "id",
            "name",
            "slug",
            "logo_url",
            "industry",
            "company_size",
            "website",
            "contact_email",
            "description",
            "seat_limit",
            "plan_name",
            "billing_cycle",
            "subscription_status",
            "sso_enabled",
            "sso_provider",
            "sso_metadata_url",
            "scim_enabled",
            "lms_integration_provider",
            "allow_self_enrollment",
            "digest_frequency",
            "status",
            "member_count",
            "department_count",
            "team_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "slug",
            "status",
            "subscription_status",
            "created_at",
            "updated_at",
        ]

    def get_member_count(self, obj: Organization) -> int:
        return obj.memberships.filter(is_active=True).count()

    def get_department_count(self, obj: Organization) -> int:
        return obj.departments.count()

    def get_team_count(self, obj: Organization) -> int:
        return obj.teams.count()


class DepartmentSerializer(serializers.ModelSerializer):
    """Department serializer with member and team counts."""

    member_count = serializers.SerializerMethodField()
    team_count = serializers.SerializerMethodField()

    class Meta:
        model = Department
        fields = [
            "id",
            "organization",
            "name",
            "description",
            "head_email",
            "member_count",
            "team_count",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "organization", "created_at", "updated_at"]

    def get_member_count(self, obj: Department) -> int:
        return obj.members.filter(is_active=True).count()

    def get_team_count(self, obj: Department) -> int:
        return obj.teams.count()


class TeamSerializer(serializers.ModelSerializer):
    """Team serializer with department name and member count."""

    department_name = serializers.CharField(source="department.name", read_only=True, default="")
    member_count = serializers.SerializerMethodField()
    seats_available = serializers.SerializerMethodField()

    class Meta:
        model = Team
        fields = [
            "id",
            "organization",
            "department",
            "department_name",
            "name",
            "description",
            "lead_email",
            "seat_limit",
            "member_count",
            "seats_available",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "organization", "created_at", "updated_at"]

    def get_member_count(self, obj: Team) -> int:
        return obj.members.filter(is_active=True).count()

    def get_seats_available(self, obj: Team) -> int | None:
        if obj.seat_limit is None:
            return None
        return max(0, obj.seat_limit - self.get_member_count(obj))


class OrganizationMembershipSerializer(serializers.ModelSerializer):
    """Employee/member directory serializer including learning summary."""

    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)
    department_name = serializers.CharField(source="department.name", read_only=True, default="")
    team_name = serializers.CharField(source="team.name", read_only=True, default="")
    enrolled_courses_count = serializers.SerializerMethodField()
    completed_courses_count = serializers.SerializerMethodField()
    avg_progress_percent = serializers.SerializerMethodField()

    class Meta:
        model = OrganizationMembership
        fields = [
            "id",
            "organization",
            "user",
            "email",
            "full_name",
            "role",
            "department",
            "department_name",
            "team",
            "team_name",
            "job_title",
            "employee_code",
            "is_active",
            "joined_at",
            "enrolled_courses_count",
            "completed_courses_count",
            "avg_progress_percent",
        ]
        read_only_fields = ["id", "organization", "user", "joined_at"]

    def get_enrolled_courses_count(self, obj: OrganizationMembership) -> int:
        return Enrollment.objects.filter(
            learner=obj.user,
            status__in=[Enrollment.Status.ACTIVE, Enrollment.Status.COMPLETED],
        ).count()

    def get_completed_courses_count(self, obj: OrganizationMembership) -> int:
        return Enrollment.objects.filter(
            learner=obj.user,
            status=Enrollment.Status.COMPLETED,
        ).count()

    def get_avg_progress_percent(self, obj: OrganizationMembership) -> int:
        enrs = list(
            Enrollment.objects.filter(
                learner=obj.user,
                status__in=[Enrollment.Status.ACTIVE, Enrollment.Status.COMPLETED],
            ).values_list("progress_percent", flat=True)
        )
        if not enrs:
            return 0
        return round(sum(enrs) / len(enrs))


class OrganizationInvitationSerializer(serializers.ModelSerializer):
    """Organization invitation serializer."""

    department_name = serializers.CharField(source="department.name", read_only=True, default="")
    team_name = serializers.CharField(source="team.name", read_only=True, default="")
    invited_by_email = serializers.EmailField(source="invited_by.email", read_only=True, default="")
    organization_name = serializers.CharField(source="organization.name", read_only=True)

    class Meta:
        model = OrganizationInvitation
        fields = [
            "id",
            "organization",
            "organization_name",
            "email",
            "full_name",
            "role",
            "department",
            "department_name",
            "team",
            "team_name",
            "job_title",
            "token",
            "status",
            "invited_by_email",
            "expires_at",
            "accepted_at",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "organization",
            "token",
            "status",
            "invited_by_email",
            "expires_at",
            "accepted_at",
            "created_at",
        ]


class BusinessCourseSummarySerializer(serializers.ModelSerializer):
    """Course catalog summary for Business workspace browsing and assignments."""

    category_name = serializers.CharField(source="category.name", read_only=True)
    instructor_name = serializers.CharField(source="instructor.full_name", read_only=True, default="")
    thumbnail_url = serializers.SerializerMethodField()
    enrollment_count = serializers.SerializerMethodField()
    org_assignment_count = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = [
            "id",
            "title",
            "description",
            "category_name",
            "instructor_name",
            "thumbnail_url",
            "duration_minutes",
            "status",
            "enrollment_count",
            "org_assignment_count",
            "created_at",
        ]

    def get_thumbnail_url(self, obj: Course) -> str | None:
        if not obj.thumbnail:
            return None
        request = self.context.get("request")
        try:
            url = obj.thumbnail.url
            return request.build_absolute_uri(url) if request else url
        except Exception:
            return None

    def get_enrollment_count(self, obj: Course) -> int:
        return obj.enrollments.filter(
            status__in=[Enrollment.Status.ACTIVE, Enrollment.Status.COMPLETED]
        ).count()

    def get_org_assignment_count(self, obj: Course) -> int:
        org = self.context.get("organization")
        if not org:
            return 0
        return obj.business_assignments.filter(organization=org).count()


class BusinessCourseAssignmentSerializer(serializers.ModelSerializer):
    """Course assignment record with assignee and progress info."""

    course_title = serializers.CharField(source="course.title", read_only=True)
    course_category = serializers.CharField(source="course.category.name", read_only=True)
    course_duration_minutes = serializers.IntegerField(source="course.duration_minutes", read_only=True)
    assignee_email = serializers.EmailField(source="assignee_user.email", read_only=True, default="")
    assignee_name = serializers.CharField(source="assignee_user.full_name", read_only=True, default="")
    team_name = serializers.CharField(source="assignee_team.name", read_only=True, default="")
    assigned_by_email = serializers.EmailField(source="assigned_by.email", read_only=True, default="")
    progress_percent = serializers.SerializerMethodField()
    completion_status = serializers.SerializerMethodField()

    class Meta:
        model = BusinessCourseAssignment
        fields = [
            "id",
            "organization",
            "course",
            "course_title",
            "course_category",
            "course_duration_minutes",
            "assignee_user",
            "assignee_email",
            "assignee_name",
            "assignee_team",
            "team_name",
            "assigned_by_email",
            "due_date",
            "message",
            "is_mandatory",
            "progress_percent",
            "completion_status",
            "created_at",
        ]
        read_only_fields = ["id", "organization", "assigned_by_email", "created_at"]

    def _resolve_progress(self, obj: BusinessCourseAssignment) -> tuple[int, str]:
        if obj.assignee_user:
            enr = Enrollment.objects.filter(
                learner=obj.assignee_user,
                course=obj.course,
                status__in=[Enrollment.Status.ACTIVE, Enrollment.Status.COMPLETED],
            ).first()
            if not enr:
                return 0, "pending"
            if enr.status == Enrollment.Status.COMPLETED or enr.progress_percent >= 100:
                return 100, "completed"
            return (enr.progress_percent, "in_progress" if enr.progress_percent > 0 else "pending")

        if obj.assignee_team:
            member_ids = list(
                obj.assignee_team.members.filter(is_active=True).values_list("user_id", flat=True)
            )
            if not member_ids:
                return 0, "pending"
            enrs = list(
                Enrollment.objects.filter(
                    learner_id__in=member_ids,
                    course=obj.course,
                    status__in=[Enrollment.Status.ACTIVE, Enrollment.Status.COMPLETED],
                ).values_list("progress_percent", "status")
            )
            if not enrs:
                return 0, "pending"
            avg = round(sum(p for p, _ in enrs) / len(member_ids))
            all_done = len(enrs) == len(member_ids) and all(
                s == Enrollment.Status.COMPLETED or p >= 100 for p, s in enrs
            )
            return avg, ("completed" if all_done else ("in_progress" if avg > 0 else "pending"))

        return 0, "pending"

    def get_progress_percent(self, obj: BusinessCourseAssignment) -> int:
        return self._resolve_progress(obj)[0]

    def get_completion_status(self, obj: BusinessCourseAssignment) -> str:
        return self._resolve_progress(obj)[1]


class LearningPathCourseSerializer(serializers.ModelSerializer):
    """Course item inside a LearningPath."""

    course_title = serializers.CharField(source="course.title", read_only=True)
    course_category = serializers.CharField(source="course.category.name", read_only=True)
    duration_minutes = serializers.IntegerField(source="course.duration_minutes", read_only=True)

    class Meta:
        model = LearningPathCourse
        fields = [
            "id",
            "learning_path",
            "course",
            "course_title",
            "course_category",
            "duration_minutes",
            "order_index",
            "is_required",
        ]
        read_only_fields = ["id", "learning_path"]


class LearningPathSerializer(serializers.ModelSerializer):
    """Learning path serializer with ordered courses and assignment count."""

    courses = LearningPathCourseSerializer(source="path_courses", many=True, read_only=True)
    course_count = serializers.SerializerMethodField()
    assignment_count = serializers.SerializerMethodField()

    class Meta:
        model = LearningPath
        fields = [
            "id",
            "organization",
            "title",
            "slug",
            "description",
            "category",
            "level",
            "estimated_hours",
            "is_published",
            "course_count",
            "assignment_count",
            "courses",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "organization", "slug", "created_at", "updated_at"]

    def get_course_count(self, obj: LearningPath) -> int:
        return obj.path_courses.count()

    def get_assignment_count(self, obj: LearningPath) -> int:
        return obj.assignments.count()

    def create(self, validated_data: dict) -> LearningPath:
        org = validated_data["organization"]
        base_slug = slugify(validated_data["title"]) or "learning-path"
        slug = base_slug
        counter = 1
        while LearningPath.objects.filter(organization=org, slug=slug).exists():
            counter += 1
            slug = f"{base_slug}-{counter}"
        validated_data["slug"] = slug
        return super().create(validated_data)


class LearningPathAssignmentSerializer(serializers.ModelSerializer):
    """Learning path assignment with computed completion progress."""

    learning_path_title = serializers.CharField(source="learning_path.title", read_only=True)
    assignee_email = serializers.EmailField(source="assignee_user.email", read_only=True, default="")
    assignee_name = serializers.CharField(source="assignee_user.full_name", read_only=True, default="")
    team_name = serializers.CharField(source="assignee_team.name", read_only=True, default="")
    progress_percent = serializers.SerializerMethodField()

    class Meta:
        model = LearningPathAssignment
        fields = [
            "id",
            "organization",
            "learning_path",
            "learning_path_title",
            "assignee_user",
            "assignee_email",
            "assignee_name",
            "assignee_team",
            "team_name",
            "due_date",
            "message",
            "progress_percent",
            "created_at",
        ]
        read_only_fields = ["id", "organization", "created_at"]

    def get_progress_percent(self, obj: LearningPathAssignment) -> int:
        course_ids = list(obj.learning_path.path_courses.values_list("course_id", flat=True))
        if not course_ids:
            return 0
        if obj.assignee_user:
            enrs = Enrollment.objects.filter(
                learner=obj.assignee_user,
                course_id__in=course_ids,
                status__in=[Enrollment.Status.ACTIVE, Enrollment.Status.COMPLETED],
            ).values_list("progress_percent", flat=True)
            total = sum(enrs)
            return round(total / len(course_ids))
        return 0


class BusinessActivityLogSerializer(serializers.ModelSerializer):
    """Organization learning and admin activity log."""

    actor_email = serializers.EmailField(source="actor.email", read_only=True, default="")
    actor_name = serializers.CharField(source="actor.full_name", read_only=True, default="")

    class Meta:
        model = BusinessActivityLog
        fields = [
            "id",
            "actor_email",
            "actor_name",
            "action",
            "target_type",
            "target_name",
            "learning_minutes",
            "created_at",
        ]


class BusinessEmployeeAssignmentSubmissionSerializer(serializers.ModelSerializer):
    """Employee submission and grading serializer for Business assignments."""

    employee_email = serializers.EmailField(source="employee.email", read_only=True)
    employee_name = serializers.CharField(source="employee.full_name", read_only=True, default="")
    assignment_title = serializers.CharField(source="assignment.title", read_only=True)
    course_title = serializers.CharField(source="assignment.course.title", read_only=True)
    max_marks = serializers.IntegerField(source="assignment.max_marks", read_only=True)
    graded_by_email = serializers.EmailField(source="graded_by.email", read_only=True, default="")

    class Meta:
        model = BusinessEmployeeAssignmentSubmission
        fields = [
            "id",
            "assignment",
            "assignment_title",
            "course_title",
            "max_marks",
            "employee",
            "employee_email",
            "employee_name",
            "submission_text",
            "attachment_url",
            "status",
            "score",
            "feedback",
            "submitted_at",
            "graded_at",
            "graded_by_email",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "assignment",
            "employee",
            "submitted_at",
            "graded_at",
            "graded_by_email",
            "created_at",
            "updated_at",
        ]


class BusinessEmployeeAssignmentSerializer(serializers.ModelSerializer):
    """Organization assignment record with assignee, deadline, and submission metrics."""

    course_title = serializers.CharField(source="course.title", read_only=True)
    course_category = serializers.CharField(source="course.category.name", read_only=True, default="")
    assignee_email = serializers.EmailField(source="assignee_user.email", read_only=True, default="")
    assignee_name = serializers.CharField(source="assignee_user.full_name", read_only=True, default="")
    team_name = serializers.CharField(source="assignee_team.name", read_only=True, default="")
    assigned_by_email = serializers.EmailField(source="assigned_by.email", read_only=True, default="")
    is_overdue = serializers.SerializerMethodField()
    overall_status = serializers.SerializerMethodField()
    submissions = BusinessEmployeeAssignmentSubmissionSerializer(many=True, read_only=True)

    class Meta:
        model = BusinessEmployeeAssignment
        fields = [
            "id",
            "organization",
            "course",
            "course_title",
            "course_category",
            "assignee_user",
            "assignee_email",
            "assignee_name",
            "assignee_team",
            "team_name",
            "assigned_by_email",
            "title",
            "description",
            "instructions",
            "max_marks",
            "due_date",
            "is_overdue",
            "overall_status",
            "submissions",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "organization", "assigned_by_email", "created_at", "updated_at"]

    def get_is_overdue(self, obj: BusinessEmployeeAssignment) -> bool:
        if not obj.due_date:
            return False
        today = timezone.localdate()
        if obj.due_date >= today:
            return False
        subs = list(obj.submissions.all())
        if not subs:
            return True
        return any(s.status == BusinessEmployeeAssignmentSubmission.Status.PENDING for s in subs)

    def get_overall_status(self, obj: BusinessEmployeeAssignment) -> str:
        subs = list(obj.submissions.all())
        if subs and all(s.status == BusinessEmployeeAssignmentSubmission.Status.GRADED for s in subs):
            return "graded"
        if subs and any(s.status == BusinessEmployeeAssignmentSubmission.Status.SUBMITTED for s in subs):
            return "submitted"
        if self.get_is_overdue(obj):
            return "overdue"
        return "pending"


class BusinessQuizAttemptSerializer(serializers.ModelSerializer):
    """Employee quiz attempt and score serializer."""

    employee_email = serializers.EmailField(source="employee.email", read_only=True)
    employee_name = serializers.CharField(source="employee.full_name", read_only=True, default="")
    quiz_title = serializers.CharField(source="quiz.title", read_only=True)
    course_title = serializers.CharField(source="quiz.course.title", read_only=True)

    class Meta:
        model = BusinessQuizAttempt
        fields = [
            "id",
            "quiz",
            "quiz_title",
            "course_title",
            "employee",
            "employee_email",
            "employee_name",
            "status",
            "score_pct",
            "passed",
            "completed_at",
            "created_at",
        ]
        read_only_fields = ["id", "quiz", "employee", "completed_at", "created_at"]


class BusinessQuizSerializer(serializers.ModelSerializer):
    """Organization quiz serializer with attempt metrics."""

    course_title = serializers.CharField(source="course.title", read_only=True)
    course_category = serializers.CharField(source="course.category.name", read_only=True, default="")
    questions_count = serializers.SerializerMethodField()
    attempts_count = serializers.SerializerMethodField()
    completed_count = serializers.SerializerMethodField()
    avg_score_pct = serializers.SerializerMethodField()
    attempts = BusinessQuizAttemptSerializer(many=True, read_only=True)

    class Meta:
        model = BusinessQuiz
        fields = [
            "id",
            "organization",
            "course",
            "course_title",
            "course_category",
            "title",
            "description",
            "passing_score_pct",
            "time_limit_minutes",
            "questions",
            "questions_count",
            "is_published",
            "attempts_count",
            "completed_count",
            "avg_score_pct",
            "attempts",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "organization", "created_at", "updated_at"]

    def get_questions_count(self, obj: BusinessQuiz) -> int:
        return len(obj.questions or [])

    def get_attempts_count(self, obj: BusinessQuiz) -> int:
        return obj.attempts.count()

    def get_completed_count(self, obj: BusinessQuiz) -> int:
        return obj.attempts.filter(status=BusinessQuizAttempt.Status.COMPLETED).count()

    def get_avg_score_pct(self, obj: BusinessQuiz) -> int | None:
        scores = list(
            obj.attempts.filter(
                status=BusinessQuizAttempt.Status.COMPLETED,
                score_pct__isnull=False,
            ).values_list("score_pct", flat=True)
        )
        if not scores:
            return None
        return round(sum(scores) / len(scores))


class OrganizationCustomLessonSerializer(serializers.ModelSerializer):
    """Lesson module inside a company-specific custom course."""

    class Meta:
        model = OrganizationCustomLesson
        fields = [
            "id",
            "custom_course",
            "title",
            "content_type",
            "resource_url",
            "content_body",
            "order_index",
            "duration_minutes",
            "created_at",
        ]
        read_only_fields = ["id", "custom_course", "created_at"]


class OrganizationCustomCourseSerializer(serializers.ModelSerializer):
    """Company-specific custom course with ordered lessons."""

    lessons = OrganizationCustomLessonSerializer(many=True, read_only=True)
    lessons_count = serializers.SerializerMethodField()
    created_by_email = serializers.EmailField(source="created_by.email", read_only=True, default="")

    class Meta:
        model = OrganizationCustomCourse
        fields = [
            "id",
            "organization",
            "created_by_email",
            "title",
            "description",
            "category",
            "level",
            "estimated_minutes",
            "is_published",
            "lessons_count",
            "lessons",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "organization", "created_by_email", "created_at", "updated_at"]

    def get_lessons_count(self, obj: OrganizationCustomCourse) -> int:
        return obj.lessons.count()


class BusinessNotificationSerializer(serializers.ModelSerializer):
    """In-workspace notification & reminder serializer."""

    recipient_email = serializers.EmailField(source="recipient.email", read_only=True)

    class Meta:
        model = BusinessNotification
        fields = [
            "id",
            "kind",
            "title",
            "message",
            "is_read",
            "recipient_email",
            "created_at",
        ]
        read_only_fields = ["id", "recipient_email", "created_at"]


class TeamSubscriptionSummarySerializer(serializers.ModelSerializer):
    """Read-only summary of an organization's Team Plan."""

    class Meta:
        model = TeamSubscription
        fields = (
            "id",
            "seat_count",
            "billing_interval",
            "agreed_amount",
            "currency",
            "status",
            "started_at",
            "current_period_end",
            "created_at",
        )
        read_only_fields = fields


class OrganizationRegistrationSerializer(serializers.ModelSerializer):
    """Register an organization and submit its Team Plan enquiry."""

    seat_count = serializers.IntegerField(
        min_value=2,
        max_value=50,
        write_only=True,
    )

    billing_interval = serializers.ChoiceField(
        choices=TeamSubscription.BillingInterval.choices,
        default=TeamSubscription.BillingInterval.YEARLY,
        write_only=True,
    )

    class Meta:
        model = Organization
        fields = (
            "id",
            "name",
            "work_email",
            "contact_name",
            "phone",
            "industry",
            "requirements",
            "seat_count",
            "billing_interval",
            "status",
            "created_at",
        )
        read_only_fields = (
            "id",
            "status",
            "created_at",
        )

    def validate_name(self, value):
        value = value.strip()

        if len(value) < 2:
            raise serializers.ValidationError(
                "Organization name must contain at least 2 characters."
            )

        return value

    def validate_work_email(self, value):
        return value.strip().lower()

    def validate_contact_name(self, value):
        value = value.strip()

        if len(value) < 2:
            raise serializers.ValidationError(
                "Contact name must contain at least 2 characters."
            )

        return value

    def validate_phone(self, value):
        value = value.strip()

        if len(value) < 7:
            raise serializers.ValidationError(
                "Please enter a valid contact phone number."
            )

        return value

    def validate_industry(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Industry is required."
            )

        return value

    def validate(self, attrs):
        request = self.context["request"]

        existing = Organization.objects.filter(
            owner=request.user,
            status__in=[
                Organization.Status.PENDING,
                Organization.Status.ACTIVE,
            ],
        ).exists()

        if existing:
            raise serializers.ValidationError({
                "organization": (
                    "You already have a pending or active organization "
                    "registration."
                )
            })

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        request = self.context["request"]

        seat_count = validated_data.pop("seat_count")
        billing_interval = validated_data.pop("billing_interval")

        organization = Organization.objects.create(
            owner=request.user,
            status=Organization.Status.PENDING,
            **validated_data,
        )

        # Register the existing learner account as the organization owner.
        OrganizationMembership.objects.create(
            organization=organization,
            user=request.user,
            email=request.user.email.strip().lower(),
            role=OrganizationMembership.Role.OWNER,
            status=OrganizationMembership.Status.ACTIVE,
            joined_at=timezone.now(),
        )

        # No amount is accepted from the frontend.
        # HRX must confirm the custom price separately.
        TeamSubscription.objects.create(
            organization=organization,
            seat_count=seat_count,
            billing_interval=billing_interval,
            agreed_amount=None,
            status=TeamSubscription.Status.PENDING_PRICING,
        )

        return organization


class OrganizationDetailSerializer(serializers.ModelSerializer):
    """Read-only organization information for its authenticated owner."""

    team_subscription = serializers.SerializerMethodField()
    member_count = serializers.SerializerMethodField()

    class Meta:
        model = Organization
        fields = (
            "id",
            "name",
            "work_email",
            "contact_name",
            "phone",
            "industry",
            "requirements",
            "status",
            "member_count",
            "team_subscription",
            "created_at",
        )
        read_only_fields = fields

    def get_team_subscription(self, obj):
        subscription = obj.team_subscriptions.first()

        if subscription is None:
            return None

        return TeamSubscriptionSummarySerializer(subscription).data

    def get_member_count(self, obj):
        return obj.memberships.filter(
            status=OrganizationMembership.Status.ACTIVE
        ).count()

class PendingTeamSubscriptionSerializer(serializers.ModelSerializer):
    """Display Team Plan registrations awaiting HRX pricing."""

    organization_name = serializers.CharField(
        source="organization.name",
        read_only=True,
    )

    organization_email = serializers.EmailField(
        source="organization.work_email",
        read_only=True,
    )

    contact_name = serializers.CharField(
        source="organization.contact_name",
        read_only=True,
    )

    owner_email = serializers.EmailField(
        source="organization.owner.email",
        read_only=True,
    )

    class Meta:
        model = TeamSubscription
        fields = (
            "id",
            "organization_name",
            "organization_email",
            "contact_name",
            "owner_email",
            "seat_count",
            "billing_interval",
            "currency",
            "status",
            "created_at",
        )
        read_only_fields = fields


class TeamSubscriptionPricingSerializer(serializers.Serializer):
    """Accept HRX-confirmed annual per-seat pricing."""

    price_per_seat = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=0.01,
    )

class TeamPlanPricingSerializer(serializers.ModelSerializer):
    """Public read-only Team Plan pricing."""

    class Meta:
        model = TeamPlanPricing
        fields = (
            "price_per_seat",
            "currency",
            "is_active",
        )
        read_only_fields = fields


class UpdateTeamPlanPricingSerializer(serializers.ModelSerializer):
    """Allow HRX Super Admin to update global Team Plan pricing."""

    class Meta:
        model = TeamPlanPricing
        fields = (
            "price_per_seat",
            "currency",
            "is_active",
        )

    def validate_price_per_seat(self, value):
        if value is not None and value <= 0:
            raise serializers.ValidationError(
                "Price per seat must be greater than zero."
            )
        return value

    def validate_currency(self, value):
        value = value.strip().upper()

        if not value:
            raise serializers.ValidationError(
                "Currency is required."
            )

        return value
class TeamSubscriptionPaymentSerializer(serializers.ModelSerializer):
    organization_name = serializers.CharField(
        source="team_subscription.organization.name",
        read_only=True,
    )

    submitted_by_email = serializers.EmailField(
        source="submitted_by.email",
        read_only=True,
    )

    class Meta:
        from .models import TeamSubscriptionPayment

        model = TeamSubscriptionPayment
        fields = [
            "id",
            "team_subscription",
            "organization_name",
            "submitted_by_email",
            "amount",
            "currency",
            "payment_method",
            "utr_number",
            "proof_image",
            "status",
            "reviewed_at",
            "rejection_reason",
            "created_at",
        ]
        read_only_fields = fields


class SubmitTeamSubscriptionPaymentSerializer(
    serializers.Serializer
):
    payment_method = serializers.ChoiceField(
        choices=["upi", "bank_transfer"],
    )

    utr_number = serializers.CharField(
        max_length=100,
        trim_whitespace=True,
    )

    proof_image = serializers.FileField()

    def validate_utr_number(self, value):
        from .models import TeamSubscriptionPayment

        if TeamSubscriptionPayment.objects.filter(
            utr_number__iexact=value
        ).exists():
            raise serializers.ValidationError(
                "This UTR number has already been submitted."
            )

        return value

    def validate_proof_image(self, value):
        allowed_extensions = (
            ".jpg",
            ".jpeg",
            ".png",
            ".webp",
            ".pdf",
        )

        if not value.name.lower().endswith(
            allowed_extensions
        ):
            raise serializers.ValidationError(
                "Upload JPG, JPEG, PNG, WEBP or PDF only."
            )

        if value.size > 5 * 1024 * 1024:
            raise serializers.ValidationError(
                "Payment proof must not exceed 5 MB."
            )

        return value


class RejectTeamSubscriptionPaymentSerializer(
    serializers.Serializer
):
    reason = serializers.CharField(
        max_length=1000,
        trim_whitespace=True,
    )
