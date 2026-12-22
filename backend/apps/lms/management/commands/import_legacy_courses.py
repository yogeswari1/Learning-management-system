
import json
from pathlib import Path

from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.core.validators import URLValidator

from apps.courses.models import Course as LegacyCourse
from apps.lms.models import Course as LMSCourse, CourseLecture, CourseSection


class Command(BaseCommand):
    help = (
        "Import published legacy courses into the LMS catalog. "
        "Runs as a dry-run unless --apply is supplied. Legacy courses do not "
        "contain curriculum data; use --curriculum-file to import authored sections and lectures."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--apply",
            action="store_true",
            help="Actually import courses. Without this option, only preview.",
        )
        parser.add_argument(
            "--curriculum-file",
            help=(
                "Path to a JSON object keyed by legacy course UUID. Each value "
                "is a list of sections with a title and lectures array."
            ),
        )

    @staticmethod
    def load_curriculum(path, legacy_courses):
        if not path:
            return {}

        try:
            with Path(path).open(encoding="utf-8") as curriculum_file:
                manifest = json.load(curriculum_file)
        except (OSError, json.JSONDecodeError) as error:
            raise CommandError(f"Unable to read curriculum file: {error}") from error

        if not isinstance(manifest, dict):
            raise CommandError("Curriculum file must contain an object keyed by course UUID.")

        published_ids = {str(course.pk) for course in legacy_courses}
        unknown_ids = set(manifest) - published_ids
        if unknown_ids:
            raise CommandError(
                "Curriculum contains unknown or unpublished course UUID(s): "
                + ", ".join(sorted(unknown_ids))
            )

        validate_url = URLValidator()
        lecture_types = {choice[0] for choice in CourseLecture.LectureType.choices}

        for course_id, sections in manifest.items():
            if not isinstance(sections, list):
                raise CommandError(f"Curriculum for {course_id} must be a list of sections.")
            for section in sections:
                if (
                    not isinstance(section, dict)
                    or not isinstance(section.get("title"), str)
                    or not section["title"].strip()
                    or not isinstance(section.get("lectures", []), list)
                ):
                    raise CommandError(
                        f"Each section for {course_id} needs a title and lectures list."
                    )
                for lecture in section.get("lectures", []):
                    if (
                        not isinstance(lecture, dict)
                        or not isinstance(lecture.get("title"), str)
                        or not lecture["title"].strip()
                    ):
                        raise CommandError(
                            f"Each lecture for {course_id} needs a title."
                        )

                    lecture_type = lecture.get("lecture_type", CourseLecture.LectureType.VIDEO)
                    if lecture_type not in lecture_types:
                        raise CommandError(
                            f"Unsupported lecture type '{lecture_type}' for {course_id}."
                        )

                    if lecture_type == CourseLecture.LectureType.VIDEO:
                        video_url = lecture.get("video_url", "")
                        if not isinstance(video_url, str) or not video_url.strip():
                            raise CommandError(
                                f"Video lecture '{lecture['title']}' needs a video_url."
                            )
                        try:
                            validate_url(video_url)
                        except ValidationError as error:
                            raise CommandError(
                                f"Invalid video_url for lecture '{lecture['title']}': {error}"
                            ) from error

                    resource_url = lecture.get("resource_url", "")
                    if resource_url:
                        if not isinstance(resource_url, str):
                            raise CommandError(
                                f"Invalid resource_url for lecture '{lecture['title']}'."
                            )
                        try:
                            validate_url(resource_url)
                        except ValidationError as error:
                            raise CommandError(
                                f"Invalid resource_url for lecture '{lecture['title']}': {error}"
                            ) from error

                    duration = lecture.get("duration_minutes", 10)
                    if (
                        isinstance(duration, bool)
                        or not isinstance(duration, int)
                        or duration < 0
                    ):
                        raise CommandError(
                            f"duration_minutes for lecture '{lecture['title']}' "
                            "must be a non-negative integer."
                        )

                    for field in ("is_free_preview",):
                        if field in lecture and not isinstance(lecture[field], bool):
                            raise CommandError(
                                f"{field} for lecture '{lecture['title']}' must be true or false."
                            )

        return manifest

    @staticmethod
    def get_duration_label(duration_minutes):
        if not duration_minutes:
            return "Self-paced"

        hours, minutes = divmod(duration_minutes, 60)

        if hours and minutes:
            return f"{hours}h {minutes}m"

        if hours:
            return f"{hours} hours"

        return f"{minutes} minutes"

    def handle(self, *args, **options):
        apply_changes = options["apply"]

        legacy_courses = (
            LegacyCourse.objects
            .filter(status=LegacyCourse.Status.PUBLISHED)
            .select_related("category")
            .order_by("created_at", "id")
        )

        total = legacy_courses.count()
        curriculum = self.load_curriculum(
            options.get("curriculum_file"),
            legacy_courses,
        )

        if total == 0:
            self.stdout.write(
                self.style.WARNING("No published legacy courses found.")
            )
            return

        imported = 0
        skipped = 0
        curriculum_imported = 0
        curriculum_skipped = 0

        mode = "IMPORT MODE" if apply_changes else "DRY-RUN MODE"

        self.stdout.write("")
        self.stdout.write(self.style.MIGRATE_HEADING(
            f"LEGACY COURSE IMPORT - {mode}"
        ))
        self.stdout.write(f"Published legacy courses found: {total}")
        self.stdout.write("")

        if apply_changes:
            with transaction.atomic():
                for legacy in legacy_courses:
                    if LMSCourse.objects.filter(pk=legacy.pk).exists():
                        skipped += 1
                        self.stdout.write(
                            self.style.WARNING(
                                f"SKIPPED: {legacy.title} "
                                f"(UUID already exists)"
                            )
                        )
                    else:
                        category_name = legacy.category.name

                        LMSCourse.objects.create(
                            id=legacy.pk,
                            instructor=None,
                            title=legacy.title,
                            subtitle="",
                            description=legacy.description,
                            domain=category_name,
                            category=category_name,
                            level=LMSCourse.Level.INTERMEDIATE,
                            thumbnail_url="",
                            price=legacy.price,
                            is_subscription_eligible=False,
                            currency=legacy.currency,
                            duration_label=self.get_duration_label(
                                legacy.duration_minutes
                            ),
                            learning_outcomes=[],
                            status=LMSCourse.Status.PUBLISHED,
                        )

                        # Preserve the original timestamps instead of using
                        # the import execution time.
                        LMSCourse.objects.filter(pk=legacy.pk).update(
                            created_at=legacy.created_at,
                            updated_at=legacy.updated_at,
                        )

                        imported += 1

                        self.stdout.write(
                            self.style.SUCCESS(
                                f"IMPORTED: {legacy.title} [{legacy.pk}]"
                            )
                        )

                for course_id, sections in curriculum.items():
                    course = LMSCourse.objects.get(pk=course_id)
                    if course.sections.exists():
                        curriculum_skipped += 1
                        self.stdout.write(
                            self.style.WARNING(
                                f"CURRICULUM SKIPPED: {course.title} "
                                "(sections already exist)"
                            )
                        )
                        continue

                    for section_index, section_data in enumerate(sections, start=1):
                        section = CourseSection.objects.create(
                            course=course,
                            title=section_data["title"].strip(),
                            order_index=section_index,
                        )
                        for lecture_index, lecture_data in enumerate(
                            section_data.get("lectures", []),
                            start=1,
                        ):
                            CourseLecture.objects.create(
                                section=section,
                                title=lecture_data["title"].strip(),
                                lecture_type=lecture_data.get(
                                    "lecture_type",
                                    CourseLecture.LectureType.VIDEO,
                                ),
                                video_url=lecture_data.get("video_url", ""),
                                duration_minutes=lecture_data.get(
                                    "duration_minutes",
                                    10,
                                ),
                                resource_title=lecture_data.get(
                                    "resource_title",
                                    "",
                                ),
                                resource_url=lecture_data.get(
                                    "resource_url",
                                    "",
                                ),
                                content_summary=lecture_data.get(
                                    "content_summary",
                                    "",
                                ),
                                is_free_preview=lecture_data.get(
                                    "is_free_preview",
                                    False,
                                ),
                                order_index=lecture_index,
                            )
                    curriculum_imported += 1
                    self.stdout.write(
                        self.style.SUCCESS(
                            f"CURRICULUM IMPORTED: {course.title} "
                            f"({len(sections)} sections)"
                        )
                    )

        else:
            for legacy in legacy_courses:
                if LMSCourse.objects.filter(pk=legacy.pk).exists():
                    skipped += 1
                    self.stdout.write(
                        self.style.WARNING(
                            f"WOULD SKIP: {legacy.title} "
                            f"(UUID already exists)"
                        )
                    )
                    continue

                imported += 1

                self.stdout.write(
                    f"WOULD IMPORT: {legacy.title} [{legacy.pk}]"
                )

            for course_id, sections in curriculum.items():
                course = next(
                    (item for item in legacy_courses if str(item.pk) == course_id),
                    None,
                )
                existing = LMSCourse.objects.filter(pk=course_id).first()
                if existing and existing.sections.exists():
                    curriculum_skipped += 1
                    self.stdout.write(
                        f"WOULD SKIP CURRICULUM: {existing.title} "
                        "(sections already exist)"
                    )
                    continue
                curriculum_imported += 1
                course_title = course.title if course else existing.title
                lecture_count = sum(
                    len(section.get("lectures", [])) for section in sections
                )
                self.stdout.write(
                    f"WOULD ADD CURRICULUM: {course_title} "
                    f"({len(sections)} sections, {lecture_count} lectures)"
                )

        self.stdout.write("")
        self.stdout.write("========== IMPORT SUMMARY ==========")
        self.stdout.write(f"Published legacy courses: {total}")
        self.stdout.write(f"{'Imported' if apply_changes else 'Ready to import'}: {imported}")
        self.stdout.write(f"Skipped (existing UUID): {skipped}")
        if curriculum:
            self.stdout.write(
                f"{'Curricula imported' if apply_changes else 'Curricula ready'}: "
                f"{curriculum_imported}"
            )
            self.stdout.write(f"Curricula skipped (existing sections): {curriculum_skipped}")
        else:
            self.stdout.write(
                "No curriculum was imported; legacy catalog records contain no lesson or video data."
            )

        if apply_changes:
            self.stdout.write(
                self.style.SUCCESS(
                    "Import operation completed."
                )
            )
        else:
            self.stdout.write("")
            self.stdout.write(
                self.style.WARNING(
                    "DRY RUN ONLY: No database records were changed."
                )
            )
            self.stdout.write(
                "Run with --apply only after reviewing this output."
            )
