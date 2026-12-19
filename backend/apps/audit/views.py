"""Serializers, views, and URL routes for audit logs."""

from rest_framework import serializers
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsSuperAdmin

from .models import AuditLog


class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = (
            "id",
            "actor_email",
            "portal",
            "action",
            "resource_type",
            "resource_id",
            "summary",
            "metadata",
            "created_at",
        )
        read_only_fields = fields


class AuditLogListView(APIView):
    """Super Admin read-only endpoint for platform audit logs."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        portal = request.query_params.get("portal", "").strip().lower()
        search = request.query_params.get("search", "").strip()
        qs = AuditLog.objects.all()
        if portal and portal != "all":
            qs = qs.filter(portal=portal)
        if search:
            qs = (
                qs.filter(action__icontains=search)
                | qs.filter(actor_email__icontains=search)
                | qs.filter(resource_type__icontains=search)
                | qs.filter(summary__icontains=search)
            )
        serializer = AuditLogSerializer(qs[:100], many=True)
        return Response({"count": qs.count(), "results": serializer.data})
