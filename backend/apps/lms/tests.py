"""Tests for Instructor course creation, isolation, review workflow, and Super Admin approval."""

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.instructors.models import InstructorProfile

from .models import Course

User = get_user_model()


class InstructorCourseWorkflowTests(APITestCase):
    """Ensure instructors manage only own courses and only Super Admin approves/publishes."""

    def setUp(self) -> None:
        self.password = "Str0ng!CoursePass99"
        self.admin = User.objects.create_superuser(
            email="course-admin@hrxlms.test",
            password=self.password,
            full_name="Course Admin",
        )
        self.inst1 = User.objects.create_user(
            email="inst1@hrxlms.test",
            password=self.password,
            full_name="Instructor One",
        )
        self.inst2 = User.objects.create_user(
            email="inst2@hrxlms.test",
            password=self.password,
            full_name="Instructor Two",
        )
        for user in (self.inst1, self.inst2):
            InstructorProfile.objects.create(
                user=user,
                status=InstructorProfile.Status.ACTIVE,
                area_of_expertise="Software Engineering",
                professional_experience="6 years",
                teaching_experience="2 years",
                biography="Experienced software engineering mentor.",
            )

    def _switch_to_instructor(self, email: str) -> str:
        login_resp = self.client.post(
            "/api/v1/learner/auth/login/",
            {"email": email, "password": self.password},
            format="json",
        )
        sw = self.client.post(
            "/api/v1/auth/switch-portal/",
            {"target_portal": "instructor"},
            HTTP_AUTHORIZATION=f"Bearer {login_resp.data['access']}",
            format="json",
        )
        self.assertEqual(sw.status_code, status.HTTP_200_OK)
        return sw.data["access"]

    def test_course_draft_submit_admin_approve_publish_and_isolation(self) -> None:
        inst1_token = self._switch_to_instructor(self.inst1.email)
        inst2_token = self._switch_to_instructor(self.inst2.email)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {inst1_token}")

        # Instructor cannot create directly as Published
        blocked_pub = self.client.post(
            "/api/v1/instructor/courses/",
            {
                "title": "Direct Publish Attempt",
                "description": "Should fail.",
                "domain": "Development",
                "category": "Web Development",
                "status": "published",
            },
            format="json",
        )
        self.assertEqual(blocked_pub.status_code, status.HTTP_403_FORBIDDEN)

        # Create Draft
        create_resp = self.client.post(
            "/api/v1/instructor/courses/",
            {
                "title": "Modern TypeScript Systems",
                "description": "Build production-grade TypeScript systems end to end.",
                "domain": "Development",
                "category": "Web Development",
                "level": "Intermediate",
                "price": "49.00",
            },
            format="json",
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        course_id = create_resp.data["id"]

        # Submit fails without at least one curriculum section
        no_sec = self.client.post(f"/api/v1/instructor/courses/{course_id}/submit/")
        self.assertEqual(no_sec.status_code, status.HTTP_400_BAD_REQUEST)

        # Add Section + Lecture
        sec_resp = self.client.post(
            f"/api/v1/instructor/courses/{course_id}/sections/",
            {"title": "Foundations"},
            format="json",
        )
        self.assertEqual(sec_resp.status_code, status.HTTP_201_CREATED)
        lec_resp = self.client.post(
            f"/api/v1/instructor/sections/{sec_resp.data['id']}/lectures/",
            {
                "title": "Type System Architecture",
                "lecture_type": "video",
                "video_url": "https://cdn.hrxlms.test/video-1.mp4",
                "duration_minutes": 18,
            },
            format="json",
        )
        self.assertEqual(lec_resp.status_code, status.HTTP_201_CREATED)

        # Instructor 2 cannot view or modify Instructor 1's course
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {inst2_token}")
        self.assertEqual(
            self.client.get(f"/api/v1/instructor/courses/{course_id}/").status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # Instructor 1 submits course
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {inst1_token}")
        sub_resp = self.client.post(f"/api/v1/instructor/courses/{course_id}/submit/")
        self.assertEqual(sub_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(sub_resp.data["status"], Course.Status.SUBMITTED)

        # Instructor cannot approve or publish own submitted course
        self_review = self.client.post(
            f"/api/v1/admin/course-reviews/{course_id}/review/",
            {"action": "publish"},
            format="json",
        )
        self.assertEqual(self_review.status_code, status.HTTP_403_FORBIDDEN)

        # Super Admin moves Submitted -> Under Review -> Approved -> Published
        admin_login = self.client.post(
            "/api/v1/auth/login/",
            {"email": self.admin.email, "password": self.password},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_login.data['access']}")

        for act, expected in (
            ("start_review", Course.Status.UNDER_REVIEW),
            ("approve", Course.Status.APPROVED),
            ("publish", Course.Status.PUBLISHED),
        ):
            r = self.client.post(
                f"/api/v1/admin/course-reviews/{course_id}/review/",
                {"action": act},
                format="json",
            )
            self.assertEqual(r.status_code, status.HTTP_200_OK)
            self.assertEqual(r.data["status"], expected)

        # Published course appears on public published endpoint
        self.client.credentials()
        pub_resp = self.client.get("/api/v1/public/lms/courses/")
        self.assertEqual(pub_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(
            any(c["id"] == course_id for c in pub_resp.data["results"])
        )
