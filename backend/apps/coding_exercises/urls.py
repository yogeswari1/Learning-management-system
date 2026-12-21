"""URL routes for Coding Exercises (Super Admin & Learner endpoints)."""

from django.urls import path

from .views import (
    AdminCourseMappingDetailView,
    AdminCourseMappingListCreateView,
    AdminEnrollmentAccessView,
    AdminExerciseDetailView,
    AdminExerciseListCreateView,
    AdminExerciseTestCaseListCreateView,
    AdminSubmissionListView,
    AdminTestCaseDetailView,
    LearnerCourseEnrollView,
    LearnerCourseExerciseDetailView,
    LearnerCourseExercisesListView,
    LearnerRunCodeView,
    LearnerRunTestsView,
    LearnerSubmissionHistoryView,
    LearnerSubmitSolutionView,
)

app_name = "coding_exercises"

urlpatterns = [
    # Super Admin Management
    path("admin/exercises/", AdminExerciseListCreateView.as_view(), name="admin-exercise-list"),
    path(
        "admin/exercises/<uuid:exercise_id>/",
        AdminExerciseDetailView.as_view(),
        name="admin-exercise-detail",
    ),
    path(
        "admin/exercises/<uuid:exercise_id>/test-cases/",
        AdminExerciseTestCaseListCreateView.as_view(),
        name="admin-test-case-list",
    ),
    path(
        "admin/test-cases/<uuid:test_case_id>/",
        AdminTestCaseDetailView.as_view(),
        name="admin-test-case-detail",
    ),
    path(
        "admin/mappings/",
        AdminCourseMappingListCreateView.as_view(),
        name="admin-mapping-list",
    ),
    path(
        "admin/mappings/<uuid:mapping_id>/",
        AdminCourseMappingDetailView.as_view(),
        name="admin-mapping-detail",
    ),
    path(
        "admin/submissions/",
        AdminSubmissionListView.as_view(),
        name="admin-submission-list",
    ),
    path(
        "admin/enrollments/",
        AdminEnrollmentAccessView.as_view(),
        name="admin-enrollment-access",
    ),
    # Learner Course Player & Execution
    path(
        "learner/courses/<str:course_id>/enroll/",
        LearnerCourseEnrollView.as_view(),
        name="learner-course-enroll",
    ),
    path(
        "learner/courses/<str:course_id>/exercises/",
        LearnerCourseExercisesListView.as_view(),
        name="learner-course-exercises",
    ),
    path(
        "learner/courses/<str:course_id>/exercises/<uuid:exercise_id>/",
        LearnerCourseExerciseDetailView.as_view(),
        name="learner-course-exercise-detail",
    ),
    path(
        "learner/courses/<str:course_id>/exercises/<uuid:exercise_id>/run/",
        LearnerRunCodeView.as_view(),
        name="learner-run-code",
    ),
    path(
        "learner/courses/<str:course_id>/exercises/<uuid:exercise_id>/test/",
        LearnerRunTestsView.as_view(),
        name="learner-run-tests",
    ),
    path(
        "learner/courses/<str:course_id>/exercises/<uuid:exercise_id>/submit/",
        LearnerSubmitSolutionView.as_view(),
        name="learner-submit-solution",
    ),
    path(
        "learner/courses/<str:course_id>/exercises/<uuid:exercise_id>/submissions/",
        LearnerSubmissionHistoryView.as_view(),
        name="learner-submission-history",
    ),
]
