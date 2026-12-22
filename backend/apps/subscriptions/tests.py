from django.test import TestCase
from django.contrib.auth import get_user_model
from django.utils import timezone
from datetime import timedelta
from decimal import Decimal
from rest_framework.test import APITestCase

from apps.lms.models import Course, CourseLecture, CourseSection

from .models import Subscription, SubscriptionPlan


class LearnerCourseContentAccessTests(APITestCase):
    def setUp(self):
        self.learner = get_user_model().objects.create_user(
            email="subscription-learner@example.test",
            password="StrongPass123!",
            full_name="Subscription Learner",
        )
        self.course = Course.objects.create(
            title="Cloud Architecture",
            description="Course description",
            category="Cloud Computing",
            status=Course.Status.PUBLISHED,
            is_subscription_eligible=True,
        )
        self.section = CourseSection.objects.create(
            course=self.course,
            title="Foundations",
        )
        self.lecture = CourseLecture.objects.create(
            section=self.section,
            title="Cloud regions",
            video_url="https://cdn.example.test/cloud-regions.mp4",
        )
        self.plan = SubscriptionPlan.objects.create(
            name="Monthly",
            billing_interval=SubscriptionPlan.BillingInterval.MONTHLY,
            price=Decimal("10.00"),
        )
        self.client.force_authenticate(self.learner)

    def test_active_subscription_receives_full_course_content(self):
        now = timezone.now()
        Subscription.objects.create(
            learner=self.learner,
            plan=self.plan,
            status=Subscription.Status.ACTIVE,
            started_at=now,
            current_period_start=now,
            current_period_end=now + timedelta(days=30),
        )

        response = self.client.get(
            f"/api/v1/subscriptions/courses/{self.course.id}/content/"
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data["has_full_access"])
        self.assertEqual(response.data["access_source"], "subscription")
        self.assertEqual(
            response.data["sections"][0]["lectures"][0]["id"],
            str(self.lecture.id),
        )
        self.assertEqual(
            response.data["sections"][0]["lectures"][0]["video_url"],
            self.lecture.video_url,
        )

    def test_unenrolled_learner_only_receives_free_preview_lectures(self):
        self.lecture.is_free_preview = True
        self.lecture.save(update_fields=["is_free_preview"])

        response = self.client.get(
            f"/api/v1/subscriptions/courses/{self.course.id}/content/"
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(response.data["has_full_access"])
        self.assertEqual(response.data["access_source"], "preview_only")
        self.assertEqual(
            response.data["sections"][0]["lectures"][0]["id"],
            str(self.lecture.id),
        )
