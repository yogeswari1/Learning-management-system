import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.core.serializers import deserialize
from django.db import transaction

from apps.lms.models import Course


class Command(BaseCommand):
    help = "Import missing checkout courses without modifying existing courses."

    def add_arguments(self, parser):
        parser.add_argument("file")
        parser.add_argument("--apply", action="store_true")

    def handle(self, *args, **options):
        path = Path(options["file"])

        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, ValueError) as exc:
            raise CommandError(str(exc)) from exc

        if any(
            row.get("model") != "lms.course"
            or row["fields"].get("instructor")
            or row["fields"].get("reviewed_by")
            for row in data
        ):
            raise CommandError("Unexpected model or foreign key.")

        existing = set(
            str(pk) for pk in Course.objects.filter(
                pk__in=[row["pk"] for row in data]
            ).values_list("pk", flat=True)
        )

        missing = [
            row for row in data
            if str(row["pk"]) not in existing
        ]

        self.stdout.write(f"Existing: {len(existing)}")
        self.stdout.write(f"Missing: {len(missing)}")

        for row in missing:
            self.stdout.write(row["fields"]["title"])

        if not options["apply"]:
            self.stdout.write("Dry-run only. No changes made.")
            return

        with transaction.atomic():
            for obj in deserialize("json", json.dumps(missing)):
                obj.save()

        self.stdout.write(
            self.style.SUCCESS(f"Imported {len(missing)} courses.")
        )