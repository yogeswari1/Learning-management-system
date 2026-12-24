"""Idempotent demo notifications seeding for Instructor Portal."""

from apps.instructors.models import InstructorProfile
from apps.lms.models import InstructorNotification

DEMO_NOTIFICATIONS = [
    ("New learner message", "Aarav Sharma sent a question in [Demo] Python Programming Foundations.", "message", "/instructor/messages", False),
    ("New Q&A question", "Sneha Iyer asked a question about Jupyter datasets in Data Science.", "qa", "/instructor/qa", False),
    ("Assignment submission", "Priya Nair submitted REST API Authentication Assignment.", "assignment", "/instructor/assignments", False),
    ("Course approved", "[Demo] Artificial Intelligence & Prompting was approved by Super Admin.", "course", "/instructor/courses", True),
    ("New 5-star review", "Rohan Verma left a 5.0★ review on React 19 & TypeScript Patterns.", "review", "/instructor/performance/reviews", True),
    ("New learner enrollment", "4 new learners enrolled in your published courses today.", "enrollment", "/instructor/performance/students", True),
]


def seed_demo_notifications(profile: InstructorProfile) -> int:
    """Create 6 realistic demo notifications idempotently."""
    created_count = 0
    for title, message, ntype, target_url, is_read in DEMO_NOTIFICATIONS:
        _, created = InstructorNotification.objects.get_or_create(
            instructor=profile,
            title=title,
            defaults={
                "message": message,
                "notification_type": ntype,
                "target_url": target_url,
                "is_read": is_read,
                "is_demo": True,
            },
        )
        if created:
            created_count += 1
    return created_count
