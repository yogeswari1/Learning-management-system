
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.text import slugify

from apps.categories.models import Category
from apps.courses.models import Course


COURSES = [
    {
        "title": "Python Programming for Beginners",
        "description": "Master clean Python 3.12 syntax, data structures, OOP architecture, testing with pytest, and automation scripts.",
        "category": "Python Programming",
        "level": "Beginner",
        "duration_minutes": 960,
    },
    {
        "title": "Data Structures and Algorithms Using Python",
        "description": "Master trees, graphs, dynamic programming, async Python backend APIs, and PostgreSQL algorithmic problem solving.",
        "category": "Python Programming",
        "level": "Intermediate",
        "duration_minutes": 840,
    },
    {
        "title": "Full Stack Development with React and Django",
        "description": "Architect complete enterprise web platforms uniting React TypeScript frontends with secure Django REST backends.",
        "category": "Full Stack Web Development",
        "level": "Intermediate",
        "duration_minutes": 1440,
    },
    {
        "title": "Node.js Backend Development",
        "description": "Build resilient Node.js and TypeScript web applications with clean REST contracts, PostgreSQL transactions, caching, and CI workflows.",
        "category": "Full Stack Web Development",
        "level": "Advanced",
        "duration_minutes": 1200,
    },
    {
        "title": "Enterprise Java & Spring Boot Development",
        "description": "Develop scalable enterprise services using Java 21 virtual threads, Spring Security, JPA, and Clean Architecture.",
        "category": "Java Development",
        "level": "Intermediate",
        "duration_minutes": 1140,
    },
    {
        "title": "React.js Frontend Development",
        "description": "Craft accessible, responsive React 19 interfaces with TypeScript, Tailwind CSS, routing, and Vitest test coverage.",
        "category": "React.js",
        "level": "Beginner",
        "duration_minutes": 780,
    },
    {
        "title": "Data Science with Python",
        "description": "Transform raw enterprise datasets into actionable forecasts with Python, pandas, NumPy, SQL window analytics, and charts.",
        "category": "Data Science",
        "level": "Beginner",
        "duration_minutes": 900,
    },
    {
        "title": "Artificial Intelligence Essentials",
        "description": "Design retrieval-augmented AI workflows, prompt evaluation harnesses, guardrails, and structured tool agents.",
        "category": "Artificial Intelligence",
        "level": "Advanced",
        "duration_minutes": 1080,
    },
    {
        "title": "Deep Learning with Python",
        "description": "Train neural networks and gradient-boosted Python models, track feature drift, and deploy reproducible inference pipelines.",
        "category": "Machine Learning",
        "level": "Intermediate",
        "duration_minutes": 1020,
    },
    {
        "title": "Machine Learning Fundamentals",
        "description": "Build mathematical intuition for regression, classification, validation metrics, and clean model evaluation.",
        "category": "Machine Learning",
        "level": "Beginner",
        "duration_minutes": 660,
    },
    {
        "title": "Linux and System Administration",
        "description": "Understand distributed Linux cloud hosts, VPC networking, IAM boundaries, load balancing, and resilient multi-zone operations.",
        "category": "Cloud Computing",
        "level": "Beginner",
        "duration_minutes": 720,
    },
    {
        "title": "AWS Solutions & Serverless Architecture",
        "description": "Deploy production workloads on AWS ECS, Lambda, RDS PostgreSQL, S3, and CloudWatch observability stacks.",
        "category": "AWS",
        "level": "Intermediate",
        "duration_minutes": 1140,
    },
    {
        "title": "Docker, Kubernetes & CI/CD Pipelines",
        "description": "Automate DevOps CI/CD delivery pipelines, container image hardening, Terraform IaC, and zero-downtime Kubernetes rollouts.",
        "category": "DevOps",
        "level": "Intermediate",
        "duration_minutes": 1080,
    },
    {
        "title": "Cybersecurity Fundamentals",
        "description": "Harden APIs against OWASP Top 10 threats, enforce JWT token rotation, audit secrets, and lead incident response.",
        "category": "Cybersecurity",
        "level": "Intermediate",
        "duration_minutes": 900,
    },
    {
        "title": "UI/UX Design with Figma",
        "description": "Create scalable component tokens, WCAG-compliant SaaS workflows, responsive grid layouts, and interactive Figma prototypes.",
        "category": "UI/UX Design",
        "level": "Beginner",
        "duration_minutes": 600,
    },
    {
        "title": "Network Security and Administration",
        "description": "Combine cloud zero-trust network governance, VPC segmentation, and identity-aware workload policies across AWS environments.",
        "category": "Cloud Computing",
        "level": "Advanced",
        "duration_minutes": 720,
    },
]

LEVEL_PRICES = {
    "Beginner": Decimal("499.00"),
    "Intermediate": Decimal("699.00"),
    "Advanced": Decimal("899.00"),
}


class Command(BaseCommand):
    help = "Import the sample marketplace courses as published INR courses."

    @transaction.atomic
    def handle(self, *args, **options):
        created_count = 0
        updated_count = 0

        for item in COURSES:
            category_name = item["category"]
            category_slug = slugify(category_name)

            category, _ = Category.objects.get_or_create(
                name=category_name,
                defaults={
                    "slug": category_slug,
                    "description": f"{category_name} courses",
                    "status": "active",
                },
            )

            course = Course.objects.filter(title=item["title"]).first()

            course_fields = {
                "description": item["description"],
                "category": category,
                "price": LEVEL_PRICES[item["level"]],
                "currency": "INR",
                "duration_minutes": item["duration_minutes"],
                "status": "published",
            }

            if course:
                for field, value in course_fields.items():
                    setattr(course, field, value)
                course.save()
                updated_count += 1
                action = "Updated"
            else:
                course = Course.objects.create(
                    title=item["title"],
                    instructor=None,
                    **course_fields,
                )
                created_count += 1
                action = "Created"

            self.stdout.write(
                f"{action}: {course.title} | "
                f"{item['level']} | ₹{course.price} | ID: {course.id}"
            )

        self.stdout.write(self.style.SUCCESS(
            f"\nImport completed. Created: {created_count}, "
            f"Updated: {updated_count}, Total in catalogue: "
            f"{Course.objects.count()}"
        ))
