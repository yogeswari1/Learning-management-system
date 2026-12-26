from datetime import timedelta

from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from apps.lms.models import Course
from apps.organizations.models import (
    EmployeeLearningGoal,
    EmployeeLearningSession,
    Organization,
    OrganizationMembership,
)


User = get_user_model()


class EmployeeLearningAnalyticsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.owner = User.objects.create_user(
            email="owner@hrx.test",
            password="Password123!",
            full_name="Org Owner",
        )
        self.employee = User.objects.create_user(
            email="emp@hrx.test",
            password="Password123!",
            full_name="Test Employee",
        )
        self.other_employee = User.objects.create_user(
            email="other@hrx.test",
            password="Password123!",
            full_name="Other Employee",
        )
        self.org = Organization.objects.create(
            name="HRX Test Org",
            work_email="org@hrx.test",
            contact_name="Owner",
            phone="9999999999",
            industry="Tech",
            owner=self.owner,
            status=Organization.Status.ACTIVE,
        )
        OrganizationMembership.objects.create(
            organization=self.org,
            user=self.employee,
            email=self.employee.email,
            role=OrganizationMembership.Role.MEMBER,
            status=OrganizationMembership.Status.ACTIVE,
        )
        OrganizationMembership.objects.create(
            organization=self.org,
            user=self.other_employee,
            email=self.other_employee.email,
            role=OrganizationMembership.Role.MEMBER,
            status=OrganizationMembership.Status.ACTIVE,
        )
        self.course = Course.objects.create(
            title="Test Course",
            category="Development",
            level="Beginner",
            status=Course.Status.PUBLISHED,
            instructor=self.owner,
        )

    def test_session_start_heartbeat_cap_and_isolation(self):
        self.client.force_authenticate(user=self.employee)
        res = self.client.post(
            "/api/v1/organizations/employee/sessions/",
            {"course_id": str(self.course.id), "lesson_id": "lesson-1"},
            format="json",
        )
        self.assertEqual(res.status_code, 201)
        sid = res.data["id"]

        # Starting a second session closes the first
        res2 = self.client.post(
            "/api/v1/organizations/employee/sessions/",
            {"course_id": str(self.course.id), "lesson_id": "lesson-2"},
            format="json",
        )
        self.assertEqual(res2.status_code, 201)
        self.assertFalse(EmployeeLearningSession.objects.get(id=sid).is_active)

        # Simulate 500s gap -> capped at 120s
        sid2 = res2.data["id"]
        s2 = EmployeeLearningSession.objects.get(id=sid2)
        s2.last_heartbeat_at = timezone.now() - timedelta(seconds=500)
        s2.save(update_fields=["last_heartbeat_at"])

        patch_res = self.client.patch(
            f"/api/v1/organizations/employee/sessions/{sid2}/",
            {"action": "end"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, 200)
        self.assertEqual(patch_res.data["active_seconds"], 120)
        self.assertFalse(patch_res.data["is_active"])

        # Other employee cannot access or patch this session
        self.client.force_authenticate(user=self.other_employee)
        unauth = self.client.patch(
            f"/api/v1/organizations/employee/sessions/{sid2}/",
            {"action": "heartbeat"},
            format="json",
        )
        self.assertEqual(unauth.status_code, 404)

    def test_weekly_goal_reset_and_streak_calculation(self):
        self.client.force_authenticate(user=self.employee)
        self.client.post(
            "/api/v1/organizations/employee/goals/",
            {"title": "Weekly Target", "period": "weekly", "target_hours": 10},
            format="json",
        )
        today = timezone.localdate()
        now = timezone.now()

        # Previous week session (3600s) should NOT count toward this week's hours,
        # but counts toward longest_streak if consecutive
        for offset in (10, 9, 8):
            EmployeeLearningSession.objects.create(
                organization=self.org,
                employee=self.employee,
                course=self.course,
                last_heartbeat_at=now,
                active_seconds=1800,
                activity_date=today - timedelta(days=offset),
                is_active=False,
            )

        # Current week: today + yesterday (two sessions today should count as 1 streak day)
        EmployeeLearningSession.objects.create(
            organization=self.org,
            employee=self.employee,
            course=self.course,
            last_heartbeat_at=now,
            active_seconds=1800,
            activity_date=today - timedelta(days=1),
            is_active=False,
        )
        EmployeeLearningSession.objects.create(
            organization=self.org,
            employee=self.employee,
            course=self.course,
            last_heartbeat_at=now,
            active_seconds=1800,
            activity_date=today,
            is_active=False,
        )

        res = self.client.get("/api/v1/organizations/employee/goals/")
        self.assertEqual(res.status_code, 200)
        summary = res.data["weekly_summary"]
        self.assertEqual(summary["target_hours"], 10)
        self.assertEqual(summary["current_streak"], 2)
        self.assertEqual(summary["longest_streak"], 3)
        self.assertGreater(summary["completed_hours"], 0)
        self.assertEqual(
            EmployeeLearningGoal.objects.filter(
                employee=self.employee, period="weekly"
            ).count(),
            1,
        )
