from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.categories.models import Category
from apps.courses.models import Course as LegacyCourse
from apps.lms.models import Course, CourseEnrollment, CourseLecture, CourseSection
from apps.organizations.models import (
    BusinessCourseAssignment,
    EmployeeCourseAssignment,
    Organization,
    OrganizationMembership,
    Team,
    TeamSubscription,
)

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


class LearnerMyLearningCanonicalOrgBridgeTests(APITestCase):
    """Tests My Learning & content access bridge over teammate's canonical org models."""

    def setUp(self):
        self.now = timezone.now()
        user_model = get_user_model()
        self.learner = user_model.objects.create_user(
            email="emp-bridge@example.test",
            password="StrongPass123!",
            full_name="Bridge Employee",
        )
        self.org = Organization.objects.create(
            name="Canonical Bridge Org",
            industry="Tech",
            contact_email="org@bridge.test",
            status=Organization.Status.ACTIVE,
        )
        self.team = Team.objects.create(organization=self.org, name="Platform")
        self.membership = OrganizationMembership.objects.create(
            organization=self.org,
            user=self.learner,
            role=OrganizationMembership.Role.EMPLOYEE,
            status=OrganizationMembership.Status.ACTIVE,
            is_active=True,
            team=self.team,
        )
        self.team_sub = TeamSubscription.objects.create(
            organization=self.org,
            seat_count=5,
            billing_interval=TeamSubscription.BillingInterval.YEARLY,
            agreed_amount=Decimal("5000.00"),
            status=TeamSubscription.Status.ACTIVE,
            started_at=self.now,
            current_period_end=self.now + timedelta(days=365),
        )
        self.lms_emp_course = Course.objects.create(
            title="Employee Assigned LMS Course",
            description="Assigned via EmployeeCourseAssignment",
            category="Security",
            status=Course.Status.PUBLISHED,
            market_availability=Course.MarketAvailability.ORGANIZATION_ONLY,
            is_subscription_eligible=False,
        )
        cat = Category.objects.create(name="Cloud Ops", slug="cloud-ops")
        self.legacy_team_course = LegacyCourse.objects.create(
            title="Team Assigned Legacy Course",
            description="Assigned via BusinessCourseAssignment",
            category=cat,
            price=Decimal("0.00"),
            currency="INR",
            status=LegacyCourse.Status.PUBLISHED,
        )
        # Matching UUID in lms.Course so content player & My Learning share one canonical course
        self.lms_team_course = Course.objects.create(
            id=self.legacy_team_course.id,
            title="Team Assigned Legacy Course",
            description="Assigned via BusinessCourseAssignment",
            category="Cloud Ops",
            status=Course.Status.PUBLISHED,
            market_availability=Course.MarketAvailability.BOTH,
            is_subscription_eligible=False,
        )
        self.ind_course = Course.objects.create(
            title="Independently Purchased Course",
            description="Individual purchase",
            category="Dev",
            price=Decimal("499.00"),
            currency="INR",
            status=Course.Status.PUBLISHED,
            market_availability=Course.MarketAvailability.BOTH,
            is_subscription_eligible=False,
        )
        self.client.force_authenticate(self.learner)

    def test_employee_and_team_assignments_appear_and_enforce_org_state(self):
        EmployeeCourseAssignment.objects.create(
            organization=self.org,
            employee=self.learner,
            course=self.lms_emp_course,
            is_mandatory=True,
        )
        BusinessCourseAssignment.objects.create(
            organization=self.org,
            course=self.legacy_team_course,
            assignee_team=self.team,
        )
        CourseEnrollment.objects.create(
            course=self.ind_course,
            learner=self.learner,
            learner_name=self.learner.full_name,
            learner_email=self.learner.email,
            amount_paid=Decimal("499.00"),
            status=CourseEnrollment.Status.ACTIVE,
        )
        # Overlapping EmployeeCourseAssignment on ind_course must NOT duplicate it
        EmployeeCourseAssignment.objects.create(
            organization=self.org,
            employee=self.learner,
            course=self.ind_course,
        )

        res = self.client.get("/api/v1/subscriptions/my-learning/")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res.data["count"], 3)
        by_id = {item["course_id"]: item for item in res.data["results"]}
        self.assertEqual(by_id[str(self.lms_emp_course.id)]["source"], "organization_assignment")
        self.assertEqual(by_id[str(self.lms_team_course.id)]["source"], "organization_assignment")
        self.assertEqual(by_id[str(self.ind_course.id)]["source"], "lms")

        # Content endpoint grants org access independently
        self.assertEqual(
            self.client.get(f"/api/v1/subscriptions/courses/{self.lms_emp_course.id}/content/").data["access_source"],
            "organization_assignment",
        )
        self.assertEqual(
            self.client.get(f"/api/v1/subscriptions/courses/{self.lms_team_course.id}/content/").data["access_source"],
            "organization_assignment",
        )

        # Expired TeamSubscription revokes org courses ONLY; individual purchase remains ACTIVE
        self.team_sub.current_period_end = self.now - timedelta(days=1)
        self.team_sub.save(update_fields=["current_period_end"])
        res_exp = self.client.get("/api/v1/subscriptions/my-learning/")
        self.assertEqual(res_exp.data["count"], 1)
        self.assertEqual(res_exp.data["results"][0]["course_id"], str(self.ind_course.id))
        self.assertFalse(
            self.client.get(f"/api/v1/subscriptions/courses/{self.lms_emp_course.id}/content/").data["has_full_access"]
        )
        self.assertTrue(
            self.client.get(f"/api/v1/subscriptions/courses/{self.ind_course.id}/content/").data["has_full_access"]
        )

        # Suspended org & inactive membership also block org courses
        self.team_sub.current_period_end = self.now + timedelta(days=30)
        self.team_sub.save(update_fields=["current_period_end"])
        self.org.status = Organization.Status.SUSPENDED
        self.org.save(update_fields=["status"])
        self.assertEqual(self.client.get("/api/v1/subscriptions/my-learning/").data["count"], 1)

        self.org.status = Organization.Status.ACTIVE
        self.org.save(update_fields=["status"])
        self.membership.status = OrganizationMembership.Status.REMOVED
        self.membership.is_active = False
        self.membership.save(update_fields=["status", "is_active"])
        self.assertEqual(self.client.get("/api/v1/subscriptions/my-learning/").data["count"], 1)
