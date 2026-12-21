from django.db.models import Count
from rest_framework import generics
from rest_framework.permissions import AllowAny

from apps.accounts.permissions import IsSuperAdmin

from .models import Category
from .serializers import CategorySerializer


class CategoryListCreateView(generics.ListCreateAPIView):
    serializer_class = CategorySerializer

    def get_queryset(self):
        queryset = Category.objects.annotate(
            course_count=Count("courses")
        )

        user = self.request.user

        if not (user.is_authenticated and getattr(user, "has_portal_access", False)):
            queryset = queryset.filter(status=Category.Status.ACTIVE)

        search = self.request.query_params.get("search")
        if search:
            queryset = queryset.filter(name__icontains=search)

        status_filter = self.request.query_params.get("status")
        if status_filter in ["active", "inactive"]:
            queryset = queryset.filter(status=status_filter)

        return queryset

    def get_permissions(self):
        if self.request.method == "GET":
            return [AllowAny()]
        return [IsSuperAdmin()]


class CategoryDetailView(generics.RetrieveUpdateDestroyAPIView):
    serializer_class = CategorySerializer
    queryset = Category.objects.annotate(course_count=Count("courses"))
    permission_classes = [IsSuperAdmin]
    lookup_field = "id"