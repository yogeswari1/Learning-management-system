"""Management command to expire overdue Team Plan subscriptions and invitations."""

from django.core.management.base import BaseCommand

from apps.organizations.services import expire_team_subscriptions


class Command(BaseCommand):
    help = "Idempotently mark expired TeamSubscriptions and overdue TeamInvitations."

    def handle(self, *args, **options):
        result = expire_team_subscriptions()
        self.stdout.write(
            self.style.SUCCESS(
                f"Processed Team Plan expiry at {result['processed_at']}: "
                f"{result['expired_subscriptions']} subscription(s) expired, "
                f"{result['expired_invitations']} invitation(s) expired."
            )
        )
