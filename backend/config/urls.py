"""Root URL configuration for the Enterprise LMS Super Admin Portal."""

from django.contrib import admin
from django.urls import include, path

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include("apps.core.urls")),
    path("api/v1/auth/", include("apps.accounts.urls")),
    path("api/v1/learner/auth/", include("apps.accounts.learner_urls")),
    path("api/v1/organizations/", include("apps.organizations.urls")),
    path("api/v1/audit/", include("apps.audit.urls")),
]
