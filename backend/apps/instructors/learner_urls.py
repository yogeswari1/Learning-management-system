from django.urls import path

from .views import LearnerInstructorOnboardingView

app_name = "learner_instructors"

urlpatterns = [
    path("", LearnerInstructorOnboardingView.as_view(), name="onboarding"),
]
