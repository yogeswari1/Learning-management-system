"""Health-check endpoint verifying API and PostgreSQL connectivity."""

import os
import time
from datetime import datetime, timezone

from django.conf import settings
from django.db import DatabaseError, connection
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView


class HealthCheckView(APIView):
    """Return service readiness and live PostgreSQL connectivity status."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request: Request) -> Response:
        """Verify database connectivity and return structured health metadata."""
        db_status = "ok"
        db_error: str | None = None
        started = time.perf_counter()

        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
                cursor.fetchone()
        except DatabaseError as exc:
            db_status = "error"
            db_error = str(exc) if settings.DEBUG else "Database connection failed."

        latency_ms = round((time.perf_counter() - started) * 1000, 2)
        overall_ok = db_status == "ok"

        payload = {
            "status": "ok" if overall_ok else "degraded",
            "service": "enterprise-lms-admin-api",
            "version": "0.1.0",
            "environment": os.environ.get("DJANGO_ENV", "development"),
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "checks": {
                "api": {
                    "status": "ok",
                },
                "database": {
                    "status": db_status,
                    "engine": "postgresql",
                    "latency_ms": latency_ms,
                    "error": db_error,
                },
            },
        }

        http_status = status.HTTP_200_OK if overall_ok else status.HTTP_503_SERVICE_UNAVAILABLE
        return Response(payload, status=http_status)
