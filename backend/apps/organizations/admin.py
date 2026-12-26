"""Django admin registrations for Organizations & Business Learning models."""

from django.contrib import admin

from .models import (
    BusinessActivityLog,
    BusinessCourseAssignment,
    BusinessDemoRequest,
    Department,
    LearningPath,
    LearningPathAssignment,
    LearningPathCourse,
    Organization,
    OrganizationInvitation,
    OrganizationMembership,
    Team,
)


@admin.register(Organization)
class OrganizationAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "industry", "seat_limit", "status", "created_at")
    list_filter = ("status", "industry")
    search_fields = ("name", "slug", "contact_email")


@admin.register(Department)
class DepartmentAdmin(admin.ModelAdmin):
    list_display = ("name", "organization", "head_email")
    search_fields = ("name", "organization__name")


@admin.register(Team)
class TeamAdmin(admin.ModelAdmin):
    list_display = ("name", "organization", "department", "lead_email")
    search_fields = ("name", "organization__name")


@admin.register(OrganizationMembership)
class OrganizationMembershipAdmin(admin.ModelAdmin):
    list_display = ("user", "organization", "role", "department", "team", "is_active")
    list_filter = ("role", "is_active")
    search_fields = ("user__email", "organization__name")


@admin.register(OrganizationInvitation)
class OrganizationInvitationAdmin(admin.ModelAdmin):
    list_display = ("email", "organization", "role", "status", "expires_at")
    list_filter = ("status", "role")
    search_fields = ("email", "organization__name")


@admin.register(BusinessCourseAssignment)
class BusinessCourseAssignmentAdmin(admin.ModelAdmin):
    list_display = ("course", "organization", "assignee_user", "assignee_team", "due_date")


@admin.register(LearningPath)
class LearningPathAdmin(admin.ModelAdmin):
    list_display = ("title", "organization", "level", "is_published", "created_at")
    list_filter = ("is_published", "level")


@admin.register(LearningPathCourse)
class LearningPathCourseAdmin(admin.ModelAdmin):
    list_display = ("learning_path", "course", "order_index", "is_required")


@admin.register(LearningPathAssignment)
class LearningPathAssignmentAdmin(admin.ModelAdmin):
    list_display = ("learning_path", "organization", "assignee_user", "assignee_team", "due_date")


@admin.register(BusinessActivityLog)
class BusinessActivityLogAdmin(admin.ModelAdmin):
    list_display = ("organization", "actor", "action", "learning_minutes", "created_at")


@admin.register(BusinessDemoRequest)
class BusinessDemoRequestAdmin(admin.ModelAdmin):
    list_display = ("company_name", "full_name", "work_email", "status", "created_at")
