from rest_framework import serializers

from .models import (
    Subscription,
    SubscriptionPlan,
    SubscriptionPayment,
    SubscriptionPaymentSettings,
)


class SubscriptionPlanSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubscriptionPlan
        fields = (
            "id",
            "name",
            "description",
            "billing_interval",
            "price",
            "currency",
            "features",
        )
        read_only_fields = fields


class SubscriptionSerializer(serializers.ModelSerializer):
    plan = SubscriptionPlanSerializer(read_only=True)

    class Meta:
        model = Subscription
        fields = (
            "id",
            "plan",
            "status",
            "started_at",
            "current_period_start",
            "current_period_end",
            "cancel_at_period_end",
            "cancelled_at",
            "created_at",
        )
        read_only_fields = fields


class SubmitSubscriptionPaymentSerializer(serializers.Serializer):
    plan_id = serializers.UUIDField()
    payment_method = serializers.ChoiceField(
        choices=SubscriptionPayment.Method.choices
    )
    utr_number = serializers.CharField(max_length=100)
    proof_image = serializers.FileField()

    def validate_plan_id(self, value):
        if not SubscriptionPlan.objects.filter(
            id=value,
            is_active=True,
        ).exists():
            raise serializers.ValidationError(
                "The selected subscription plan is unavailable."
            )
        return value

    def validate_utr_number(self, value):
        value = value.strip()

        if not value:
            raise serializers.ValidationError(
                "Transaction reference number is required."
            )

        if SubscriptionPayment.objects.filter(
            utr_number__iexact=value
        ).exists():
            raise serializers.ValidationError(
                "This transaction reference has already been submitted."
            )

        return value

    def validate_proof_image(self, value):
        allowed_extensions = (".jpg", ".jpeg", ".png", ".webp", ".pdf")

        if not value.name.lower().endswith(allowed_extensions):
            raise serializers.ValidationError(
                "Upload a JPG, JPEG, PNG, WEBP or PDF file."
            )

        if value.size > 5 * 1024 * 1024:
            raise serializers.ValidationError(
                "Payment proof must not exceed 5 MB."
            )

        return value


class SubscriptionPaymentSerializer(serializers.ModelSerializer):
    plan = SubscriptionPlanSerializer(read_only=True)
    learner_email = serializers.EmailField(
        source="learner.email",
        read_only=True,
    )
    proof_image_url = serializers.SerializerMethodField()

    class Meta:
        model = SubscriptionPayment
        fields = (
            "id",
            "learner_email",
            "plan",
            "amount",
            "currency",
            "payment_method",
            "utr_number",
            "proof_image",
            "proof_image_url",
            "status",
            "reviewed_at",
            "rejection_reason",
            "created_at",
        )
        read_only_fields = fields

    def get_proof_image_url(self, obj):
        if not obj.proof_image:
            return None

        request = self.context.get("request")
        url = obj.proof_image.url

        return request.build_absolute_uri(url) if request else url


class SubscriptionPaymentSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubscriptionPaymentSettings
        fields = (
            "upi_id",
            "account_holder_name",
            "bank_name",
            "account_number",
            "ifsc_code",
            "branch_name",
            "instructions",
        )
        read_only_fields = fields


class RejectSubscriptionPaymentSerializer(serializers.Serializer):
    reason = serializers.CharField(
        max_length=1000,
        allow_blank=False,
        trim_whitespace=True,
    )

class AdminSubscriptionPaymentSettingsSerializer(serializers.ModelSerializer):
    class Meta:
        model = SubscriptionPaymentSettings
        fields = (
            "upi_id",
            "account_holder_name",
            "bank_name",
            "account_number",
            "ifsc_code",
            "branch_name",
            "instructions",
            "is_active",
        )
