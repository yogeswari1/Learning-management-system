"""API, permission, access-control, and Judge0 grading tests for coding exercises."""

from __future__ import annotations

import base64
import json
from io import BytesIO
from unittest.mock import MagicMock, patch

from django.contrib.auth import get_user_model
from django.test import override_settings
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from .models import (
    CodingExercise,
    CodingSubmission,
    CourseExerciseMapping,
    ExerciseTestCase,
    LearnerCourseAccess,
)

User = get_user_model()


def _b64(text: str) -> str:
    return base64.b64encode(text.encode("utf-8")).decode("ascii")


def _mock_judge0_urlopen(stdout: str, status_id: int = 3, description: str = "Accepted"):
    payload = json.dumps(
        {
            "status": {"id": status_id, "description": description},
            "stdout": _b64(stdout),
            "stderr": _b64(""),
            "compile_output": _b64(""),
            "time": "0.025",
            "memory": 9400,
        }
    ).encode("utf-8")
    cm = MagicMock()
    cm.__enter__.return_value = BytesIO(payload)
    cm.__exit__.return_value = False
    return cm


class CodingExercisesAPITests(APITestCase):
    """Verify Super Admin management, Learner enrollment restrictions, and Judge0 grading."""

    def setUp(self) -> None:
        self.super_admin = User.objects.create_superuser(
            email="admin@coding-lms.test",
            password="Str0ng!AdminPassword",
            full_name="Super Admin",
        )
        self.enrolled_learner = User.objects.create_user(
            email="enrolled@coding-lms.test",
            password="Str0ng!LearnerPassword",
            full_name="Enrolled Learner",
        )
        self.other_learner = User.objects.create_user(
            email="other@coding-lms.test",
            password="Str0ng!LearnerPassword",
            full_name="Unenrolled Learner",
        )

        self.admin_token = str(RefreshToken.for_user(self.super_admin).access_token)
        self.enrolled_token = str(RefreshToken.for_user(self.enrolled_learner).access_token)
        self.other_token = str(RefreshToken.for_user(self.other_learner).access_token)

        self.course_id = "sample-crs-python-fullstack"

        self.exercise = CodingExercise.objects.create(
            title="Sum Two Numbers",
            description="Read two integers from stdin and print their sum.",
            instructions="Use input().split() in Python.",
            language="python",
            starter_code="a, b = map(int, input().split())\nprint(a + b)",
            solution_code="a, b = map(int, input().split())\nprint(a + b)",
            difficulty="beginner",
            max_score=100,
            status="published",
            created_by=self.super_admin,
        )
        self.sample_tc = ExerciseTestCase.objects.create(
            exercise=self.exercise,
            name="Sample Positive",
            stdin="2 3",
            expected_output="5",
            is_hidden=False,
            weight=1,
            order_index=1,
        )
        self.hidden_tc = ExerciseTestCase.objects.create(
            exercise=self.exercise,
            name="Hidden Negative",
            stdin="-10 4",
            expected_output="-6",
            is_hidden=True,
            weight=1,
            order_index=2,
        )
        self.mapping = CourseExerciseMapping.objects.create(
            exercise=self.exercise,
            course_id=self.course_id,
            course_title="Complete Web Development Bootcamp",
            lesson_title="Coding Exercise: Sum Two Numbers",
            order_index=3,
            is_published=True,
        )
        LearnerCourseAccess.objects.create(
            learner=self.enrolled_learner,
            course_id=self.course_id,
            status="active",
        )

    def test_super_admin_crud_and_role_isolation(self) -> None:
        list_url = reverse("coding_exercises:admin-exercise-list")

        # Unauthenticated blocked
        self.assertEqual(self.client.get(list_url).status_code, status.HTTP_401_UNAUTHORIZED)

        # Learner blocked from admin endpoint
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.enrolled_token}")
        self.assertEqual(self.client.get(list_url).status_code, status.HTTP_403_FORBIDDEN)

        # Super Admin can create a JavaScript exercise
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.admin_token}")
        resp = self.client.post(
            list_url,
            {
                "title": "Reverse String",
                "description": "Reverse input string.",
                "instructions": "Read stdin and print reversed string.",
                "language": "javascript",
                "starter_code": "const fs = require('fs');\n",
                "solution_code": "console.log('cba');",
                "difficulty": "beginner",
                "max_score": 100,
                "status": "published",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data["language"], "javascript")

    def test_learner_enrollment_restriction_and_hidden_test_redaction(self) -> None:
        list_url = reverse(
            "coding_exercises:learner-course-exercises",
            kwargs={"course_id": self.course_id},
        )

        # Unenrolled learner gets 403
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.other_token}")
        denied = self.client.get(list_url)
        self.assertEqual(denied.status_code, status.HTTP_403_FORBIDDEN)

        # Enrolled learner gets 200 without solution_code or hidden test cases
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.enrolled_token}")
        allowed = self.client.get(list_url)
        self.assertEqual(allowed.status_code, status.HTTP_200_OK)
        self.assertEqual(allowed.data["count"], 1)
        item = allowed.data["results"][0]
        self.assertNotIn("solution_code", item)
        self.assertEqual(len(item["sample_test_cases"]), 1)
        self.assertEqual(item["sample_test_cases"][0]["name"], "Sample Positive")
        self.assertEqual(item["hidden_test_count"], 1)

    @override_settings(JUDGE0_API_URL="")
    def test_run_code_reports_503_when_judge0_unconfigured(self) -> None:
        run_url = reverse(
            "coding_exercises:learner-run-code",
            kwargs={"course_id": self.course_id, "exercise_id": self.exercise.id},
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.enrolled_token}")
        resp = self.client.post(
            run_url,
            {"source_code": "print(5)", "stdin": ""},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)

    @override_settings(JUDGE0_API_URL="https://judge0.mock.local")
    @patch("apps.coding_exercises.services.judge0.urllib.request.urlopen")
    def test_submit_solution_grades_and_redacts_hidden_tests(self, mock_urlopen) -> None:
        mock_urlopen.side_effect = [
            _mock_judge0_urlopen("5\n"),
            _mock_judge0_urlopen("-6\n"),
        ]
        submit_url = reverse(
            "coding_exercises:learner-submit-solution",
            kwargs={"course_id": self.course_id, "exercise_id": self.exercise.id},
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.enrolled_token}")
        resp = self.client.post(
            submit_url,
            {"source_code": "a, b = map(int, input().split())\nprint(a + b)"},
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data["status"], CodingSubmission.SubmissionStatus.PASSED)
        self.assertEqual(resp.data["score"], 100)
        self.assertEqual(resp.data["passed_tests"], 2)
        self.assertEqual(resp.data["total_tests"], 2)

        hidden_results = [r for r in resp.data["test_results"] if r["is_hidden"]]
        self.assertEqual(len(hidden_results), 1)
        self.assertEqual(hidden_results[0]["test_case_name"], "Hidden Test #1")
        self.assertEqual(hidden_results[0]["actual_output"], "")
        self.assertEqual(hidden_results[0]["expected_output"], "")
