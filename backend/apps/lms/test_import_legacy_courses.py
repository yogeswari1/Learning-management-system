import json
import tempfile
from decimal import Decimal
from io import StringIO
from pathlib import Path

from django.core.management.base import CommandError
from django.core.management import call_command
from django.test import TestCase

from apps.categories.models import Category as LegacyCategory
from apps.courses.models import Course as LegacyCourse

from .models import Course as LMSCourse, CourseLecture, CourseSection


class ImportLegacyCoursesTests(TestCase):
    def setUp(self):
        category = LegacyCategory.objects.create(
            name="Cloud Computing",
            slug="cloud-computing",
        )
        self.legacy_course = LegacyCourse.objects.create(
            title="Cloud Foundations",
            description="Legacy catalog course.",
            category=category,
            price=Decimal("49.00"),
            currency="USD",
            duration_minutes=120,
            status=LegacyCourse.Status.PUBLISHED,
        )

    def test_imports_authored_sections_lectures_and_video_urls(self):
        manifest = {
            str(self.legacy_course.pk): [
                {
                    "title": "Cloud Basics",
                    "lectures": [
                        {
                            "title": "Regions and Availability Zones",
                            "video_url": "https://cdn.example.test/cloud-basics.mp4",
                            "duration_minutes": 12,
                            "content_summary": "Compare regions and zones.",
                            "is_free_preview": True,
                        }
                    ],
                }
            ]
        }

        with tempfile.TemporaryDirectory() as directory:
            manifest_path = Path(directory) / "curriculum.json"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            call_command(
                "import_legacy_courses",
                "--apply",
                f"--curriculum-file={manifest_path}",
                stdout=StringIO(),
            )

        course = LMSCourse.objects.get(pk=self.legacy_course.pk)
        section = CourseSection.objects.get(course=course)
        lecture = CourseLecture.objects.get(section=section)
        self.assertEqual(section.title, "Cloud Basics")
        self.assertEqual(lecture.title, "Regions and Availability Zones")
        self.assertEqual(
            lecture.video_url,
            "https://cdn.example.test/cloud-basics.mp4",
        )
        self.assertEqual(lecture.duration_minutes, 12)
        self.assertTrue(lecture.is_free_preview)

    def test_import_without_curriculum_does_not_invent_lessons(self):
        call_command(
            "import_legacy_courses",
            "--apply",
            stdout=StringIO(),
        )

        course = LMSCourse.objects.get(pk=self.legacy_course.pk)
        self.assertFalse(course.sections.exists())

    def test_video_lecture_requires_a_real_video_url(self):
        manifest = {
            str(self.legacy_course.pk): [
                {
                    "title": "Cloud Basics",
                    "lectures": [{"title": "Missing video"}],
                }
            ]
        }

        with tempfile.TemporaryDirectory() as directory:
            manifest_path = Path(directory) / "curriculum.json"
            manifest_path.write_text(json.dumps(manifest), encoding="utf-8")
            with self.assertRaisesMessage(CommandError, "needs a video_url"):
                call_command(
                    "import_legacy_courses",
                    "--apply",
                    f"--curriculum-file={manifest_path}",
                    stdout=StringIO(),
                )

        self.assertFalse(LMSCourse.objects.filter(pk=self.legacy_course.pk).exists())
