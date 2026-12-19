"""Serializers for Instructor onboarding applications and profiles."""

from django.db import IntegrityError
from rest_framework import serializers

from .models import InstructorApplication, InstructorProfile


class InstructorApplicationCreateSerializer(serializers.ModelSerializer):
    """Validate and submit a Learner's Instructor onboarding application."""

    class Meta:
        model = InstructorApplication
        fields = (
            "full_name",
            "email",
            "area_of_expertise",
            "professional_experience",
            "teaching_experience",
            "biography",
            "portfolio_url",
            "profile_photo_name",
            "resume_file_name",
        )

    def validate_full_name(self, value: str) -> str:
        trimmed = value.strip()
        if len(trimmed) < 2:
            raise serializers.ValidationError("Full name must be at least 2 characters.")
        return trimmed

    def validate_area_of_expertise(self, value: str) -> str:
        trimmed = value.strip()
        if len(trimmed) < 2:
            raise serializers.ValidationError("Area of expertise is required.")
        return trimmed

    def validate_biography(self, value: str) -> str:
        trimmed = value.strip()
        if len(trimmed) < 20:
            raise serializers.ValidationError(
                "Short biography must be at least 20 characters."
            )
        return trimmed

    def validate(self, attrs: dict) -> dict:
        user = self.context["request"].user
        existing_profile = getattr(user, "instructor_profile", None)
        if existing_profile is not None:
            if existing_profile.status == InstructorProfile.Status.ACTIVE:
                raise serializers.ValidationError(
                    "Your account is already approved as an HRX Instructor."
                )
            if existing_profile.status == InstructorProfile.Status.SUSPENDED:
                raise serializers.ValidationError(
                    "Your instructor profile is currently suspended. Contact a Super Admin."
                )

        if InstructorApplication.objects.filter(
            applicant=user, status=InstructorApplication.Status.PENDING
        ).exists():
            raise serializers.ValidationError(
                "You already have a pending instructor application under review."
            )
        return attrs

    def create(self, validated_data: dict) -> InstructorApplication:
        user = self.context["request"].user
        try:
            return InstructorApplication.objects.create(
                applicant=user,
                email=validated_data.get("email", user.email).strip().lower(),
                full_name=validated_data["full_name"],
                area_of_expertise=validated_data["area_of_expertise"],
                professional_experience=validated_data["professional_experience"].strip(),
                teaching_experience=validated_data["teaching_experience"].strip(),
                biography=validated_data["biography"],
                portfolio_url=validated_data.get("portfolio_url", "").strip(),
                profile_photo_name=validated_data.get("profile_photo_name", "").strip(),
                resume_file_name=validated_data.get("resume_file_name", "").strip(),
                status=InstructorApplication.Status.PENDING,
            )
        except IntegrityError as exc:
            raise serializers.ValidationError(
                "A pending instructor application already exists for your account."
            ) from exc


class InstructorApplicationSerializer(serializers.ModelSerializer):
    """Read-only serializer for Instructor onboarding applications."""

    applicant_id = serializers.UUIDField(source="applicant.id", read_only=True)
    applicant_email = serializers.EmailField(source="applicant.email", read_only=True)
    reviewed_by_email = serializers.SerializerMethodField()

    class Meta:
        model = InstructorApplication
        fields = (
            "id",
            "applicant_id",
            "applicant_email",
            "full_name",
            "email",
            "area_of_expertise",
            "professional_experience",
            "teaching_experience",
            "biography",
            "portfolio_url",
            "profile_photo_name",
            "resume_file_name",
            "status",
            "rejection_reason",
            "reviewed_by_email",
            "reviewed_at",
            "created_at",
            "updated_at",
        )
        read_only_fields = fields

    def get_reviewed_by_email(self, obj: InstructorApplication) -> str | None:
        return obj.reviewed_by.email if obj.reviewed_by else None


class InstructorProfileSerializer(serializers.ModelSerializer):
    """Serializer for approved instructor profile and payout configuration."""

    user_id = serializers.UUIDField(source="user.id", read_only=True)
    email = serializers.EmailField(source="user.email", read_only=True)
    full_name = serializers.CharField(source="user.full_name", read_only=True)

    class Meta:
        model = InstructorProfile
        fields = (
            "id",
            "user_id",
            "email",
            "full_name",
            "status",
            "headline",
            "area_of_expertise",
            "professional_experience",
            "teaching_experience",
            "biography",
            "portfolio_url",
            "payout_method",
            "payout_account_label",
            "payout_currency",
            "can_publish_directly",
            "approved_at",
            "status_reason",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "user_id",
            "email",
            "full_name",
            "status",
            "can_publish_directly",
            "approved_at",
            "status_reason",
            "created_at",
            "updated_at",
        )
