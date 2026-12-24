
from rest_framework import serializers

from apps.payments.models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    course_type = serializers.SerializerMethodField()
    course_id = serializers.SerializerMethodField()
    course_title = serializers.SerializerMethodField()
    learner_email = serializers.EmailField(
        source="learner.email",
        read_only=True,
    )
    reviewer_email = serializers.EmailField(
        source="reviewed_by.email",
        read_only=True,
        allow_null=True,
    )

    class Meta:
        model = Payment
        fields = [
            "id",
            "learner",
            "learner_email",
            "course",
            "lms_course",
            "course_type",
            "course_id",
            "course_title",
            "enrollment",
            "lms_enrollment",
            "amount",
            "currency",
            "payment_method",
            "utr_number",
            "proof_image",
            "status",
            "reviewed_by",
            "reviewer_email",
            "reviewed_at",
            "rejection_reason",
            "created_at",
        ]
        read_only_fields = fields

    def get_course_type(self, obj: Payment) -> str:
        return obj.course_type

    def get_course_id(self, obj: Payment) -> str | None:
        if obj.lms_course_id:
            return str(obj.lms_course_id)
        if obj.course_id:
            return str(obj.course_id)
        return None

    def get_course_title(self, obj: Payment) -> str:
        if obj.lms_course_id and obj.lms_course:
            return obj.lms_course.title
        if obj.course_id and obj.course:
            return obj.course.title
        return ""
