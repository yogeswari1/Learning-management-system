from django.contrib import admin

from .models import (
    Subscription,
    SubscriptionPlan,
    SubscriptionPayment,
    SubscriptionPaymentSettings,
)


@admin.register(SubscriptionPlan)
class SubscriptionPlanAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "billing_interval",
        "price",
        "currency",
        "is_active",
        "display_order",
    )
    list_filter = ("billing_interval", "is_active")
    search_fields = ("name",)


@admin.register(Subscription)
class SubscriptionAdmin(admin.ModelAdmin):
    list_display = (
        "learner",
        "plan",
        "status",
        "started_at",
        "current_period_end",
        "cancel_at_period_end",
    )
    list_filter = ("status", "cancel_at_period_end")
    search_fields = ("learner__email", "plan__name")
    readonly_fields = (
        "started_at",
        "current_period_start",
        "current_period_end",
        "cancelled_at",
    )


@admin.register(SubscriptionPayment)
class SubscriptionPaymentAdmin(admin.ModelAdmin):
    list_display = (
        "learner",
        "plan",
        "amount",
        "payment_method",
        "utr_number",
        "status",
        "reviewed_by",
        "created_at",
    )
    list_filter = ("status", "payment_method", "created_at")
    search_fields = (
        "learner__email",
        "utr_number",
        "plan__name",
    )
    readonly_fields = (
        "learner",
        "plan",
        "amount",
        "currency",
        "payment_method",
        "utr_number",
        "proof_image",
        "created_at",
        "updated_at",
    )


@admin.register(SubscriptionPaymentSettings)
class SubscriptionPaymentSettingsAdmin(admin.ModelAdmin):
    list_display = (
        "upi_id",
        "bank_name",
        "account_holder_name",
        "is_active",
    )
