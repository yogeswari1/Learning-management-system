import os
import secrets
from decimal import Decimal

from django.conf import settings

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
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


class Command(BaseCommand):
    help = (
        "Safely seed idempotent [Demo] Instructor showcase records for an "
        "approved instructor in production when explicitly opted in."
    )

    def add_arguments(self, parser) -> None:
        parser.add_argument(
            "--confirm-production-demo-seed",
            action="store_true",
            help="Explicit opt-in required to run this production demo seed command.",
        )
        parser.add_argument(
            "--instructor-email",
            type=str,
            required=True,
            help="Exact email of the existing approved instructor.",
        )
        parser.add_argument(
            "--dry-run",
            action="store_true",
            help="Simulate seeding inside a rolled-back transaction without writing.",
        )

    def _assert_production_environment(self) -> None:
        render_env = os.environ.get("RENDER", "").strip().lower()
        if render_env not in {"true", "1"}:
            raise CommandError(
                "Refusing to run: RENDER production environment is required."
            )
        if settings.DEBUG:
            raise CommandError("Refusing to run: DEBUG must be False in production.")
        db = settings.DATABASES.get("default", {})
        host = str(db.get("HOST") or "").strip().lower()
        name = str(db.get("NAME") or "").strip().lower()
        if host in {"", "localhost", "127.0.0.1", "::1"}:
            raise CommandError(
                f"Refusing to run against local database host: '{host or 'empty'}'."
            )
        if name.startswith("test_") or "memory" in name:
            raise CommandError(f"Refusing to run against test database: '{name}'.")

    def handle(self, *args, **options) -> None:
        self._assert_production_environment()
        if not options.get("confirm_production_demo_seed"):
            raise CommandError(
                "Refusing to run without --confirm-production-demo-seed."
            )

        instructor_email = (options.get("instructor_email") or "").strip().lower()
        if not instructor_email:
            raise CommandError("--instructor-email is required.")

        dry_run = bool(options.get("dry_run"))

        instructor_user = User.objects.filter(email__iexact=instructor_email).first()
        if instructor_user is None:
            raise CommandError(
                f"Target instructor user '{instructor_email}' does not exist."
            )

        has_approved_app = InstructorApplication.objects.filter(
            applicant=instructor_user,
            status=InstructorApplication.Status.APPROVED,
        ).exists()
        if not has_approved_app:
            raise CommandError(
                f"User '{instructor_email}' does not have an approved InstructorApplication."
            )

        profile = getattr(instructor_user, "instructor_profile", None)
        if profile is None or profile.status != InstructorProfile.Status.ACTIVE:
            raise CommandError(
                f"User '{instructor_email}' does not have an active InstructorProfile."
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

        with transaction.atomic():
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
                elif course.status != spec["status"] or not (
                    course.description or ""
                ).startswith("[Demo]"):
                    raise CommandError(
                        f"Conflicting existing course '{course.title}' (status={course.status})."
                    )
                courses.append(course)

                sec1, sec_created = CourseSection.objects.get_or_create(
                    course=course,
                    order_index=1,
                    defaults={"title": "[Demo] Core Foundations"},
                )
                if sec_created:
                    counts["sections"] += 1
                elif sec1.title != "[Demo] Core Foundations":
                    raise CommandError(
                        f"Conflicting existing section in '{course.title}': '{sec1.title}'."
                    )

                for idx, lec_title in enumerate(
                    ["[Demo] Architecture Overview", "[Demo] Hands-On Implementation"],
                    start=1,
                ):
                    lec, lec_created = CourseLecture.objects.get_or_create(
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
                    elif lec.title != lec_title or lec.lecture_type != "video":
                        raise CommandError(
                            f"Conflicting existing lecture in '{course.title}': '{lec.title}'."
                        )

                asmt, asmt_created = CourseAssessment.objects.get_or_create(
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
                elif not (asmt.description or "").startswith("[Demo]") or (
                    asmt.is_published != (course.status == Course.Status.PUBLISHED)
                ):
                    raise CommandError(
                        f"Conflicting existing assessment '{asmt.title}' in '{course.title}'."
                    )

                asgn, asgn_created = CourseAssignment.objects.get_or_create(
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
                elif not (asgn.description or "").startswith("[Demo]") or asgn.max_marks != 100:
                    raise CommandError(
                        f"Conflicting existing assignment '{asgn.title}' in '{course.title}'."
                    )

            demo_learners = []
            for idx in range(1, 4):
                email = f"demo.showcase.student{idx}@hrxlms.local"
                learner = User.objects.filter(email=email).first()
                if learner is not None:
                    if not (learner.full_name or "").startswith("[Demo]"):
                        raise CommandError(
                            f"Refusing to reuse non-demo user account '{email}'."
                        )
                else:
                    learner = User.objects.create_user(
                        email=email,
                        password=secrets.token_urlsafe(24),
                        full_name=f"[Demo] Student {idx}",
                    )
                    counts["learners"] += 1
                demo_learners.append(learner)

            published_courses = [
                c for c in courses if c.status == Course.Status.PUBLISHED
            ]
            for c_idx, course in enumerate(published_courses):
                for l_idx, learner in enumerate(demo_learners):
                    progress = 100 if (c_idx + l_idx) % 2 == 0 else 55
                    status_val = "completed" if progress == 100 else "active"
                    enr, enr_created = CourseEnrollment.objects.get_or_create(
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
                    elif (
                        enr.progress_pct != progress
                        or enr.status != status_val
                        or enr.amount_paid != course.price
                    ):
                        raise CommandError(
                            f"Conflicting existing enrollment for '{learner.email}' in '{course.title}'."
                        )

                    expected_rating = 5 if l_idx % 2 == 0 else 4
                    rev, rev_created = CourseReview.objects.get_or_create(
                        course=course,
                        learner=learner,
                        defaults={
                            "rating": expected_rating,
                            "comment": f"[Demo] Clear walkthroughs and practical examples in {course.title}.",
                        },
                    )
                    if rev_created:
                        counts["reviews"] += 1
                    elif rev.rating != expected_rating or not (
                        rev.comment or ""
                    ).startswith("[Demo]"):
                        raise CommandError(
                            f"Conflicting existing review for '{learner.email}' in '{course.title}'."
                        )

                q, q_created = CourseQuestion.objects.get_or_create(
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
                elif q.status != "answered" or not (
                    q.instructor_reply or ""
                ).startswith("[Demo]"):
                    raise CommandError(
                        f"Conflicting existing question in '{course.title}'."
                    )

                ann, ann_created = CourseAnnouncement.objects.get_or_create(
                    course=course,
                    instructor=instructor_user,
                    title=f"[Demo] Welcome to {course.title[:45]}",
                    defaults={
                        "body": "[Demo] New showcase modules and practice labs are now available.",
                    },
                )
                if ann_created:
                    counts["announcements"] += 1
                elif not (ann.body or "").startswith("[Demo]"):
                    raise CommandError(
                        f"Conflicting existing announcement '{ann.title}' in '{course.title}'."
                    )

            from apps.instructors.demo_bundles import seed_demo_course_bundles
            from apps.instructors.demo_courses_catalog import seed_demo_courses_by_status
            from apps.instructors.demo_messages import seed_demo_message_threads
            from apps.instructors.demo_notifications import seed_demo_notifications
            from apps.instructors.demo_performance import seed_demo_performance_analytics

            counts["status_courses"] = seed_demo_courses_by_status(instructor_user)
            counts["bundles"] = seed_demo_course_bundles(profile)
            counts["performance_analytics"] = seed_demo_performance_analytics(profile)
            counts["message_threads"] = seed_demo_message_threads(profile)
            counts["notifications"] = seed_demo_notifications(profile)

            if dry_run:
                transaction.set_rollback(True)
                self.stdout.write(
                    f"[DRY-RUN] Rolled back. Would create counts: {counts}"
                )
                return

        self.stdout.write(f"Production demo seed complete. Created counts: {counts}")
