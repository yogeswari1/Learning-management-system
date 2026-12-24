from rest_framework.generics import ListAPIView

"""API views for Team Plan organization management."""

from decimal import Decimal

from django.db import transaction
from django.shortcuts import get_object_or_404

from rest_framework import generics, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsLearner, IsSuperAdmin

from .models import Organization, TeamPlanPricing, TeamSubscription
from .serializers import (
    OrganizationDetailSerializer,
    OrganizationRegistrationSerializer,
    PendingTeamSubscriptionSerializer,
    TeamPlanPricingSerializer,
    TeamSubscriptionPricingSerializer,
    TeamSubscriptionSummarySerializer,
    UpdateTeamPlanPricingSerializer,
)


class OrganizationRegistrationView(generics.CreateAPIView):
    """Allow authenticated learners to register an organization."""

    serializer_class = OrganizationRegistrationSerializer
    permission_classes = [IsAuthenticated, IsLearner]


class MyOrganizationView(generics.RetrieveAPIView):
    """Return the organization owned by the authenticated learner."""

    serializer_class = OrganizationDetailSerializer
    permission_classes = [IsAuthenticated, IsLearner]

    def get_queryset(self):
        return Organization.objects.filter(
            owner=self.request.user
        ).prefetch_related(
            "team_subscriptions",
            "memberships",
        )

    def get_object(self):
        return get_object_or_404(self.get_queryset())


class PendingTeamSubscriptionPricingView(generics.ListAPIView):
    """List Team Plan subscriptions waiting for HRX pricing."""

    serializer_class = PendingTeamSubscriptionSerializer
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get_queryset(self):
        return TeamSubscription.objects.filter(
            status=TeamSubscription.Status.PENDING_PRICING
        ).select_related(
            "organization",
            "organization__owner",
        )


