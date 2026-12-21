from rest_framework import serializers

from apps.categories.models import Category

from .models import Course


class CourseSerializer(serializers.ModelSerializer):
    category_id = serializers.UUIDField(write_only=True, required=False)
    category = serializers.CharField(source="category.name", read_only=True)
    thumbnail_url = serializers.SerializerMethodField()
    instructor_name = serializers.CharField(
        source="instructor.full_name",
        read_only=True,
        default="",
    )

    class Meta:
        model = Course
        fields = [
            "id",
            "title",
            "description",
            "category",
            "category_id",
            "thumbnail",
            "thumbnail_url",
            "instructor_name",
            "price",
            "currency",
            "duration_minutes",
            "status",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["id", "created_at", "updated_at"]

    def get_thumbnail_url(self, obj):
        if not obj.thumbnail:
            return None

        request = self.context.get("request")
        url = obj.thumbnail.url

        return request.build_absolute_uri(url) if request else url

    def validate_price(self, value):
        if value < 0:
            raise serializers.ValidationError("Price cannot be negative.")
        return value

    def validate_category_id(self, value):
        if not Category.objects.filter(id=value).exists():
            raise serializers.ValidationError("Invalid category.")
        return value

    def create(self, validated_data):
        category_id = validated_data.pop("category_id", None)

        if not category_id:
            raise serializers.ValidationError({
                "category_id": "Category is required."
            })

        validated_data["category_id"] = category_id
        return super().create(validated_data)

    def update(self, instance, validated_data):
        category_id = validated_data.pop("category_id", None)

        if category_id:
            validated_data["category_id"] = category_id

        return super().update(instance, validated_data)