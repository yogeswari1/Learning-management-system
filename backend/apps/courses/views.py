from rest_framework import generics, permissions, parsers
from rest_framework.exceptions import PermissionDenied

from apps.accounts.permissions import IsSuperAdmin

from .models import Course
from .serializers import CourseSerializer


class CourseListCreateView(generics.ListCreateAPIView):
    serializer_class = CourseSerializer
    parser_classes = [
        parsers.JSONParser,
        parsers.MultiPartParser,
        parsers.FormParser,
    ]

    def get_queryset(self):
        queryset = Course.objects.select_related(
            "category", "instructor"
        )

        user = self.request.user
        is_admin = (
            user.is_authenticated
            and getattr(user, "has_portal_access", False)
        )

        if not is_admin:
            queryset = queryset.filter(status=Course.Status.PUBLISHED)

        search = self.request.query_params.get("search")
        if search:
            queryset = queryset.filter(title__icontains=search)

        category_id = self.request.query_params.get("category")
        if category_id:
            queryset = queryset.filter(category_id=category_id)

        status_filter = self.request.query_params.get("status")
        if is_admin and status_filter:
            queryset = queryset.filter(status=status_filter)

        return queryset

    def get_permissions(self):
        if self.request.method == "GET":
            return [permissions.AllowAny()]
        return [IsSuperAdmin()]


class CourseDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CourseSerializer
    parser_classes = [
        parsers.JSONParser,
        parsers.MultiPartParser,
        parsers.FormParser,
    ]
    lookup_field = "id"

    def get_queryset(self):
        queryset = Course.objects.select_related("category", "instructor")

        user = self.request.user
        is_admin = (
            user.is_authenticated
            and getattr(user, "has_portal_access", False)
        )

        if not is_admin:
            queryset = queryset.filter(status=Course.Status.PUBLISHED)

        return queryset

    def get_permissions(self):
        if self.request.method in ["GET", "HEAD", "OPTIONS"]:
            return [permissions.AllowAny()]
        return [IsSuperAdmin()]

    def perform_destroy(self, instance):
        if instance.status != Course.Status.DRAFT:
            raise PermissionDenied(
                "Only draft courses can be deleted. Archive published courses instead."
            )
        instance.delete()