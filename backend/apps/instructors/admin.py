from django.contrib import admin

from .models import InstructorApplication, InstructorProfile


@admin.register(InstructorApplication)
class InstructorApplicationAdmin(admin.ModelAdmin):
    list_display = ("email", "full_name", "area_of_expertise", "status", "created_at")
    list_filter = ("status",)
    search_fields = ("email", "full_name", "area_of_expertise")


@admin.register(InstructorProfile)
class InstructorProfileAdmin(admin.ModelAdmin):
    list_display = ("user", "area_of_expertise", "status", "can_publish_directly", "approved_at")
    list_filter = ("status", "can_publish_directly")
    search_fields = ("user__email", "area_of_expertise")
