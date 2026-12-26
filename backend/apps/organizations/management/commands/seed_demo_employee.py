"""Idempotent management command to seed the Enterprise Demo Employee experience."""

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.accounts.models import User
from apps.lms.models import Course, CourseEnrollment
from apps.organizations.models import Organization, OrganizationMembership


class Command(BaseCommand):
    help = "Idempotently seed HRX Technologies organization and demo.employee@hrxlms.com."

    def handle(self, *args, **options) -> None:
        with transaction.atomic():
            employee, user_created = User.objects.get_or_create(
                email="demo.employee@hrxlms.com",
                defaults={
                    "full_name": "HRX Demo Employee",
                    "is_active": True,
                    "is_staff": False,
                    "is_super_admin": False,
                },
            )
            if user_created:
                employee.set_password("Employee@123")
                employee.save(update_fields=["password"])

            owner = User.objects.filter(is_super_admin=True).first() or employee
            org, org_created = Organization.objects.get_or_create(
                name="HRX Technologies",
                defaults={"owner": owner, "status": "active"},
            )

            _, mem_created = OrganizationMembership.objects.get_or_create(
                organization=org,
                user=employee,
                defaults={
                    "role": "employee",
                    "status": "active",
                },
            )

            # Enroll demo employee in up to 5 published courses idempotently
            published_courses = list(
                Course.objects.filter(status=Course.Status.PUBLISHED).order_by("-created_at")[:5]
            )
            enrollments_created = 0
            progress_samples = [65, 40, 100, 20, 0]
            for idx, course in enumerate(published_courses):
                pct = progress_samples[idx % len(progress_samples)]
                status_val = (
                    CourseEnrollment.Status.COMPLETED
                    if pct >= 100
                    else CourseEnrollment.Status.ACTIVE
                )
                _, e_created = CourseEnrollment.objects.get_or_create(
                    course=course,
                    learner_email=employee.email,
                    defaults={
                        "learner": employee,
                        "learner_name": employee.full_name,
                        "status": status_val,
                        "progress_pct": pct,
                    },
                )
                if e_created:
                    enrollments_created += 1

        self.stdout.write(
            f"Demo employee seed complete: org_created={org_created}, user_created={user_created}, mem_created={mem_created}, enrollments_created={enrollments_created}"
        )
