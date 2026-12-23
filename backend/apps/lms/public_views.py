"""Public read-only LMS course views safe for unauthenticated visitors."""

from django.shortcuts import get_object_or_404
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import Course
from .serializers import PublicCourseCatalogSerializer


class PublicPublishedLMSCourseDetailView(APIView):
    """Public read-only detail endpoint for a single published LMS course.

    Does not expose unpublished courses, lectures, video URLs, resources,
    assessment questions, assignments, or private course materials.
    """

    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request: Request, course_id: str) -> Response:
        course = get_object_or_404(
            Course.objects.filter(status=Course.Status.PUBLISHED)
            .select_related("instructor")
            .prefetch_related("reviews", "enrollments"),
            id=course_id,
        )

        serializer = PublicCourseCatalogSerializer(
            course,
            context={"request": request},
        )
        return Response(serializer.data, status=status.HTTP_200_OK)
