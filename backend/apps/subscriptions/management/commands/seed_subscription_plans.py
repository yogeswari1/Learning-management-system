from decimal import Decimal

from django.core.management.base import BaseCommand
from django.db import transaction

from apps.subscriptions.models import SubscriptionPlan


class Command(BaseCommand):
    help = "Create default monthly and yearly subscription plans."

    @transaction.atomic
    def handle(self, *args, **options):
        plans = [
            {
                "name": "Monthly Learning Plan",
                "billing_interval": "monthly",
                "description": (
                    "Get access to eligible learning courses for one month."
                ),
                "price": Decimal("499.00"),
                "currency": "INR",
                "features": [
                    "Access to subscription-eligible courses",
                    "Self-paced learning",
                    "Track your learning progress",
                    "One-month subscription period",
                ],
                "is_active": True,
                "display_order": 1,
            },
            {
                "name": "Yearly Learning Plan",
                "billing_interval": "yearly",
                "description": (
                    "Enjoy a full year of access to eligible learning courses."
                ),
                "price": Decimal("2999.00"),
                "currency": "INR",
                "features": [
                    "Access to subscription-eligible courses",
                    "Self-paced learning",
                    "Track your learning progress",
                    "One-year subscription period",
                ],
                "is_active": True,
                "display_order": 2,
            },
        ]

        for plan_data in plans:
            interval = plan_data.pop("billing_interval")

            matches = SubscriptionPlan.objects.filter(
                billing_interval=interval,
                name=plan_data["name"],
            )

            if matches.count() > 1:
                self.stdout.write(
                    self.style.WARNING(
                        f"Duplicate plans already exist for {interval}. "
                        "Skipped."
                    )
                )
                continue

            if matches.exists():
                self.stdout.write(
                    self.style.WARNING(
                        f"{plan_data['name']} already exists. Skipped."
                    )
                )
                continue

            plan = SubscriptionPlan.objects.create(
                billing_interval=interval,
                **plan_data,
            )

            self.stdout.write(
                self.style.SUCCESS(
                    f"Created: {plan.name} - ₹{plan.price}"
                )
            )

        self.stdout.write(
            self.style.SUCCESS("Subscription plans seed completed.")
        )