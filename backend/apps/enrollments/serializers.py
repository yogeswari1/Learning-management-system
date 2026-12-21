from rest_framework import serializers

from apps.enrollments.models import Enrollment


class EnrollmentSerializer(serializers.ModelSerializer):
    learner_id = serializers.UUIDField(source="learner.id", read_only=True)
    learner_name = serializers.CharField(
        source="learner.full_name", read_only=True
    )
    learner_email = serializers.EmailField(
        source="learner.email", read_only=True
    )

    course_id = serializers.UUIDField(source="course.id", read_only=True)
    course_title = serializers.CharField(
        source="course.title", read_only=True
    )
    course_category = serializers.CharField(
        source="course.category.name", read_only=True
    )
    course_status = serializers.CharField(
        source="course.status", read_only=True
    )

    enrolled_at = serializers.DateTimeField(
        source="created_at", read_only=True
    )

    class Meta:
        model = Enrollment
        fields = [
            "id",
            "learner_id",
            "learner_name",
            "learner_email",
            "course_id",
            "course_title",
            "course_category",
            "course_status",
            "status",
            "enrolled_at",
            "progress_percent",
            "completed_at",
            "cancelled_at",
            "cancellation_reason",
            "updated_at",
        ]
        read_only_fields = fields