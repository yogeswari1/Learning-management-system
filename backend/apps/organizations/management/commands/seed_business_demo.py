"""Management command to seed isolated HRX Business demonstration data."""

from django.core.management.base import BaseCommand

from apps.organizations.demo_seed import seed_organization_demo_data
from apps.organizations.models import Organization, OrganizationMembership


class Command(BaseCommand):
    help = "Seed idempotent demonstration data for active HRX Business organizations."

    def add_arguments(self, parser):
        parser.add_argument(
            "--org-id",
            type=str,
            default="",
            help="Optional Organization UUID to seed. Defaults to all active organizations.",
        )

    def handle(self, *args, **options):
        org_id = (options.get("org_id") or "").strip()
        qs = Organization.objects.filter(is_active=True)
        if org_id:
            qs = qs.filter(id=org_id)

        if not qs.exists():
            self.stdout.write(self.style.WARNING("No active organizations found."))
            return

        for org in qs:
            admin_member = (
                OrganizationMembership.objects.select_related("user")
                .filter(organization=org, role=OrganizationMembership.Role.ORG_ADMIN, is_active=True)
                .first()
            )
            actor = admin_member.user if admin_member else None
            if not actor:
                continue
            summary = seed_organization_demo_data(org, actor)
            self.stdout.write(
                self.style.SUCCESS(
                    f"Seeded demo data for {org.name}: {summary}"
                )
            )
