"""Serializers for Team Plan organization registration and subscriptions."""

from django.db import transaction
from django.utils import timezone
from rest_framework import serializers

from .models import (
    Organization,
    OrganizationMembership,
    TeamPlanPricing,
    TeamSubscription,
)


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
