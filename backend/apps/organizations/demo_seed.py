"""Controlled, idempotent demonstration data seeder for HRX Business Organizations."""

from __future__ import annotations

from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify

from apps.categories.models import Category
from apps.courses.models import Course
from apps.enrollments.models import Enrollment

from .models import (
    BusinessActivityLog,
    BusinessCourseAssignment,
    BusinessEmployeeAssignment,
    BusinessEmployeeAssignmentSubmission,
    BusinessQuiz,
    BusinessQuizAttempt,
    Department,
    LearningPath,
    LearningPathAssignment,
    LearningPathCourse,
    Organization,
    OrganizationMembership,
    Team,
)

User = get_user_model()

DEMO_EMAIL_SUFFIX = "@demo.hrxbusiness.local"
DEMO_PREFIX = "[Demo] "
DEMO_EMP_CODE_PREFIX = "DEMO-EMP-"


def _demo_email(slug: str, org: Organization) -> str:
    short_org = str(org.id).split("-")[0]
    return f"{slug}.{short_org}{DEMO_EMAIL_SUFFIX}"


def has_organization_demo_data(org: Organization) -> bool:
    return (
        OrganizationMembership.objects.filter(
            organization=org, employee_code__startswith=DEMO_EMP_CODE_PREFIX
        ).exists()
        or BusinessEmployeeAssignment.objects.filter(
            organization=org, title__startswith=DEMO_PREFIX
        ).exists()
        or BusinessQuiz.objects.filter(
            organization=org, title__startswith=DEMO_PREFIX
        ).exists()
        or LearningPath.objects.filter(
            organization=org, title__startswith=DEMO_PREFIX
        ).exists()
    )


