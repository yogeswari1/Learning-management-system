from django.contrib import admin

from .models import (
    Course,
    CourseAnnouncement,
    CourseAssessment,
    CourseAssignment,
    CourseEnrollment,
    CourseLecture,
    CourseQuestion,
    CourseReview,
    CourseSection,
)

admin.site.register(Course)
admin.site.register(CourseSection)
admin.site.register(CourseLecture)
admin.site.register(CourseAssessment)
admin.site.register(CourseAssignment)
admin.site.register(CourseEnrollment)
admin.site.register(CourseReview)
admin.site.register(CourseQuestion)
admin.site.register(CourseAnnouncement)
