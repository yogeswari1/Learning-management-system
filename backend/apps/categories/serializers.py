from rest_framework import serializers

from .models import Category


class CategorySerializer(serializers.ModelSerializer):
    course_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Category
        fields = [
            "id",
            "name",
            "slug",
            "description",
            "course_count",
            "status",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at", "course_count"]
        extra_kwargs = {"slug": {"required": False}}

    def validate_name(self, value):
        return value.strip()

    def validate_slug(self, value):
        value = value.strip().lower()
        if not value:
            raise serializers.ValidationError("Slug cannot be empty.")
        return value
