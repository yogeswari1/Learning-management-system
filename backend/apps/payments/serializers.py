
from rest_framework import serializers

from apps.payments.models import Payment


class PaymentSerializer(serializers.ModelSerializer):
    course_title = serializers.CharField(
        source="course.title",
        read_only=True,
    )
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
            "course_title",
            "enrollment",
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
