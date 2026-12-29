"""Serializers for Instructor courses, curriculum, assessments, assignments, and reviews."""

from rest_framework import serializers

from .models import (
    Category,
    Course,
    CourseAnnouncement,
    CourseAssessment,
    CourseAssignment,
    CourseBundle,
    CourseEnrollment,
    CourseLecture,
    CourseQuestion,
    CourseReview,
    CourseSection,
    LectureResource,
)

class LectureResourceSerializer(serializers.ModelSerializer):
    class Meta:
        model = LectureResource
        fields = (
            "id",
            "lecture",
            "title",
            "resource_url",
            "order_index",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "lecture",
            "created_at",
            "updated_at",
        )


class CourseLectureSerializer(serializers.ModelSerializer):
    class Meta:
        model = CourseLecture
        fields = (
            "id",
            "section",
            "title",
            "lecture_type",
            "video_url",
            "duration_minutes",
            "resource_title",
            "resource_url",
            "content_summary",
            "is_free_preview",
            "order_index",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "section", "created_at", "updated_at")


class CourseSectionSerializer(serializers.ModelSerializer):
    lectures = CourseLectureSerializer(many=True, read_only=True)

    class Meta:
        model = CourseSection
        fields = (
            "id",
            "course",
            "title",
            "order_index",
            "lectures",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "course", "lectures", "created_at", "updated_at")


class CourseAssessmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = CourseAssessment
        fields = (
            "id",
            "course",
            "title",
            "description",
            "passing_score_pct",
            "time_limit_minutes",
            "questions",
            "is_published",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "course", "created_at", "updated_at")


class CourseAssignmentSerializer(serializers.ModelSerializer):
    class Meta:
        model = CourseAssignment
        fields = (
            "id",
            "course",
            "title",
            "description",
            "instructions",
            "max_marks",
            "due_days",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "course", "created_at", "updated_at")


class CourseEnrollmentSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True)

    class Meta:
        model = CourseEnrollment
        fields = (
            "id",
            "course",
            "course_title",
            "learner_name",
            "learner_email",
            "progress_pct",
            "amount_paid",
            "status",
            "created_at",
        )
        read_only_fields = fields


class CourseReviewSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True)

    class Meta:
        model = CourseReview
        fields = (
            "id",
            "course",
            "course_title",
            "reviewer_name",
            "rating",
            "comment",
            "created_at",
        )
        read_only_fields = fields


class CourseQuestionSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True)

    class Meta:
        model = CourseQuestion
        fields = (
            "id",
            "course",
            "course_title",
            "student_name",
            "student_email",
            "question_text",
            "instructor_reply",
            "replied_at",
            "status",
            "created_at",
        )
        read_only_fields = fields


class CourseAnnouncementSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(source="course.title", read_only=True)

    class Meta:
        model = CourseAnnouncement
        fields = (
            "id",
            "course",
            "course_title",
            "title",
            "body",
            "created_at",
        )
        read_only_fields = ("id", "course", "course_title", "created_at")


class CourseSerializer(serializers.ModelSerializer):
    instructor_name = serializers.SerializerMethodField()
    instructor_email = serializers.EmailField(source="instructor.email", read_only=True, allow_null=True)
    sections = CourseSectionSerializer(many=True, read_only=True)
    assessments = CourseAssessmentSerializer(many=True, read_only=True)
    assignments = CourseAssignmentSerializer(many=True, read_only=True)
    enrollments_count = serializers.SerializerMethodField()
    average_rating = serializers.SerializerMethodField()
    reviews_count = serializers.SerializerMethodField()
    

    class Meta:
        model = Course
        fields = (
            "id",
            "title",
            "subtitle",
            "description",
            "domain",
            "category",
            "level",
            "thumbnail_url",
            "price",
            "is_subscription_eligible",
            "market_availability",
            "visibility",
            "currency",
            "duration_label",
            "learning_outcomes",
            "status",
            "review_notes",
            "submitted_at",
            "reviewed_at",
            "published_at",
            "instructor_name",
            "instructor_email",
            "sections",
            "assessments",
            "assignments",
            "enrollments_count",
            "average_rating",
            "reviews_count",
            "created_at",
            "updated_at",
            
        )
        read_only_fields = (
            "id",
            "status",
            "review_notes",
            "submitted_at",
            "reviewed_at",
            "published_at",
            "instructor_name",
            "instructor_email",
            "sections",
            "assessments",
            "assignments",
            "enrollments_count",
            "average_rating",
            "reviews_count",
            "created_at",
            "updated_at",
        )

    def get_instructor_name(self, obj: Course) -> str:
        if obj.instructor is None:
            return "Platform Course"

        return obj.instructor.full_name or obj.instructor.email

    def get_enrollments_count(self, obj: Course) -> int:
        return obj.enrollments.exclude(status=CourseEnrollment.Status.CANCELLED).count()

    def get_reviews_count(self, obj: Course) -> int:
        return obj.reviews.count()

    def get_average_rating(self, obj: Course) -> float | None:
        ratings = list(obj.reviews.values_list("rating", flat=True))
        if not ratings:
            return None
        return round(sum(ratings) / len(ratings), 2)