@transaction.atomic
def seed_organization_demo_data(org: Organization, actor) -> dict[str, int]:
    """Populate realistic, clearly-tagged demo data for an organization without duplicates."""
    today = timezone.localdate()
    now = timezone.now()

    # 1. Categories & Published Demo Courses
    course_specs = [
        {
            "category": "Python",
            "title": "[Demo] Enterprise Python & Automation",
            "description": "Master Python data pipelines, REST API integration, and automated testing for enterprise teams.",
            "duration_minutes": 240,
        },
        {
            "category": "Cloud Computing",
            "title": "[Demo] Cloud Architecture & Kubernetes",
            "description": "Design resilient cloud workloads with containers, IAM security, and CI/CD delivery pipelines.",
            "duration_minutes": 300,
        },
        {
            "category": "Data Science",
            "title": "[Demo] Applied Data Analytics & BI",
            "description": "Turn operational datasets into executive dashboards, KPIs, and forecasting models.",
            "duration_minutes": 210,
        },
        {
            "category": "Leadership",
            "title": "[Demo] Engineering Leadership & Agile",
            "description": "Lead cross-functional software teams, run effective 1:1s, and align delivery with business OKRs.",
            "duration_minutes": 150,
        },
        {
            "category": "Cybersecurity",
            "title": "[Demo] Enterprise Security & OWASP",
            "description": "Identify and mitigate OWASP Top 10 vulnerabilities, API auth risks, and cloud misconfigurations.",
            "duration_minutes": 180,
        },
    ]

    demo_courses: list[Course] = []
    for spec in course_specs:
        cat, _ = Category.objects.get_or_create(
            slug=slugify(spec["category"]),
            defaults={
                "name": spec["category"],
                "description": f"{spec['category']} enterprise courses",
                "status": Category.Status.ACTIVE,
            },
        )
        course, _ = Course.objects.get_or_create(
            title=spec["title"],
            defaults={
                "description": spec["description"],
                "category": cat,
                "instructor": actor,
                "duration_minutes": spec["duration_minutes"],
                "status": Course.Status.PUBLISHED,
            },
        )
        if course.status != Course.Status.PUBLISHED:
            course.status = Course.Status.PUBLISHED
            course.save(update_fields=["status"])
        demo_courses.append(course)

    # 2. Departments & Teams
    dept_eng, _ = Department.objects.get_or_create(
        organization=org,
        name="[Demo] Engineering",
        defaults={"description": "Software, cloud, and platform engineering teams"},
    )
    dept_ops, _ = Department.objects.get_or_create(
        organization=org,
        name="[Demo] Product & Operations",
        defaults={"description": "Product management, analytics, and business operations"},
    )

    team_platform, _ = Team.objects.get_or_create(
        organization=org,
        name="[Demo] Platform Team",
        defaults={"department": dept_eng, "description": "Backend & cloud infrastructure"},
    )
    team_analytics, _ = Team.objects.get_or_create(
        organization=org,
        name="[Demo] Data & Ops Team",
        defaults={"department": dept_ops, "description": "BI, data science, and leadership"},
    )

    # 3. Sample Employees (respecting org isolation & deterministic demo emails)
    emp_specs = [
        {
            "slug": "ananya.sharma",
            "name": "Ananya Sharma",
            "job_title": "Senior Backend Engineer",
            "code": f"{DEMO_EMP_CODE_PREFIX}001",
            "dept": dept_eng,
            "team": team_platform,
        },
        {
            "slug": "rohan.verma",
            "name": "Rohan Verma",
            "job_title": "Cloud DevOps Specialist",
            "code": f"{DEMO_EMP_CODE_PREFIX}002",
            "dept": dept_eng,
            "team": team_platform,
        },
        {
            "slug": "priya.nair",
            "name": "Priya Nair",
            "job_title": "Lead Data Analyst",
            "code": f"{DEMO_EMP_CODE_PREFIX}003",
            "dept": dept_ops,
            "team": team_analytics,
        },
        {
            "slug": "vikram.patel",
            "name": "Vikram Patel",
            "job_title": "Engineering Manager",
            "code": f"{DEMO_EMP_CODE_PREFIX}004",
            "dept": dept_ops,
            "team": team_analytics,
        },
    ]

    demo_users = []
    for spec in emp_specs:
        email = _demo_email(spec["slug"], org)
        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                "full_name": spec["name"],
                "is_active": True,
            },
        )
        if created:
            user.set_password("DemoEmployee!2026")
            user.save()
        OrganizationMembership.objects.get_or_create(
            organization=org,
            user=user,
            defaults={
                "role": OrganizationMembership.Role.EMPLOYEE,
                "department": spec["dept"],
                "team": spec["team"],
                "job_title": spec["job_title"],
                "employee_code": spec["code"],
                "is_active": True,
            },
        )
        demo_users.append(user)

    # 4. Enrollments & Course Assignments (including actor so My Learning is populated)
    enrollment_matrix = [
        (demo_users[0], demo_courses[0], 100, Enrollment.Status.COMPLETED),
        (demo_users[0], demo_courses[1], 70, Enrollment.Status.ACTIVE),
        (demo_users[1], demo_courses[1], 100, Enrollment.Status.COMPLETED),
        (demo_users[1], demo_courses[4], 45, Enrollment.Status.ACTIVE),
        (demo_users[2], demo_courses[2], 80, Enrollment.Status.ACTIVE),
        (demo_users[3], demo_courses[3], 100, Enrollment.Status.COMPLETED),
        (actor, demo_courses[0], 60, Enrollment.Status.ACTIVE),
        (actor, demo_courses[3], 100, Enrollment.Status.COMPLETED),
    ]
    for learner, course, pct, st in enrollment_matrix:
        enr, _ = Enrollment.objects.get_or_create(
            learner=learner,
            course=course,
            defaults={
                "status": st,
                "progress_percent": pct,
                "completed_at": now - timedelta(days=2) if st == Enrollment.Status.COMPLETED else None,
            },
        )
        if enr.progress_percent < pct:
            enr.progress_percent = pct
            enr.status = st
            if st == Enrollment.Status.COMPLETED and not enr.completed_at:
                enr.completed_at = now - timedelta(days=2)
            enr.save()

    course_assign_specs = [
        (demo_courses[0], demo_users[0], None, today + timedelta(days=10), "Complete core Python track"),
        (demo_courses[1], None, team_platform, today + timedelta(days=14), "Platform team Q1 cloud readiness"),
        (demo_courses[2], demo_users[2], None, today + timedelta(days=7), "Analytics upskilling milestone"),
        (demo_courses[3], actor, None, today + timedelta(days=21), "Leadership readiness track"),
        (demo_courses[4], demo_users[1], None, today + timedelta(days=5), "Mandatory security refresher"),
    ]
    for course, u, t, due, msg in course_assign_specs:
        BusinessCourseAssignment.objects.get_or_create(
            organization=org,
            course=course,
            assignee_user=u,
            assignee_team=t,
            defaults={
                "assigned_by": actor,
                "due_date": due,
                "message": f"[Demo] {msg}",
                "is_mandatory": True,
            },
        )

    # 5. Learning Paths
    lp1, _ = LearningPath.objects.get_or_create(
        organization=org,
        title="[Demo] Full Stack & Cloud Engineer Path",
        defaults={
            "description": "Structured sequence covering Enterprise Python, Cloud Architecture, and Security.",
            "category": "Engineering",
            "level": LearningPath.Level.INTERMEDIATE,
            "estimated_hours": 12,
            "is_published": True,
            "created_by": actor,
        },
    )
    for idx, c in enumerate([demo_courses[0], demo_courses[1], demo_courses[4]], start=1):
        LearningPathCourse.objects.get_or_create(
            learning_path=lp1,
            course=c,
            defaults={"order_index": idx, "is_required": True},
        )
    LearningPathAssignment.objects.get_or_create(
        organization=org,
        learning_path=lp1,
        assignee_user=actor,
        defaults={"assigned_by": actor, "due_date": today + timedelta(days=30), "message": "[Demo] Core engineering track"},
    )
    LearningPathAssignment.objects.get_or_create(
        organization=org,
        learning_path=lp1,
        assignee_team=team_platform,
        defaults={"assigned_by": actor, "due_date": today + timedelta(days=30), "message": "[Demo] Team onboarding path"},
    )

    # 6. Assignments (Pending, Submitted, Overdue, Graded)
    assign_specs = [
        {
            "title": "[Demo] Python API Automation Project",
            "course": demo_courses[0],
            "user": demo_users[0],
            "due_date": today + timedelta(days=5),
            "sub_status": BusinessEmployeeAssignmentSubmission.Status.GRADED,
            "sub_text": "Implemented REST client with retry logic and pytest suite.",
            "score": 94,
            "feedback": "Clean code structure and thorough test coverage.",
        },
        {
            "title": "[Demo] Kubernetes Deployment Manifests",
            "course": demo_courses[1],
            "user": demo_users[1],
            "due_date": today + timedelta(days=3),
            "sub_status": BusinessEmployeeAssignmentSubmission.Status.SUBMITTED,
            "sub_text": "Uploaded deployment YAML, HPA rules, and ingress TLS config.",
            "score": None,
            "feedback": "",
        },
        {
            "title": "[Demo] Executive KPI Dashboard Spec",
            "course": demo_courses[2],
            "user": demo_users[2],
            "due_date": today - timedelta(days=3),
            "sub_status": BusinessEmployeeAssignmentSubmission.Status.PENDING,
            "sub_text": "",
            "score": None,
            "feedback": "",
        },
        {
            "title": "[Demo] OWASP Threat Modeling Exercise",
            "course": demo_courses[4],
            "user": demo_users[3],
            "due_date": today + timedelta(days=9),
            "sub_status": BusinessEmployeeAssignmentSubmission.Status.PENDING,
            "sub_text": "",
            "score": None,
            "feedback": "",
        },
    ]
    for spec in assign_specs:
        ba, _ = BusinessEmployeeAssignment.objects.get_or_create(
            organization=org,
            course=spec["course"],
            title=spec["title"],
            defaults={
                "assignee_user": spec["user"],
                "assigned_by": actor,
                "description": f"Practical enterprise deliverable for {spec['course'].title}.",
                "instructions": "Submit your solution summary and repository/document link.",
                "max_marks": 100,
                "due_date": spec["due_date"],
            },
        )
        BusinessEmployeeAssignmentSubmission.objects.get_or_create(
            assignment=ba,
            employee=spec["user"],
            defaults={
                "status": spec["sub_status"],
                "submission_text": spec["sub_text"],
                "submitted_at": now - timedelta(days=1) if spec["sub_status"] != "pending" else None,
                "score": spec["score"],
                "feedback": spec["feedback"],
                "graded_at": now if spec["sub_status"] == "graded" else None,
                "graded_by": actor if spec["sub_status"] == "graded" else None,
            },
        )

    # 7. Quizzes & Attempts
    quiz_specs = [
        {
            "title": "[Demo] Python Fundamentals Assessment",
            "course": demo_courses[0],
            "passing": 70,
            "mins": 20,
            "attempts": [
                (demo_users[0], BusinessQuizAttempt.Status.COMPLETED, 92, True),
                (demo_users[1], BusinessQuizAttempt.Status.COMPLETED, 84, True),
                (demo_users[2], BusinessQuizAttempt.Status.PENDING, None, False),
            ],
        },
        {
            "title": "[Demo] Cloud Security & OWASP Quiz",
            "course": demo_courses[4],
            "passing": 75,
            "mins": 25,
            "attempts": [
                (demo_users[1], BusinessQuizAttempt.Status.COMPLETED, 64, False),
                (demo_users[3], BusinessQuizAttempt.Status.COMPLETED, 88, True),
            ],
        },
        {
            "title": "[Demo] Engineering Leadership Check",
            "course": demo_courses[3],
            "passing": 70,
            "mins": 15,
            "attempts": [
                (demo_users[3], BusinessQuizAttempt.Status.COMPLETED, 95, True),
            ],
        },
    ]
    for qspec in quiz_specs:
        quiz, _ = BusinessQuiz.objects.get_or_create(
            organization=org,
            course=qspec["course"],
            title=qspec["title"],
            defaults={
                "created_by": actor,
                "description": f"Knowledge check for {qspec['course'].title}.",
                "passing_score_pct": qspec["passing"],
                "time_limit_minutes": qspec["mins"],
                "is_published": True,
            },
        )
        for emp, st, score, passed in qspec["attempts"]:
            BusinessQuizAttempt.objects.get_or_create(
                quiz=quiz,
                employee=emp,
                defaults={
                    "status": st,
                    "score_pct": score,
                    "passed": passed,
                    "completed_at": now - timedelta(days=1) if st == BusinessQuizAttempt.Status.COMPLETED else None,
                },
            )

    # 8. Activity Logs (for Analytics & Weekly Learning Hours)
    if not BusinessActivityLog.objects.filter(
        organization=org, action__startswith=DEMO_PREFIX
    ).exists():
        activity_rows = [
            (demo_users[0], "[Demo] Completed Course", "course", demo_courses[0].title, 120),
            (demo_users[1], "[Demo] Completed Course", "course", demo_courses[1].title, 180),
            (demo_users[2], "[Demo] Studied Module", "course", demo_courses[2].title, 95),
            (demo_users[3], "[Demo] Completed Course", "course", demo_courses[3].title, 90),
            (actor, "[Demo] Assigned Learning Path", "learning_path", lp1.title, 30),
        ]
        for emp, action, ttype, tname, mins in activity_rows:
            BusinessActivityLog.objects.create(
                organization=org,
                actor=emp,
                action=action,
                target_type=ttype,
                target_name=tname,
                learning_minutes=mins,
            )

    return {
        "courses": len(demo_courses),
        "employees": len(demo_users),
        "assignments": len(assign_specs),
        "quizzes": len(quiz_specs),
    }


