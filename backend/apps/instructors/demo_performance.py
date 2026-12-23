"""Idempotent demo performance analytics seeding for Engagement, Content Quality, and Traffic & Conversion."""

from apps.instructors.models import InstructorProfile
from apps.lms.models import Course, InstructorPerformanceAnalytics


def seed_demo_performance_analytics(profile: InstructorProfile) -> int:
    """Create demo Engagement, Content Quality, and Traffic & Conversion analytics idempotently."""
    courses = list(
        Course.objects.filter(instructor=profile.user).order_by("-created_at")[:6]
    )
    course_titles = [c.title for c in courses] or [
        "Full Stack Web Development",
        "Python Programming Masterclass",
        "Data Science & AI",
        "UI/UX Design Professional",
    ]

    engagement_courses = []
    for idx, title in enumerate(course_titles):
        engagement_courses.append(
            {
                "course_title": title,
                "active_learners": max(35, 92 - idx * 12),
                "completion_rate": max(64, 86 - idx * 4),
                "avg_learning_hours": round(max(4.2, 7.8 - idx * 0.6), 1),
                "assignment_submission_rate": max(70, 88 - idx * 3),
                "quiz_participation_rate": max(76, 93 - idx * 3),
            }
        )

    quality_courses = []
    for idx, title in enumerate(course_titles):
        quality_courses.append(
            {
                "course_title": title,
                "overall_score": max(84, 96 - idx * 2),
                "rating": round(max(4.3, 4.8 - idx * 0.1), 1),
                "video_quality": max(88, 97 - idx * 2),
                "audio_quality": max(85, 94 - idx * 2),
                "course_structure": max(82, 92 - idx * 2),
                "assessment_quality": max(84, 94 - idx * 2),
                "lecture_completion_rate": max(70, 84 - idx * 3),
            }
        )

    traffic_courses = []
    for idx, title in enumerate(course_titles):
        visitors = max(1200, 4200 - idx * 650)
        enrollments = max(65, 245 - idx * 38)
        traffic_courses.append(
            {
                "course_title": title,
                "visitors": visitors,
                "page_views": int(visitors * 1.48),
                "enrollments": enrollments,
                "conversion_rate": round((enrollments / visitors) * 100, 2),
                "ctr": round(max(5.1, 7.6 - idx * 0.4), 1),
            }
        )

    _, created = InstructorPerformanceAnalytics.objects.get_or_create(
        instructor=profile,
        defaults={
            "is_demo": True,
            "engagement_data": {
                "summary": {
                    "total_learners": 320,
                    "active_learners": 245,
                    "completion_rate": 78,
                    "avg_learning_hours": 6.5,
                    "lecture_engagement_rate": 84,
                    "assignment_submission_rate": 82,
                    "quiz_participation_rate": 88,
                    "retention_rate": 85,
                },
                "weekly_trends": [
                    {"label": "Mon", "active_learners": 182, "engagement_rate": 74, "hours": 5.8},
                    {"label": "Tue", "active_learners": 210, "engagement_rate": 79, "hours": 6.2},
                    {"label": "Wed", "active_learners": 234, "engagement_rate": 83, "hours": 6.7},
                    {"label": "Thu", "active_learners": 245, "engagement_rate": 86, "hours": 7.1},
                    {"label": "Fri", "active_learners": 228, "engagement_rate": 81, "hours": 6.5},
                    {"label": "Sat", "active_learners": 195, "engagement_rate": 76, "hours": 6.0},
                    {"label": "Sun", "active_learners": 176, "engagement_rate": 72, "hours": 5.5},
                ],
                "monthly_trends": [
                    {"label": "Jul", "active_learners": 190, "engagement_rate": 71, "hours": 5.4},
                    {"label": "Aug", "active_learners": 208, "engagement_rate": 74, "hours": 5.8},
                    {"label": "Sep", "active_learners": 221, "engagement_rate": 76, "hours": 6.1},
                    {"label": "Oct", "active_learners": 232, "engagement_rate": 79, "hours": 6.3},
                    {"label": "Nov", "active_learners": 239, "engagement_rate": 81, "hours": 6.4},
                    {"label": "Dec", "active_learners": 245, "engagement_rate": 84, "hours": 6.5},
                ],
                "course_comparison": engagement_courses,
            },
            "content_quality_data": {
                "summary": {
                    "overall_score": 92,
                    "avg_rating": 4.6,
                    "video_quality": 95,
                    "audio_quality": 90,
                    "course_structure": 88,
                    "assessment_quality": 91,
                    "lecture_completion_rate": 79,
                },
                "rating_distribution": [
                    {"stars": 5, "count": 148, "percentage": 68},
                    {"stars": 4, "count": 50, "percentage": 23},
                    {"stars": 3, "count": 13, "percentage": 6},
                    {"stars": 2, "count": 4, "percentage": 2},
                    {"stars": 1, "count": 2, "percentage": 1},
                ],
                "course_comparison": quality_courses,
                "recommendations": [
                    {
                        "title": "Add downloadable cheat sheets to Section 3",
                        "impact": "High",
                        "detail": "Learners frequently bookmark syntax reference lectures; adding PDF summaries can lift completion by ~6%.",
                    },
                    {
                        "title": "Normalize audio gain in legacy intro clips",
                        "impact": "Medium",
                        "detail": "Two early lectures sit 3dB below your course average; normalizing audio keeps your Audio Quality above 92%.",
                    },
                    {
                        "title": "Include a 5-question checkpoint quiz after Module 2",
                        "impact": "Medium",
                        "detail": "Courses with mid-module quizzes show 11% higher retention through final projects.",
                    },
                ],
            },
            "traffic_conversion_data": {
                "summary": {
                    "total_visitors": 12500,
                    "unique_visitors": 8400,
                    "page_views": 18600,
                    "impressions": 183800,
                    "ctr": 6.8,
                    "enrollments": 720,
                    "conversion_rate": 5.76,
                },
                "traffic_sources": [
                    {"source": "Organic Search", "percentage": 35, "visitors": 4375},
                    {"source": "Direct", "percentage": 30, "visitors": 3750},
                    {"source": "Social Media", "percentage": 20, "visitors": 2500},
                    {"source": "Referral", "percentage": 15, "visitors": 1875},
                ],
                "daily_trends": [
                    {"label": "Mon", "visitors": 1620, "enrollments": 92},
                    {"label": "Tue", "visitors": 1780, "enrollments": 104},
                    {"label": "Wed", "visitors": 1890, "enrollments": 112},
                    {"label": "Thu", "visitors": 1950, "enrollments": 118},
                    {"label": "Fri", "visitors": 1840, "enrollments": 106},
                    {"label": "Sat", "visitors": 1740, "enrollments": 96},
                    {"label": "Sun", "visitors": 1680, "enrollments": 92},
                ],
                "weekly_trends": [
                    {"label": "Week 1", "visitors": 2850, "enrollments": 162},
                    {"label": "Week 2", "visitors": 3040, "enrollments": 175},
                    {"label": "Week 3", "visitors": 3210, "enrollments": 186},
                    {"label": "Week 4", "visitors": 3400, "enrollments": 197},
                ],
                "monthly_trends": [
                    {"label": "Jul", "visitors": 1750, "enrollments": 96},
                    {"label": "Aug", "visitors": 1920, "enrollments": 108},
                    {"label": "Sep", "visitors": 2050, "enrollments": 116},
                    {"label": "Oct", "visitors": 2180, "enrollments": 128},
                    {"label": "Nov", "visitors": 2260, "enrollments": 134},
                    {"label": "Dec", "visitors": 2340, "enrollments": 138},
                ],
                "top_courses": traffic_courses,
            },
        },
    )
    return 1 if created else 0
