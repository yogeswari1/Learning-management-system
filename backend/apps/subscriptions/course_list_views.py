from django.shortcuts import get_object_or_404

from rest_framework import serializers, status
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsLearner
from apps.lms.models import Course, CourseList, CourseListItem

from .views import get_learner_course_access


def serialize_course_list(course_list):
    items = course_list.items.select_related("course")

    return {
        "id": str(course_list.id),
        "name": course_list.name,
        "description": course_list.description,
        "course_count": items.count(),
        "created_at": course_list.created_at,
        "courses": [
            {
                "id": str(item.course.id),
                "title": item.course.title,
            }
            for item in items
        ],
    }


class CourseListCollectionView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request):
        lists = CourseList.objects.filter(learner=request.user)

        return Response({
            "lists": [serialize_course_list(item) for item in lists]
        })

    def post(self, request):
        name = serializers.CharField(max_length=100)
        description = serializers.CharField(
            required=False,
            allow_blank=True,
            default="",
        )

        clean_name = name.run_validation(request.data.get("name"))
        clean_description = description.run_validation(
            request.data.get("description", "")
        )

        course_list = CourseList.objects.create(
            learner=request.user,
            name=clean_name,
            description=clean_description,
        )

        return Response(
            serialize_course_list(course_list),
            status=status.HTTP_201_CREATED,
        )


class CourseListDetailView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get_list(self, request, list_id):
        return get_object_or_404(
            CourseList,
            id=list_id,
            learner=request.user,
        )

    def get(self, request, list_id):
        course_list = self.get_list(request, list_id)
        return Response(serialize_course_list(course_list))

    def patch(self, request, list_id):
        course_list = self.get_list(request, list_id)

        if "name" in request.data:
            course_list.name = serializers.CharField(
                max_length=100
            ).run_validation(request.data["name"])

        if "description" in request.data:
            course_list.description = serializers.CharField(
                allow_blank=True
            ).run_validation(request.data["description"])

        course_list.save()

        return Response(serialize_course_list(course_list))

    def delete(self, request, list_id):
        course_list = self.get_list(request, list_id)
        course_list.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)


class CourseListItemView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get_list(self, request, list_id):
        return get_object_or_404(
            CourseList,
            id=list_id,
            learner=request.user,
        )

    def post(self, request, list_id):
        course_list = self.get_list(request, list_id)

        course_id = serializers.UUIDField().run_validation(
            request.data.get("course_id")
        )

        course = get_object_or_404(
            Course,
            id=course_id,
            status=Course.Status.PUBLISHED,
        )

        has_full_access, _, _ = get_learner_course_access(
            request.user,
            course,
        )

        if not has_full_access:
            return Response(
                {"detail": "Course enrollment is required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        _, created = CourseListItem.objects.get_or_create(
            course_list=course_list,
            course=course,
        )

        return Response(
            serialize_course_list(course_list),
            status=(
                status.HTTP_201_CREATED
                if created
                else status.HTTP_200_OK
            ),
        )

    def delete(self, request, list_id, course_id):
        course_list = self.get_list(request, list_id)

        item = get_object_or_404(
            CourseListItem,
            course_list=course_list,
            course_id=course_id,
        )

        item.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)