@transaction.atomic
def clear_organization_demo_data(org: Organization) -> dict[str, int]:
    """Remove only tagged demonstration records for an organization, preserving genuine records."""
    deleted_assignments, _ = BusinessEmployeeAssignment.objects.filter(
        organization=org, title__startswith=DEMO_PREFIX
    ).delete()
    deleted_quizzes, _ = BusinessQuiz.objects.filter(
        organization=org, title__startswith=DEMO_PREFIX
    ).delete()
    deleted_paths, _ = LearningPath.objects.filter(
        organization=org, title__startswith=DEMO_PREFIX
    ).delete()
    deleted_course_assigns, _ = BusinessCourseAssignment.objects.filter(
        organization=org, message__startswith=DEMO_PREFIX
    ).delete()
    deleted_logs, _ = BusinessActivityLog.objects.filter(
        organization=org, action__startswith=DEMO_PREFIX
    ).delete()

    demo_members = OrganizationMembership.objects.filter(
        organization=org, employee_code__startswith=DEMO_EMP_CODE_PREFIX
    )
    demo_user_ids = list(demo_members.values_list("user_id", flat=True))
    deleted_members, _ = demo_members.delete()
    if demo_user_ids:
        Enrollment.objects.filter(learner_id__in=demo_user_ids).delete()

    Team.objects.filter(organization=org, name__startswith=DEMO_PREFIX).delete()
    Department.objects.filter(organization=org, name__startswith=DEMO_PREFIX).delete()

    return {
        "deleted_members": deleted_members,
        "deleted_assignments": deleted_assignments,
        "deleted_quizzes": deleted_quizzes,
        "deleted_paths": deleted_paths,
        "deleted_course_assignments": deleted_course_assigns,
        "deleted_logs": deleted_logs,
    }
