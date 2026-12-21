from django.db import transaction
from django.shortcuts import get_object_or_404

from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.permissions import IsLearner, IsSuperAdmin
from apps.courses.models import Course
from apps.enrollments.models import Enrollment
from apps.enrollments.serializers import EnrollmentSerializer


class EnrollmentListCreateView(generics.ListCreateAPIView):
    serializer_class = EnrollmentSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        user = self.request.user

        if getattr(user, "is_super_admin", False):
            return Enrollment.objects.select_related(
                "learner", "course", "course__category"
            ).all()

        if getattr(user, "has_learner_access", False):
            return Enrollment.objects.select_related(
                "learner", "course", "course__category"
            ).filter(learner=user)

        return Enrollment.objects.none()

    def create(self, request, *args, **kwargs):
        if not getattr(request.user, "has_learner_access", False):
            raise PermissionDenied("Learner access is required.")

        course_id = request.data.get("course_id")
        if not course_id:
            raise ValidationError({"course_id": "Course ID is required."})

        course = get_object_or_404(
            Course,
            id=course_id,
            status=Course.Status.PUBLISHED,
        )

        if course.price > 0:
            raise ValidationError(
                "Paid courses require successful payment verification."
            )

        with transaction.atomic():
            enrollment, created = Enrollment.objects.get_or_create(
                learner=request.user,
                course=course,
                defaults={"status": Enrollment.Status.ACTIVE},
            )

        if not created:
            raise ValidationError("You are already enrolled in this course.")

        return Response(
            self.get_serializer(enrollment).data,
            status=status.HTTP_201_CREATED,
        )


class EnrollmentDetailView(generics.RetrieveAPIView):
    serializer_class = EnrollmentSerializer
    permission_classes = [IsAuthenticated]
    lookup_field = "id"

    def get_queryset(self):
        user = self.request.user

        queryset = Enrollment.objects.select_related(
            "learner", "course", "course__category"
        )

        if getattr(user, "is_super_admin", False):
            return queryset

        if getattr(user, "has_learner_access", False):
            return queryset.filter(learner=user)

        return queryset.none()