from django.contrib import admin

from .models import (
    Course,
    CourseAnnouncement,
    CourseAssessment,
    CourseAssignment,
    CourseCertificate,
    CourseEnrollment,
    CourseLecture,
    CourseQuestion,
    CourseReview,
    CourseSection,
    LearningActivityEvent,
)

admin.site.register(Course)
admin.site.register(CourseSection)
admin.site.register(CourseLecture)
admin.site.register(CourseAssessment)
admin.site.register(CourseAssignment)
admin.site.register(CourseCertificate)
admin.site.register(CourseEnrollment)
admin.site.register(CourseReview)
admin.site.register(CourseQuestion)
admin.site.register(CourseAnnouncement)
admin.site.register(LearningActivityEvent)
