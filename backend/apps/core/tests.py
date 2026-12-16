"""Unit tests for the core health-check endpoint."""

from unittest.mock import patch

from django.db import OperationalError
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase


class HealthCheckViewTests(APITestCase):
    """Verify health-check responses for healthy and degraded DB states."""

    def test_health_check_returns_ok_when_database_is_reachable(self) -> None:
        mock_cursor = patch("apps.core.views.connection.cursor")
        with mock_cursor as cursor_ctx:
            cursor_ctx.return_value.__enter__.return_value.fetchone.return_value = (1,)
            response = self.client.get(reverse("core:health-check"))

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["status"], "ok")
        self.assertEqual(response.data["checks"]["api"]["status"], "ok")
        self.assertEqual(response.data["checks"]["database"]["status"], "ok")
        self.assertEqual(response.data["checks"]["database"]["engine"], "postgresql")

    def test_health_check_returns_503_when_database_fails(self) -> None:
        with patch(
            "apps.core.views.connection.cursor",
            side_effect=OperationalError("connection refused"),
        ):
            response = self.client.get(reverse("core:health-check"))

        self.assertEqual(response.status_code, status.HTTP_503_SERVICE_UNAVAILABLE)
        self.assertEqual(response.data["status"], "degraded")
        self.assertEqual(response.data["checks"]["api"]["status"], "ok")
        self.assertEqual(response.data["checks"]["database"]["status"], "error")