class SetTeamSubscriptionPriceView(APIView):
    """Set the HRX-confirmed per-seat price for a Team Plan."""

    permission_classes = [IsAuthenticated, IsSuperAdmin]

    @transaction.atomic
    def patch(self, request, pk):
        subscription = get_object_or_404(
            TeamSubscription.objects.select_for_update().select_related(
                "organization"
            ),
            pk=pk,
        )

        if subscription.status != TeamSubscription.Status.PENDING_PRICING:
            return Response(
                {
                    "detail": (
                        "Pricing can only be assigned to subscriptions "
                        "that are awaiting pricing."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        serializer = TeamSubscriptionPricingSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        price_per_seat = serializer.validated_data["price_per_seat"]
        total_amount = price_per_seat * Decimal(subscription.seat_count)

        subscription.price_per_seat = price_per_seat
        subscription.agreed_amount = total_amount
        subscription.status = TeamSubscription.Status.PENDING_PAYMENT

        subscription.save(
            update_fields=[
                "price_per_seat",
                "agreed_amount",
                "status",
                "updated_at",
            ]
        )

        return Response(
            {
                "detail": "Team Plan pricing assigned successfully.",
                "subscription": TeamSubscriptionSummarySerializer(
                    subscription
                ).data,
            },
            status=status.HTTP_200_OK,
        )


class PublicTeamPlanPricingView(APIView):
    """Allow visitors to read the published Team Plan price."""

    permission_classes = [AllowAny]

    def get(self, request):
        pricing = TeamPlanPricing.objects.filter(
            singleton_key=1,
            is_active=True,
        ).first()

        if pricing is None:
            return Response(
                {
                    "price_per_seat": None,
                    "currency": "INR",
                    "is_active": False,
                },
                status=status.HTTP_200_OK,
            )

        return Response(
            TeamPlanPricingSerializer(pricing).data,
            status=status.HTTP_200_OK,
        )


class AdminTeamPlanPricingView(APIView):
    """Allow HRX Super Admin to view and update global Team Plan pricing."""

    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get_pricing(self):
        pricing, _ = TeamPlanPricing.objects.get_or_create(
            singleton_key=1,
            defaults={
                "currency": "INR",
                "is_active": True,
            },
        )
        return pricing

    def get(self, request):
        pricing = self.get_pricing()

        return Response(
            TeamPlanPricingSerializer(pricing).data,
            status=status.HTTP_200_OK,
        )

    @transaction.atomic
    def patch(self, request):
        pricing = TeamPlanPricing.objects.select_for_update().filter(
            singleton_key=1
        ).first()

        if pricing is None:
            pricing = TeamPlanPricing.objects.create(
                singleton_key=1,
                currency="INR",
                is_active=True,
            )

        serializer = UpdateTeamPlanPricingSerializer(
            pricing,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            {
                "detail": "Global Team Plan pricing updated successfully.",
                "pricing": TeamPlanPricingSerializer(pricing).data,
            },
            status=status.HTTP_200_OK,
        )


# ============================================================
# TEAM PLAN MANUAL PAYMENT WORKFLOW
# ============================================================

class TeamPaymentInstructionsView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get(self, request):
        from apps.subscriptions.models import SubscriptionPaymentSettings
        from apps.subscriptions.serializers import SubscriptionPaymentSettingsSerializer

        settings_obj = (
            SubscriptionPaymentSettings.objects
            .filter(is_active=True)
            .order_by("-created_at")
            .first()
        )

        if settings_obj is None:
            return Response(
                {
                    "detail": "Payment instructions have not been configured."
                },
                status=status.HTTP_503_SERVICE_UNAVAILABLE,
            )

        data = dict(SubscriptionPaymentSettingsSerializer(settings_obj).data)
        data["instructions"] = (
            "Transfer the exact agreed Team Plan amount shown on this page. "
            "Enter your UTR or transaction reference number and upload clear payment proof "
            "(maximum 5 MB). Your Team Plan will be activated only after Super Admin "
            "verifies and approves your payment. Do not make another payment while "
            "your previous payment is pending verification."
        )
        return Response(data)


class SubmitTeamSubscriptionPaymentView(APIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get_parsers(self):
        from rest_framework.parsers import MultiPartParser, FormParser
        return [MultiPartParser(), FormParser()]

    def post(self, request, pk):
        from apps.subscriptions.models import SubscriptionPayment
        from .models import TeamSubscription, TeamSubscriptionPayment
        from .serializers import (
            SubmitTeamSubscriptionPaymentSerializer,
            TeamSubscriptionPaymentSerializer,
        )

        serializer = SubmitTeamSubscriptionPaymentSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            subscription = get_object_or_404(
                TeamSubscription.objects.select_for_update(),
                pk=pk,
                organization__owner=request.user,
            )

            if subscription.status != TeamSubscription.Status.PENDING_PAYMENT:
                return Response(
                    {
                        "detail": "This subscription is not awaiting payment."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if subscription.agreed_amount is None:
                return Response(
                    {"detail": "The agreed price is not available."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if TeamSubscriptionPayment.objects.filter(
                team_subscription=subscription,
                status=TeamSubscriptionPayment.Status.PENDING,
            ).exists():
                return Response(
                    {"detail": "Payment is already awaiting verification."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            utr = serializer.validated_data["utr_number"]

            if SubscriptionPayment.objects.filter(
                utr_number__iexact=utr
            ).exists():
                return Response(
                    {"detail": "This UTR number has already been submitted."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            payment = TeamSubscriptionPayment.objects.create(
                team_subscription=subscription,
                submitted_by=request.user,
                amount=subscription.agreed_amount,
                currency=subscription.currency,
                payment_method=serializer.validated_data["payment_method"],
                utr_number=utr,
                proof_image=serializer.validated_data["proof_image"],
                status=TeamSubscriptionPayment.Status.PENDING,
            )

            subscription.status = TeamSubscription.Status.PENDING_APPROVAL
            subscription.save(update_fields=["status", "updated_at"])

        return Response(
            {
                "detail": "Payment submitted for admin verification.",
                "payment": TeamSubscriptionPaymentSerializer(
                    payment,
                    context={"request": request},
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


class MyTeamSubscriptionPaymentsView(ListAPIView):
    permission_classes = [IsAuthenticated, IsLearner]

    def get_serializer_class(self):
        from .serializers import TeamSubscriptionPaymentSerializer
        return TeamSubscriptionPaymentSerializer

    def get_queryset(self):
        from .models import TeamSubscriptionPayment

        return (
            TeamSubscriptionPayment.objects
            .filter(team_subscription__organization__owner=self.request.user)
            .select_related("team_subscription__organization", "submitted_by")
            .order_by("-created_at")
        )


class PendingTeamSubscriptionPaymentsView(ListAPIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def get_serializer_class(self):
        from .serializers import TeamSubscriptionPaymentSerializer
        return TeamSubscriptionPaymentSerializer

    def get_queryset(self):
        from .models import TeamSubscriptionPayment

        return (
            TeamSubscriptionPayment.objects
            .filter(status=TeamSubscriptionPayment.Status.PENDING)
            .select_related("team_subscription__organization", "submitted_by")
            .order_by("created_at")
        )


class ApproveTeamSubscriptionPaymentView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def post(self, request, pk):
        from calendar import monthrange
        from django.utils import timezone
        from .models import (
            Organization,
            TeamSubscription,
            TeamSubscriptionPayment,
        )
        from .serializers import (
            TeamSubscriptionPaymentSerializer,
            TeamSubscriptionSummarySerializer,
        )

        with transaction.atomic():
            payment = get_object_or_404(
                TeamSubscriptionPayment.objects.select_for_update(),
                pk=pk,
            )

            if payment.status != TeamSubscriptionPayment.Status.PENDING:
                return Response(
                    {"detail": "This payment has already been reviewed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            subscription = TeamSubscription.objects.select_for_update().get(
                pk=payment.team_subscription_id
            )

            if subscription.status != TeamSubscription.Status.PENDING_APPROVAL:
                return Response(
                    {"detail": "This subscription is not awaiting approval."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            organization = Organization.objects.select_for_update().get(
                pk=subscription.organization_id
            )

            now = timezone.now()

            months = (
                12
                if subscription.billing_interval
                == TeamSubscription.BillingInterval.YEARLY
                else 1
            )

            total_months = now.month - 1 + months
            year = now.year + total_months // 12
            month = total_months % 12 + 1
            day = min(now.day, monthrange(year, month)[1])

            period_end = now.replace(
                year=year,
                month=month,
                day=day,
            )

            payment.status = TeamSubscriptionPayment.Status.APPROVED
            payment.reviewed_by = request.user
            payment.reviewed_at = now
            payment.rejection_reason = ""
            payment.save(
                update_fields=[
                    "status",
                    "reviewed_by",
                    "reviewed_at",
                    "rejection_reason",
                    "updated_at",
                ]
            )

            subscription.status = TeamSubscription.Status.ACTIVE
            subscription.started_at = now
            subscription.current_period_end = period_end
            subscription.save(
                update_fields=[
                    "status",
                    "started_at",
                    "current_period_end",
                    "updated_at",
                ]
            )

            organization.status = Organization.Status.ACTIVE
            organization.save(update_fields=["status", "updated_at"])

        return Response(
            {
                "detail": "Payment approved. Team subscription activated.",
                "payment": TeamSubscriptionPaymentSerializer(
                    payment,
                    context={"request": request},
                ).data,
                "subscription": TeamSubscriptionSummarySerializer(
                    subscription
                ).data,
            }
        )


class RejectTeamSubscriptionPaymentView(APIView):
    permission_classes = [IsAuthenticated, IsSuperAdmin]

    def post(self, request, pk):
        from django.utils import timezone
        from .models import TeamSubscription, TeamSubscriptionPayment
        from .serializers import (
            RejectTeamSubscriptionPaymentSerializer,
            TeamSubscriptionPaymentSerializer,
        )

        serializer = RejectTeamSubscriptionPaymentSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        with transaction.atomic():
            payment = get_object_or_404(
                TeamSubscriptionPayment.objects.select_for_update(),
                pk=pk,
            )

            if payment.status != TeamSubscriptionPayment.Status.PENDING:
                return Response(
                    {"detail": "This payment has already been reviewed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            subscription = TeamSubscription.objects.select_for_update().get(
                pk=payment.team_subscription_id
            )

            payment.status = TeamSubscriptionPayment.Status.REJECTED
            payment.reviewed_by = request.user
            payment.reviewed_at = timezone.now()
            payment.rejection_reason = serializer.validated_data["reason"]
            payment.save(
                update_fields=[
                    "status",
                    "reviewed_by",
                    "reviewed_at",
                    "rejection_reason",
                    "updated_at",
                ]
            )

            subscription.status = TeamSubscription.Status.PENDING_PAYMENT
            subscription.save(update_fields=["status", "updated_at"])

        return Response(
            {
                "detail": "Payment rejected. Organization can resubmit.",
                "payment": TeamSubscriptionPaymentSerializer(
                    payment,
                    context={"request": request},
                ).data,
            }
        )


from rest_framework.generics import ListAPIView
