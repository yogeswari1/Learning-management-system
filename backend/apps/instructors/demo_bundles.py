"""Idempotent demo course bundle seeding helper."""

from decimal import Decimal

from apps.instructors.models import InstructorProfile
from apps.lms.models import Course, CourseBundle

DEMO_COURSE_BUNDLES = [
    {
        "title": "Full Stack Web Development",
        "description": "Master modern frontend and backend web development from HTML/CSS to React, Node.js, and MongoDB.",
        "thumbnail_url": "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80",
        "bundle_price": Decimal("149.00"),
        "status": CourseBundle.Status.PUBLISHED,
        "course_titles": [
            "HTML & CSS Fundamentals",
            "JavaScript for Beginners",
            "React.js Complete Course",
            "Node.js and Express",
            "MongoDB Fundamentals",
        ],
    },
    {
        "title": "Python Programming Masterclass",
        "description": "Go from Python basics to advanced data structures, Django web applications, and production REST APIs.",
        "thumbnail_url": "https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=800&q=80",
        "bundle_price": Decimal("129.00"),
        "status": CourseBundle.Status.PUBLISHED,
        "course_titles": [
            "Python Basics",
            "Advanced Python Programming",
            "Python Data Structures",
            "Django Web Development",
            "REST API Development",
        ],
    },
    {
        "title": "Data Science & AI",
        "description": "Build real-world analytics, machine learning, deep learning, and generative AI solutions with Python.",
        "thumbnail_url": "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80",
        "bundle_price": Decimal("179.00"),
        "status": CourseBundle.Status.PUBLISHED,
        "course_titles": [
            "Python for Data Science",
            "Statistics and Data Analysis",
            "Machine Learning Fundamentals",
            "Deep Learning Basics",
            "Introduction to Generative AI",
        ],
    },
    {
        "title": "UI/UX Design Professional",
        "description": "Design intuitive digital products with Figma, responsive layouts, and scalable design systems.",
        "thumbnail_url": "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=800&q=80",
        "bundle_price": Decimal("119.00"),
        "status": CourseBundle.Status.PUBLISHED,
        "course_titles": [
            "UI/UX Design Fundamentals",
            "Figma for Beginners",
            "Advanced Figma",
            "Responsive Web Design",
            "Design Systems",
        ],
    },
    {
        "title": "Java Full Stack Development",
        "description": "Develop enterprise-grade Java applications with Spring Boot, MySQL, and full-stack architecture.",
        "thumbnail_url": "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=800&q=80",
        "bundle_price": Decimal("159.00"),
        "status": CourseBundle.Status.DRAFT,
        "course_titles": [
            "Core Java",
            "Advanced Java",
            "Spring Boot",
            "MySQL Database",
            "Full Stack Java Project",
        ],
    },
]


def seed_demo_course_bundles(
    profile: InstructorProfile,
    fallback_courses: list[Course] | None = None,
) -> int:
    """Create the 5 demo course bundles idempotently using existing courses."""
    all_courses = list(Course.objects.all())
    by_lower_title = {course.title.strip().lower(): course for course in all_courses}
    fallback_pool = list(fallback_courses or all_courses)
    created_count = 0

    for bundle_def in DEMO_COURSE_BUNDLES:
        bundle, created = CourseBundle.objects.get_or_create(
            instructor=profile,
            title=bundle_def["title"],
            defaults={
                "description": bundle_def["description"],
                "thumbnail_url": bundle_def["thumbnail_url"],
                "bundle_price": bundle_def["bundle_price"],
                "status": bundle_def["status"],
            },
        )
        if created:
            created_count += 1
            matched: list[Course] = []
            for title in bundle_def["course_titles"]:
                course = by_lower_title.get(title.strip().lower())
                if course and course not in matched:
                    matched.append(course)
            if not matched and fallback_pool:
                matched = fallback_pool[:3]
            if matched:
                bundle.courses.set(matched)

    return created_count
