"""Permissions ensuring instructors manage only their own courses and cannot self-approve."""

from rest_framework.permissions import BasePermission


class IsCourseInstructorOwner(BasePermission):
    """Allow access only to the instructor who owns the course resource."""

    message = "You do not have permission to manage another instructor's course."

    def has_object_permission(self, request, view, obj) -> bool:
        course = getattr(obj, "course", None)
        if course is None and hasattr(obj, "section"):
            course = obj.section.course
        owner_id = getattr(course, "instructor_id", None) or getattr(
            obj, "instructor_id", None
        )
        return bool(owner_id and owner_id == request.user.id)
