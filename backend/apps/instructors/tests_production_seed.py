import os
from io import StringIO
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase, override_settings

from apps.instructors.models import InstructorApplication, InstructorProfile
from apps.lms.models import Course, CourseEnrollment, CourseSection

User = get_user_model()

PROD_DB_OVERRIDE = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": "hrx_lms_prod",
        "HOST": "dpg-prod-host.render.internal",
        "PORT": "5432",
    }
}


class SeedProductionInstructorDemoTests(TestCase):
    def setUp(self) -> None:
        self.instructor = User.objects.create_user(
            email="approved.instructor@hrxlms.test",
            password="SafeTestPassword!123",
            full_name="Approved Instructor",
        )
        InstructorApplication.objects.create(
            applicant=self.instructor,
            full_name=self.instructor.full_name,
            email=self.instructor.email,
            area_of_expertise="Engineering",
            professional_experience="5 years",
            status=InstructorApplication.Status.APPROVED,
        )
        InstructorProfile.objects.create(
            user=self.instructor,
            headline="Instructor",
            status=InstructorProfile.Status.ACTIVE,
        )

    def test_rejects_local_environment_even_with_opt_in(self) -> None:
        with patch.dict(os.environ, {}, clear=False):
            os.environ.pop("RENDER", None)
            with self.assertRaises(CommandError):
                call_command(
                    "seed_production_instructor_demo",
                    confirm_production_demo_seed=True,
                    instructor_email=self.instructor.email,
                )

    @override_settings(DEBUG=True, DATABASES=PROD_DB_OVERRIDE)
    def test_rejects_debug_true(self) -> None:
        with patch.dict(os.environ, {"RENDER": "true"}):
            with self.assertRaises(CommandError):
                call_command(
                    "seed_production_instructor_demo",
                    confirm_production_demo_seed=True,
                    instructor_email=self.instructor.email,
                )

    @override_settings(DEBUG=False, DATABASES=PROD_DB_OVERRIDE)
    def test_requires_explicit_production_opt_in(self) -> None:
        with patch.dict(os.environ, {"RENDER": "true"}):
            with self.assertRaises(CommandError):
                call_command(
                    "seed_production_instructor_demo",
                    instructor_email=self.instructor.email,
                )

    @override_settings(DEBUG=False, DATABASES=PROD_DB_OVERRIDE)
    def test_rejects_non_demo_learner_email_collision(self) -> None:
        User.objects.create_user(
            email="demo.showcase.student1@hrxlms.local",
            password="RealUserPassword!123",
            full_name="Real Non-Demo User",
        )
        with patch.dict(os.environ, {"RENDER": "true"}):
            with self.assertRaises(CommandError):
                call_command(
                    "seed_production_instructor_demo",
                    confirm_production_demo_seed=True,
                    instructor_email=self.instructor.email,
                )

    @override_settings(DEBUG=False, DATABASES=PROD_DB_OVERRIDE)
    def test_rejects_conflicting_existing_demo_course(self) -> None:
        Course.objects.create(
            instructor=self.instructor,
            title="[Demo] Full Stack React & Django Architecture",
            domain="Development",
            category="Web Development",
            level="intermediate",
            price=79,
            status=Course.Status.DRAFT,
            description="Non-demo description",
        )
        with patch.dict(os.environ, {"RENDER": "true"}):
            with self.assertRaises(CommandError):
                call_command(
                    "seed_production_instructor_demo",
                    confirm_production_demo_seed=True,
                    instructor_email=self.instructor.email,
                )

    @override_settings(DEBUG=False, DATABASES=PROD_DB_OVERRIDE)
    def test_dry_run_rolls_back_all_writes(self) -> None:
        out = StringIO()
        with patch.dict(os.environ, {"RENDER": "true"}):
            call_command(
                "seed_production_instructor_demo",
                confirm_production_demo_seed=True,
                instructor_email=self.instructor.email,
                dry_run=True,
                stdout=out,
            )
        self.assertIn("[DRY-RUN]", out.getvalue())
        self.assertEqual(Course.objects.count(), 0)
        self.assertEqual(CourseEnrollment.objects.count(), 0)

    @override_settings(DEBUG=False, DATABASES=PROD_DB_OVERRIDE)
    def test_idempotent_duplicate_execution(self) -> None:
        from apps.instructors.demo_courses_catalog import STATUS_COURSE_TEMPLATES

        expected_courses = 3 + sum(len(courses) for courses in STATUS_COURSE_TEMPLATES.values())
        out1 = StringIO()
        out2 = StringIO()
        with patch.dict(os.environ, {"RENDER": "true"}):
            call_command(
                "seed_production_instructor_demo",
                confirm_production_demo_seed=True,
                instructor_email=self.instructor.email,
                stdout=out1,
            )
            self.assertEqual(
                Course.objects.filter(instructor=self.instructor).count(), expected_courses
            )
            self.assertEqual(CourseEnrollment.objects.count(), 6)

            call_command(
                "seed_production_instructor_demo",
                confirm_production_demo_seed=True,
                instructor_email=self.instructor.email,
                stdout=out2,
            )
        self.assertIn("'courses': 0", out2.getvalue())
        self.assertIn("'status_courses': 0", out2.getvalue())
        self.assertIn("'enrollments': 0", out2.getvalue())
        self.assertEqual(Course.objects.filter(instructor=self.instructor).count(), expected_courses)

    @override_settings(DEBUG=False, DATABASES=PROD_DB_OVERRIDE)
    def test_rejects_conflicting_existing_section(self) -> None:
        course = Course.objects.create(
            instructor=self.instructor,
            title="[Demo] Full Stack React & Django Architecture",
            domain="Development",
            category="Web Development",
            level="intermediate",
            price=79,
            status=Course.Status.PUBLISHED,
            description="[Demo] Build production APIs with Django REST Framework and React.",
        )
        CourseSection.objects.create(
            course=course,
            order_index=1,
            title="Non-Demo Section Title",
        )
        with patch.dict(os.environ, {"RENDER": "true"}):
            with self.assertRaises(CommandError):
                call_command(
                    "seed_production_instructor_demo",
                    confirm_production_demo_seed=True,
                    instructor_email=self.instructor.email,
                )

    @override_settings(DEBUG=False, DATABASES=PROD_DB_OVERRIDE)
    def test_rejects_conflicting_existing_enrollment(self) -> None:
        course = Course.objects.create(
            instructor=self.instructor,
            title="[Demo] Full Stack React & Django Architecture",
            domain="Development",
            category="Web Development",
            level="intermediate",
            price=79,
            status=Course.Status.PUBLISHED,
            description="[Demo] Build production APIs with Django REST Framework and React.",
        )
        CourseSection.objects.create(
            course=course,
            order_index=1,
            title="[Demo] Core Foundations",
        )
        student = User.objects.create_user(
            email="demo.showcase.student1@hrxlms.local",
            password="SafeTestPassword!123",
            full_name="[Demo] Student 1",
        )
        CourseEnrollment.objects.create(
            course=course,
            learner=student,
            learner_name=student.full_name,
            learner_email=student.email,
            progress_pct=10,
            status="active",
            amount_paid=0,
        )
        with patch.dict(os.environ, {"RENDER": "true"}):
            with self.assertRaises(CommandError):
                call_command(
                    "seed_production_instructor_demo",
                    confirm_production_demo_seed=True,
                    instructor_email=self.instructor.email,
                )