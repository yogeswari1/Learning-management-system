import os
import secrets
from decimal import Decimal

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.utils import timezone

from apps.instructors.models import InstructorApplication, InstructorProfile
from apps.lms.models import (
    Course,
    CourseAnnouncement,
    CourseAssessment,
    CourseAssignment,
    CourseEnrollment,
    CourseLecture,
    CourseQuestion,
    CourseReview,
    CourseSection,
)

User = get_user_model()

LOCAL_HOSTS = {"localhost", "127.0.0.1", "::1"}


class Command(BaseCommand):
    help = "Seed idempotent local-only Instructor showcase demo data for demo.learner@hrxlms.com."

    def _assert_local_database(self) -> None:
        if not settings.DEBUG:
            raise CommandError("Refusing to seed: DEBUG must be True.")
        if os.environ.get("RENDER"):
            raise CommandError("Refusing to seed: RENDER environment detected.")

        db = settings.DATABASES.get("default", {})
        host = str(db.get("HOST") or "").strip().lower()
        name = str(db.get("NAME") or "").strip()
        if host not in LOCAL_HOSTS:
            raise CommandError(f"Refusing to seed non-local database host: {host}")
        if "render" in name.lower() or "prod" in name.lower():
            raise CommandError(f"Refusing to seed suspected production database: {name}")

        self.stdout.write(f"Verified local DB: name={name} host={host or 'localhost'}")

    def handle(self, *args, **options) -> None:
        self._assert_local_database()

        instructor_user = User.objects.filter(email="demo.learner@hrxlms.com").first()
        if instructor_user is None:
            raise CommandError(
                "Target instructor user demo.learner@hrxlms.com does not exist."
            )

        InstructorApplication.objects.get_or_create(
            applicant=instructor_user,
            status=InstructorApplication.Status.APPROVED,
            defaults={
                "full_name": instructor_user.full_name or "HRX Demo Instructor",
                "email": instructor_user.email,
                "area_of_expertise": "Full Stack Engineering & Cloud Architecture",
                "professional_experience": "8+ years building enterprise Python, React, and AWS systems.",
                "teaching_experience": "Corporate trainer and curriculum architect.",
                "biography": "[Demo] Approved HRX LMS showcase instructor.",
            },
        )
        InstructorProfile.objects.get_or_create(
            user=instructor_user,
            defaults={
                "headline": "Principal Full Stack & Cloud Instructor [Demo]",
                "biography": "[Demo] Teaching production engineering workflows.",
                "status": InstructorProfile.Status.ACTIVE,
                "can_publish_directly": True,
            },
        )

        counts = {
            "courses": 0,
            "sections": 0,
            "lectures": 0,
            "assessments": 0,
            "assignments": 0,
            "learners": 0,
            "enrollments": 0,
            "reviews": 0,
            "questions": 0,
            "announcements": 0,
        }

        course_specs = [
            {
                "title": "[Demo] Full Stack React & Django Architecture",
                "domain": "Development",
                "category": "Web Development",
                "level": "intermediate",
                "price": Decimal("79.00"),
                "status": Course.Status.PUBLISHED,
                "description": "[Demo] Build production APIs with Django REST Framework and React.",
            },
            {
                "title": "[Demo] Cloud & DevOps CI/CD Pipelines",
                "domain": "IT & Software",
                "category": "DevOps",
                "level": "advanced",
                "price": Decimal("99.00"),
                "status": Course.Status.PUBLISHED,
                "description": "[Demo] Automated testing, containerization, and zero-downtime deploys.",
            },
            {
                "title": "[Demo] Python Data Engineering Foundations (Draft)",
                "domain": "Development",
                "category": "Data Science",
                "level": "beginner",
                "price": Decimal("49.00"),
                "status": Course.Status.DRAFT,
                "description": "[Demo] Draft curriculum for upcoming Python data cohort.",
            },
        ]

        courses = []
        for spec in course_specs:
            course, created = Course.objects.get_or_create(
                instructor=instructor_user,
                title=spec["title"],
                defaults={
                    "domain": spec["domain"],
                    "category": spec["category"],
                    "level": spec["level"],
                    "price": spec["price"],
                    "status": spec["status"],
                    "description": spec["description"],
                },
            )
            if created:
                counts["courses"] += 1
            courses.append(course)

            sec1, sec_created = CourseSection.objects.get_or_create(
                course=course,
                order_index=1,
                defaults={"title": "[Demo] Core Foundations"},
            )
            if sec_created:
                counts["sections"] += 1

            for idx, lec_title in enumerate(
                ["[Demo] Architecture Overview", "[Demo] Hands-On Implementation"],
                start=1,
            ):
                _, lec_created = CourseLecture.objects.get_or_create(
                    section=sec1,
                    order_index=idx,
                    defaults={
                        "title": lec_title,
                        "lecture_type": "video",
                        "duration_minutes": 14 + idx * 4,
                    },
                )
                if lec_created:
                    counts["lectures"] += 1

            _, asmt_created = CourseAssessment.objects.get_or_create(
                course=course,
                title=f"[Demo] {course.title[:40]} Quiz",
                defaults={
                    "description": "[Demo] Knowledge check assessment.",
                    "time_limit_minutes": 20,
                    "is_published": course.status == Course.Status.PUBLISHED,
                    "questions": [
                        {
                            "id": f"demo-q-{course.id}",
                            "prompt": "Which layer enforces API permissions in DRF?",
                            "options": ["Permission classes", "CSS stylesheets"],
                            "correct_index": 0,
                            "marks": 10,
                        }
                    ],
                },
            )
            if asmt_created:
                counts["assessments"] += 1

            _, asgn_created = CourseAssignment.objects.get_or_create(
                course=course,
                title=f"[Demo] {course.title[:35]} Lab",
                defaults={
                    "description": "[Demo] Practical architecture lab.",
                    "instructions": "Submit a concise design summary.",
                    "max_marks": 100,
                },
            )
            if asgn_created:
                counts["assignments"] += 1

        demo_learners = []
        for idx in range(1, 4):
            email = f"demo.showcase.student{idx}@hrxlms.local"
            learner = User.objects.filter(email=email).first()
            if learner is None:
                learner = User.objects.create_user(
                    email=email,
                    password=secrets.token_urlsafe(24),
                    full_name=f"Demo Student {idx}",
                )
                counts["learners"] += 1
            demo_learners.append(learner)

        published_courses = [c for c in courses if c.status == Course.Status.PUBLISHED]
        for c_idx, course in enumerate(published_courses):
            for l_idx, learner in enumerate(demo_learners):
                progress = 100 if (c_idx + l_idx) % 2 == 0 else 55
                status_val = "completed" if progress == 100 else "active"
                _, enr_created = CourseEnrollment.objects.get_or_create(
                    course=course,
                    learner=learner,
                    defaults={
                        "learner_name": learner.full_name,
                        "learner_email": learner.email,
                        "progress_pct": progress,
                        "status": status_val,
                        "amount_paid": course.price,
                    },
                )
                if enr_created:
                    counts["enrollments"] += 1

                _, rev_created = CourseReview.objects.get_or_create(
                    course=course,
                    learner=learner,
                    defaults={
                        "rating": 5 if l_idx % 2 == 0 else 4,
                        "comment": f"[Demo] Clear walkthroughs and practical examples in {course.title}.",
                    },
                )
                if rev_created:
                    counts["reviews"] += 1

            _, q_created = CourseQuestion.objects.get_or_create(
                course=course,
                student_email=demo_learners[0].email,
                question_text=f"[Demo] How should we structure tests for {course.title}?",
                defaults={
                    "student_name": demo_learners[0].full_name,
                    "instructor_reply": "[Demo] Use isolated unit tests with deterministic fixtures.",
                    "replied_at": timezone.now(),
                    "status": "answered",
                },
            )
            if q_created:
                counts["questions"] += 1

            _, ann_created = CourseAnnouncement.objects.get_or_create(
                course=course,
                instructor=instructor_user,
                title=f"[Demo] Welcome to {course.title[:45]}",
                defaults={
                    "body": "[Demo] New showcase modules and practice labs are now available.",
                },
            )
            if ann_created:
                counts["announcements"] += 1

        from apps.instructors.demo_bundles import seed_demo_course_bundles
        from apps.instructors.demo_courses_catalog import seed_demo_courses_by_status
        from apps.instructors.demo_messages import seed_demo_message_threads
        from apps.instructors.demo_notifications import seed_demo_notifications
        from apps.instructors.demo_performance import seed_demo_performance_analytics

        counts["status_courses"] = seed_demo_courses_by_status(instructor_user)
        counts["bundles"] = seed_demo_course_bundles(instructor_user.instructor_profile)
        counts["performance_analytics"] = seed_demo_performance_analytics(
            instructor_user.instructor_profile
        )
        counts["message_threads"] = seed_demo_message_threads(
            instructor_user.instructor_profile
        )
        counts["notifications"] = seed_demo_notifications(
            instructor_user.instructor_profile
        )

        self.stdout.write(f"Seed complete. Created counts: {counts}")
