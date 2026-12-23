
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