class CategorySerializer(serializers.ModelSerializer):
    course_count = serializers.SerializerMethodField()

    class Meta:
        model = Category
        fields = (
            "id",
            "name",
            "slug",
            "description",
            "status",
            "course_count",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "course_count", "created_at", "updated_at")

    def get_course_count(self, obj: Category) -> int:
        return Course.objects.filter(category__iexact=obj.name).count()


class AdminEnrollmentSerializer(serializers.ModelSerializer):
    learner_id = serializers.SerializerMethodField()
    learner_status = serializers.SerializerMethodField()
    course_id = serializers.UUIDField(source="course.id", read_only=True)
    course_title = serializers.CharField(source="course.title", read_only=True)
    course_category = serializers.CharField(source="course.category", read_only=True)
    course_status = serializers.CharField(source="course.status", read_only=True)
    enrolled_at = serializers.DateTimeField(source="created_at", read_only=True)
    progress_percent = serializers.IntegerField(source="progress_pct", read_only=True)
    completed_at = serializers.SerializerMethodField()
    cancelled_at = serializers.SerializerMethodField()
    cancellation_reason = serializers.SerializerMethodField()

    class Meta:
        model = CourseEnrollment
        fields = (
            "id",
            "learner_id",
            "learner_name",
            "learner_email",
            "learner_status",
            "course_id",
            "course_title",
            "course_category",
            "course_status",
            "enrolled_at",
            "progress_percent",
            "status",
            "completed_at",
            "cancelled_at",
            "cancellation_reason",
            "updated_at",
        )
        read_only_fields = fields

    def get_learner_id(self, obj: CourseEnrollment) -> str:
        return str(obj.learner_id or "")

    def get_learner_status(self, obj: CourseEnrollment) -> str | None:
        if obj.learner_id and obj.learner:
            return "active" if obj.learner.is_active else "inactive"
        return "active"

    def get_completed_at(self, obj: CourseEnrollment):
        return obj.updated_at if obj.status == CourseEnrollment.Status.COMPLETED else None

    def get_cancelled_at(self, obj: CourseEnrollment):
        return obj.updated_at if obj.status == CourseEnrollment.Status.CANCELLED else None

    def get_cancellation_reason(self, obj: CourseEnrollment) -> str | None:
        return None


class CourseBundleSerializer(serializers.ModelSerializer):
    course_ids = serializers.PrimaryKeyRelatedField(
        source="courses",
        many=True,
        queryset=Course.objects.all(),
        required=False,
    )
    courses = serializers.SerializerMethodField()
    courses_count = serializers.SerializerMethodField()
    total_individual_price = serializers.SerializerMethodField()
    discount_percentage = serializers.SerializerMethodField()

    class Meta:
        model = CourseBundle
        fields = [
            "id",
            "title",
            "description",
            "thumbnail_url",
            "bundle_price",
            "status",
            "course_ids",
            "courses",
            "courses_count",
            "total_individual_price",
            "discount_percentage",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "id",
            "courses",
            "courses_count",
            "total_individual_price",
            "discount_percentage",
            "created_at",
            "updated_at",
        ]

    def get_courses(self, obj: CourseBundle) -> list[dict]:
        return [
            {
                "id": str(course.id),
                "title": course.title,
                "price": float(course.price),
                "thumbnail_url": course.thumbnail_url,
                "status": course.status,
            }
            for course in obj.courses.all()
        ]

    def get_courses_count(self, obj: CourseBundle) -> int:
        return obj.courses.count()

    def get_total_individual_price(self, obj: CourseBundle) -> float:
        return float(sum((course.price for course in obj.courses.all()), 0))

    def get_discount_percentage(self, obj: CourseBundle) -> int:
        total = float(sum((course.price for course in obj.courses.all()), 0))
        if total <= 0:
            return 0
        bundle_price = float(obj.bundle_price)
        if bundle_price >= total:
            return 0
        return round(((total - bundle_price) / total) * 100)
class PublicCourseCatalogSerializer(serializers.ModelSerializer):
    """
    Safe course information for the public Explore Courses catalogue.

    Does not expose lectures, video URLs, downloadable resources,
    assessment questions, assignments, or private course content.
    """

    instructor_name = serializers.SerializerMethodField()
    enrollments_count = serializers.SerializerMethodField()
    average_rating = serializers.SerializerMethodField()
    reviews_count = serializers.SerializerMethodField()

    class Meta:
        model = Course
        fields = (
            "id",
            "title",
            "subtitle",
            "description",
            "domain",
            "category",
            "level",
            "thumbnail_url",
            "price",
            "currency",
            "duration_label",
            "learning_outcomes",
            "is_subscription_eligible",
            "instructor_name",
            "enrollments_count",
            "average_rating",
            "reviews_count",
            "published_at",
            "status",
        )
        read_only_fields = fields

    def get_instructor_name(self, obj: Course) -> str:
        if obj.instructor is None:
            return "Platform Course"

        return obj.instructor.full_name or obj.instructor.email

    def get_enrollments_count(self, obj: Course) -> int:
        return obj.enrollments.exclude(
            status=CourseEnrollment.Status.CANCELLED
        ).count()

    def get_reviews_count(self, obj: Course) -> int:
        return obj.reviews.count()

    def get_average_rating(self, obj: Course) -> float | None:
        ratings = list(obj.reviews.values_list("rating", flat=True))
        if not ratings:
            return None
        return round(sum(ratings) / len(ratings), 2)
