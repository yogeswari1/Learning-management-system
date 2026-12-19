"""API & RBAC tests for Instructor onboarding, Super Admin review, and portal switching."""

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.audit.models import AuditLog

from .models import InstructorApplication, InstructorProfile

User = get_user_model()


class InstructorOnboardingAndSwitchTests(APITestCase):
    """Verify full onboarding lifecycle, duplicate guard, Super Admin approvals, and seamless switch."""

    def setUp(self) -> None:
        self.password = "Str0ng!Password2026"
        self.admin = User.objects.create_superuser(
            email="admin@hrxlms.test",
            password=self.password,
            full_name="HRX Super Admin",
        )
        self.learner = User.objects.create_user(
            email="learner@hrxlms.test",
            password=self.password,
            full_name="Priya Nair",
        )

    def _login(self, url: str, email: str) -> dict:
        resp = self.client.post(
            url, {"email": email, "password": self.password}, format="json"
        )
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        return resp.data

    def test_unapproved_learner_cannot_switch_or_access_instructor_portal(self) -> None:
        tokens = self._login("/api/v1/learner/auth/login/", self.learner.email)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")

        switch_resp = self.client.post(
            "/api/v1/auth/switch-portal/",
            {"target_portal": "instructor"},
            format="json",
        )
        self.assertEqual(switch_resp.status_code, status.HTTP_403_FORBIDDEN)

        dash_resp = self.client.get("/api/v1/instructor/dashboard/")
        self.assertEqual(dash_resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_onboarding_approval_seamless_switch_and_suspension_flow(self) -> None:
        learner_tokens = self._login("/api/v1/learner/auth/login/", self.learner.email)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {learner_tokens['access']}")

        payload = {
            "full_name": "Priya Nair",
            "email": self.learner.email,
            "area_of_expertise": "Python & Cloud Systems",
            "professional_experience": "8+ years Backend Architect",
            "teaching_experience": "3+ years Corporate Workshops",
            "biography": "Senior software architect specializing in Django, cloud systems, and scalable microservices.",
            "portfolio_url": "https://example.com/portfolio",
        }
        app_resp = self.client.post(
            "/api/v1/learner/instructor-onboarding/", payload, format="json"
        )
        self.assertEqual(app_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(app_resp.data["instructor_status"], "pending")
        app_id = app_resp.data["application"]["id"]

        # Duplicate pending application is rejected
        dup_resp = self.client.post(
            "/api/v1/learner/instructor-onboarding/", payload, format="json"
        )
        self.assertEqual(dup_resp.status_code, status.HTTP_400_BAD_REQUEST)

        # Learner cannot self-approve application
        self_approve = self.client.post(
            f"/api/v1/admin/instructors/applications/{app_id}/approve/",
            format="json",
        )
        self.assertEqual(self_approve.status_code, status.HTTP_403_FORBIDDEN)

        # Super Admin approves application
        admin_tokens = self._login("/api/v1/auth/login/", self.admin.email)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_tokens['access']}")
        approve_resp = self.client.post(
            f"/api/v1/admin/instructors/applications/{app_id}/approve/",
            format="json",
        )
        self.assertEqual(approve_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(
            InstructorApplication.objects.filter(
                id=app_id, status=InstructorApplication.Status.APPROVED
            ).exists()
        )
        self.assertTrue(
            AuditLog.objects.filter(action="instructor.application.approved").exists()
        )

        # Learner switches seamlessly to Instructor without re-entering password
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {learner_tokens['access']}")
        switch_inst = self.client.post(
            "/api/v1/auth/switch-portal/",
            {"target_portal": "instructor", "refresh": learner_tokens["refresh"]},
            format="json",
        )
        self.assertEqual(switch_inst.status_code, status.HTTP_200_OK)
        self.assertEqual(switch_inst.data["portal"], "instructor")
        self.assertEqual(switch_inst.data["user"]["role"], "instructor")
        self.assertTrue(switch_inst.data["user"]["is_instructor"])

        # Instructor token accesses Instructor dashboard, blocked from Super Admin API
        inst_access = switch_inst.data["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {inst_access}")
        self.assertEqual(
            self.client.get("/api/v1/instructor/dashboard/").status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            self.client.get("/api/v1/admin/instructors/applications/").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Switch back to Learning cleanly preserves session
        switch_learn = self.client.post(
            "/api/v1/auth/switch-portal/",
            {"target_portal": "learner", "refresh": switch_inst.data["refresh"]},
            format="json",
        )
        self.assertEqual(switch_learn.status_code, status.HTTP_200_OK)
        self.assertEqual(switch_learn.data["user"]["role"], "learner")

        # Super Admin suspends instructor -> blocks Instructor Portal access
        profile = InstructorProfile.objects.get(user=self.learner)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_tokens['access']}")
        susp_resp = self.client.post(
            f"/api/v1/admin/instructors/profiles/{profile.id}/status/",
            {"status": "suspended", "reason": "Policy review"},
            format="json",
        )
        self.assertEqual(susp_resp.status_code, status.HTTP_200_OK)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {inst_access}")
        self.assertEqual(
            self.client.get("/api/v1/instructor/dashboard/").status_code,
            status.HTTP_403_FORBIDDEN,
        )
