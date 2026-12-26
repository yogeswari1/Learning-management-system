"""Root URL configuration for the Enterprise LMS."""

from django.contrib import admin
from django.urls import include, path
from django.conf import settings
from django.conf.urls.static import static

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("apps.core.urls")),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/learner/auth/", include("apps.accounts.learner_urls")),
    path(
        "api/v1/learner/instructor-onboarding/",
        include("apps.instructors.learner_urls"),
    ),
    path("api/v1/instructor/auth/", include("apps.accounts.instructor_urls")),
    path("api/v1/instructor/", include("apps.lms.instructor_urls")),
    path("api/v1/admin/instructors/", include("apps.instructors.admin_urls")),
    path("api/v1/admin/course-reviews/", include("apps.lms.admin_urls")),
    path(
        "api/v1/admin/lms/",
        include(("apps.lms.superadmin_urls", "superadmin_lms"), namespace="admin_lms"),
    ),
    path("api/v1/public/lms/", include("apps.lms.public_urls")),
    path("api/v1/organizations/", include("apps.organizations.urls")),
    path("api/v1/audit/", include("apps.audit.urls")),
    path("api/v1/categories/", include("apps.categories.urls")),
    path("api/v1/courses/", include("apps.courses.urls")),
    path("api/v1/enrollments/", include("apps.enrollments.urls")),
    path("api/v1/payments/", include("apps.payments.urls")),
    path("api/v1/", include("apps.lms.superadmin_urls")),
    path("api/v1/subscriptions/", include("apps.subscriptions.urls")),
    path("api/v1/coding-exercises/", include("apps.coding_exercises.urls")),
]

if settings.DEBUG:
    urlpatterns += static(
        settings.MEDIA_URL,
        document_root=settings.MEDIA_ROOT,
    )
