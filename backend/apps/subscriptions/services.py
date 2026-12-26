
import calendar

from django.db import transaction
from django.utils import timezone
from rest_framework.exceptions import ValidationError

from .models import Subscription, SubscriptionPayment, SubscriptionPlan


def add_months(value, months):
    month_index = value.month - 1 + months
    year = value.year + month_index // 12
    month = month_index % 12 + 1
    last_day = calendar.monthrange(year, month)[1]

    return value.replace(
        year=year,
        month=month,
        day=min(value.day, last_day),
    )


def get_subscription_period_end(started_at, billing_interval):
    if billing_interval == SubscriptionPlan.BillingInterval.MONTHLY:
        return add_months(started_at, 1)

    if billing_interval == SubscriptionPlan.BillingInterval.YEARLY:
        return add_months(started_at, 12)

    raise ValidationError("Unsupported subscription billing interval.")


def expire_subscription_if_needed(subscription):
    now = timezone.now()

    if (
        subscription.status == Subscription.Status.ACTIVE
        and subscription.current_period_end <= now
    ):
        subscription.status = Subscription.Status.EXPIRED
        subscription.save(update_fields=["status", "updated_at"])

    return subscription


def get_current_subscription(learner):
    now = timezone.now()

    subscription = (
        Subscription.objects
        .filter(
            learner=learner,
            status=Subscription.Status.ACTIVE,
        )
        .select_related("plan")
        .order_by("-created_at")
        .first()
    )

    if subscription is None:
        return None

    expire_subscription_if_needed(subscription)

    if subscription.current_period_end <= now:
        return None

    return subscription


@transaction.atomic
def approve_subscription_payment(payment_id, reviewer):
    payment = (
        SubscriptionPayment.objects
        .select_for_update()
        .select_related("learner", "plan")
        .filter(id=payment_id)
        .first()
    )

    if payment is None:
        raise ValidationError("Subscription payment was not found.")

    if payment.status != SubscriptionPayment.Status.PENDING:
        raise ValidationError("Only pending payments can be approved.")

    # Lock the learner row to prevent concurrent approvals.
    payment.learner.__class__.objects.select_for_update().get(
        pk=payment.learner_id
    )

    now = timezone.now()

    old_subscriptions = Subscription.objects.filter(
        learner=payment.learner,
        status=Subscription.Status.ACTIVE,
        current_period_end__lte=now,
    )

    old_subscriptions.update(
        status=Subscription.Status.EXPIRED,
        updated_at=now,
    )

    existing_subscription = Subscription.objects.filter(
        learner=payment.learner,
        status=Subscription.Status.ACTIVE,
        current_period_end__gt=now,
    ).first()

    if existing_subscription:
        raise ValidationError(
            "This learner already has an active subscription. "
            "The payment cannot be activated until the current "
            "subscription period ends."
        )

    if not payment.plan.is_active:
        raise ValidationError(
            "The selected subscription plan is no longer active."
        )

    period_end = get_subscription_period_end(
        now,
        payment.plan.billing_interval,
    )

    subscription = Subscription.objects.create(
        learner=payment.learner,
        plan=payment.plan,
        status=Subscription.Status.ACTIVE,
        started_at=now,
        current_period_start=now,
        current_period_end=period_end,
        cancel_at_period_end=False,
    )

    payment.status = SubscriptionPayment.Status.APPROVED
    payment.subscription = subscription
    payment.reviewed_by = reviewer
    payment.reviewed_at = now
    payment.rejection_reason = ""
    payment.save(
        update_fields=[
            "status",
            "subscription",
            "reviewed_by",
            "reviewed_at",
            "rejection_reason",
            "updated_at",
        ]
    )

    return payment


@transaction.atomic
def reject_subscription_payment(payment_id, reviewer, reason):
    payment = (
        SubscriptionPayment.objects
        .select_for_update()
        .filter(id=payment_id)
        .first()
    )

    if payment is None:
        raise ValidationError("Subscription payment was not found.")

    if payment.status != SubscriptionPayment.Status.PENDING:
        raise ValidationError("Only pending payments can be rejected.")

    payment.status = SubscriptionPayment.Status.REJECTED
    payment.reviewed_by = reviewer
    payment.reviewed_at = timezone.now()
    payment.rejection_reason = reason.strip()

    payment.save(
        update_fields=[
            "status",
            "reviewed_by",
            "reviewed_at",
            "rejection_reason",
            "updated_at",
        ]
    )

    return payment


@transaction.atomic
def cancel_subscription(learner):
    learner.__class__.objects.select_for_update().get(pk=learner.pk)

    subscription = (
        Subscription.objects
        .select_for_update()
        .filter(
            learner=learner,
            status=Subscription.Status.ACTIVE,
        )
        .select_related("plan")
        .order_by("-created_at")
        .first()
    )

    if subscription is None:
        raise ValidationError("You do not have an active subscription.")

    expire_subscription_if_needed(subscription)

    if subscription.status != Subscription.Status.ACTIVE:
        raise ValidationError("Your subscription has already expired.")

    if subscription.cancel_at_period_end:
        raise ValidationError("Cancellation has already been scheduled.")

    subscription.cancel_at_period_end = True
    subscription.cancelled_at = timezone.now()

    subscription.save(
        update_fields=[
            "cancel_at_period_end",
            "cancelled_at",
            "updated_at",
        ]
    )

    return subscription
