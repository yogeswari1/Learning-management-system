"""Idempotent demo courses across all 7 workflow statuses for Instructor Portal."""

from decimal import Decimal
from django.utils import timezone
from apps.accounts.models import User
from apps.lms.models import Course

STATUS_COURSE_TEMPLATES = {
    Course.Status.DRAFT: [
        ("Python Programming Foundations", "Development", Decimal("49.00"), "https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=800&q=80"),
        ("Java Spring Boot Microservices", "Development", Decimal("69.00"), "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=800&q=80"),
        ("UI/UX Design Systems in Figma", "Design", Decimal("54.00"), "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=800&q=80"),
        ("Yoga and Mindfulness for Creators", "Health & Fitness", Decimal("39.00"), "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=800&q=80"),
        ("Business Communication Mastery", "Business", Decimal("44.00"), "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80"),
    ],
    Course.Status.SUBMITTED: [
        ("Full Stack Web Development Bootcamp", "Development", Decimal("79.00"), "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80"),
        ("Data Science & Pandas Analytics", "Data Science", Decimal("74.00"), "https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=800&q=80"),
        ("React 19 & TypeScript Patterns", "Development", Decimal("64.00"), "https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=800&q=80"),
        ("Digital Marketing & SEO Strategy", "Marketing", Decimal("49.00"), "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80"),
        ("Music Production & Mixing Basics", "Music", Decimal("59.00"), "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=800&q=80"),
    ],
    Course.Status.UNDER_REVIEW: [
        ("Machine Learning & Scikit-Learn", "Data Science", Decimal("89.00"), "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=800&q=80"),
        ("Cybersecurity & Network Defense", "IT & Software", Decimal("84.00"), "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80"),
        ("Cloud Computing with AWS", "IT & Software", Decimal("79.00"), "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80"),
        ("SQL & PostgreSQL Performance", "Development", Decimal("59.00"), "https://images.unsplash.com/photo-1544383835-bda2bc66a55d?auto=format&fit=crop&w=800&q=80"),
        ("Leadership & Agile Management", "Business", Decimal("54.00"), "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80"),
    ],
    Course.Status.APPROVED: [
        ("Artificial Intelligence & Prompting", "Data Science", Decimal("94.00"), "https://images.unsplash.com/photo-1677442136019-21780ecad995?auto=format&fit=crop&w=800&q=80"),
        ("Next.js App Router Architecture", "Development", Decimal("69.00"), "https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=800&q=80"),
        ("Docker & Kubernetes Essentials", "IT & Software", Decimal("74.00"), "https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80"),
        ("Product Design & Prototyping", "Design", Decimal("59.00"), "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=800&q=80"),
        ("Public Speaking & Presentation", "Personal Development", Decimal("44.00"), "https://images.unsplash.com/photo-1475721027785-f74eccf877e2?auto=format&fit=crop&w=800&q=80"),
    ],
    Course.Status.PUBLISHED: [
        ("Python for Data Science & AI", "Data Science", Decimal("89.00"), "https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=800&q=80"),
        ("Core Java & Object-Oriented Design", "Development", Decimal("69.00"), "https://images.unsplash.com/photo-1517694712202-14dd9538aa97?auto=format&fit=crop&w=800&q=80"),
        ("Modern HTML, CSS & JavaScript", "Development", Decimal("49.00"), "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80"),
        ("Vinyasa Yoga Flow Fundamentals", "Health & Fitness", Decimal("39.00"), "https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=800&q=80"),
        ("Acoustic Guitar & Songwriting", "Music", Decimal("49.00"), "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80"),
    ],
    Course.Status.REJECTED: [
        ("Quick Intro to Web Scraping", "Development", Decimal("29.00"), "https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=800&q=80"),
        ("Basic Audio Recording Setup", "Music", Decimal("24.00"), "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?auto=format&fit=crop&w=800&q=80"),
        ("Social Media Ads Crash Course", "Marketing", Decimal("34.00"), "https://images.unsplash.com/photo-1460925895917-afdab827c52f?auto=format&fit=crop&w=800&q=80"),
        ("Introductory Ethical Hacking", "IT & Software", Decimal("49.00"), "https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80"),
        ("Time Management for Remote Teams", "Business", Decimal("29.00"), "https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80"),
    ],
    Course.Status.ARCHIVED: [
        ("Legacy AngularJS Migration Guide", "Development", Decimal("39.00"), "https://images.unsplash.com/photo-1498050108023-c5249f4df085?auto=format&fit=crop&w=800&q=80"),
        ("Python 2 to 3 Upgrade Workshop", "Development", Decimal("29.00"), "https://images.unsplash.com/photo-1526379095098-d400fd0bf935?auto=format&fit=crop&w=800&q=80"),
        ("Classic Photoshop CS6 Essentials", "Design", Decimal("34.00"), "https://images.unsplash.com/photo-1561070791-2526d30994b5?auto=format&fit=crop&w=800&q=80"),
        ("Intro to Relational Modeling", "IT & Software", Decimal("39.00"), "https://images.unsplash.com/photo-1544383835-bda2bc66a55d?auto=format&fit=crop&w=800&q=80"),
        ("Office Productivity 2020 Suite", "Business", Decimal("29.00"), "https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=800&q=80"),
    ],
}


def seed_demo_courses_by_status(instructor_user: User) -> int:
    """Create idempotent [Demo] courses across all 7 statuses."""
    created_count = 0
    now = timezone.now()
    for status_value, items in STATUS_COURSE_TEMPLATES.items():
        for title, category, price, thumb in items:
            _, created = Course.objects.get_or_create(
                instructor=instructor_user,
                title=f"[Demo] {title}",
                defaults={
                    "description": f"[Demo] Comprehensive {title} curriculum with hands-on exercises and real-world projects.",
                    "category": category,
                    "price": price,
                    "thumbnail_url": thumb,
                    "status": status_value,
                    "published_at": now if status_value == Course.Status.PUBLISHED else None,
                    "review_notes": (
                        "Please add higher-resolution audio to Lecture 2."
                        if status_value == Course.Status.REJECTED
                        else ""
                    ),
                },
            )
            if created:
                created_count += 1
    return created_count
