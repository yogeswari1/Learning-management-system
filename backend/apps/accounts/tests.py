"""Comprehensive authentication tests for Super Admin JWT flows."""

import os
from datetime import timedelta
from io import StringIO
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

User = get_user_model()


class SuperAdminAuthTests(APITestCase):
    """Verify Super Admin login, protection, refresh, logout, and provisioning."""

    def setUp(self) -> None:
        self.super_admin_email = "superadmin@enterprise-lms.test"
        self.super_admin_password = "Str0ng!EnterprisePassword99"
        self.super_admin = User.objects.create_superuser(
            email=self.super_admin_email,
            password=self.super_admin_password,
            full_name="Enterprise Super Admin",
        )
        self.login_url = reverse("accounts:login")
        self.refresh_url = reverse("accounts:token-refresh")
        self.logout_url = reverse("accounts:logout")
        self.me_url = reverse("accounts:me")

    def test_no_public_registration_endpoint_exists(self) -> None:
        for path in ("/api/v1/auth/register/", "/api/v1/auth/signup/", "/api/v1/accounts/register/"):
            response = self.client.post(path, {"email": "attacker@example.com", "password": "Password123!"})
            self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    def test_super_admin_login_succeeds_and_returns_tokens(self) -> None:
        response = self.client.post(
            self.login_url,
            {"email": self.super_admin_email, "password": self.super_admin_password},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        self.assertEqual(response.data["user"]["email"], self.super_admin_email)
        self.assertTrue(response.data["user"]["is_super_admin"])

    def test_login_rejects_invalid_credentials(self) -> None:
        response = self.client.post(
            self.login_url,
            {"email": self.super_admin_email, "password": "WrongPassword123!"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_login_rejects_non_super_admin_user(self) -> None:
        regular_user = User.objects.create_user(
            email="regular@enterprise-lms.test",
            password=self.super_admin_password,
        )
        self.assertFalse(regular_user.has_portal_access)

        response = self.client.post(
            self.login_url,
            {"email": regular_user.email, "password": self.super_admin_password},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    def test_login_rejects_inactive_super_admin(self) -> None:
        self.super_admin.is_active = False
        self.super_admin.save(update_fields=["is_active"])

        response = self.client.post(
            self.login_url,
            {"email": self.super_admin_email, "password": self.super_admin_password},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_protected_endpoint_blocks_unauthenticated_and_non_super_admin(self) -> None:
        unauth_resp = self.client.get(self.me_url)
        self.assertEqual(unauth_resp.status_code, status.HTTP_401_UNAUTHORIZED)

        regular_user = User.objects.create_user(
            email="nonadmin@enterprise-lms.test",
            password=self.super_admin_password,
        )
        regular_access = str(RefreshToken.for_user(regular_user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {regular_access}")
        forbidden_resp = self.client.get(self.me_url)
        self.assertEqual(forbidden_resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_protected_endpoint_rejects_expired_access_token(self) -> None:
        expired_token = AccessToken.for_user(self.super_admin)
        expired_token.set_exp(lifetime=-timedelta(minutes=5))
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {expired_token}")

        response = self.client.get(self.me_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_protected_endpoint_allows_valid_super_admin_token(self) -> None:
        login_resp = self.client.post(
            self.login_url,
            {"email": self.super_admin_email, "password": self.super_admin_password},
            format="json",
        )
        access = login_resp.data["access"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        me_resp = self.client.get(self.me_url)
        self.assertEqual(me_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(me_resp.data["email"], self.super_admin_email)
        self.assertTrue(me_resp.data["is_super_admin"])

    def test_token_refresh_rotates_and_blacklists_old_refresh_token(self) -> None:
        login_resp = self.client.post(
            self.login_url,
            {"email": self.super_admin_email, "password": self.super_admin_password},
            format="json",
        )
        old_refresh = login_resp.data["refresh"]

        refresh_resp = self.client.post(
            self.refresh_url,
            {"refresh": old_refresh},
            format="json",
        )
        self.assertEqual(refresh_resp.status_code, status.HTTP_200_OK)
        self.assertIn("access", refresh_resp.data)
        self.assertIn("refresh", refresh_resp.data)
        self.assertNotEqual(refresh_resp.data["refresh"], old_refresh)

        # New access token works on protected endpoint
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {refresh_resp.data['access']}")
        me_resp = self.client.get(self.me_url)
        self.assertEqual(me_resp.status_code, status.HTTP_200_OK)

        # Reusing rotated old refresh token fails
        self.client.credentials()
        replay_resp = self.client.post(
            self.refresh_url,
            {"refresh": old_refresh},
            format="json",
        )
        self.assertEqual(replay_resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_logout_blacklists_refresh_token_and_prevents_refresh(self) -> None:
        login_resp = self.client.post(
            self.login_url,
            {"email": self.super_admin_email, "password": self.super_admin_password},
            format="json",
        )
        access = login_resp.data["access"]
        refresh = login_resp.data["refresh"]

        # Unauthenticated logout rejected
        unauth_logout = self.client.post(self.logout_url, {"refresh": refresh}, format="json")
        self.assertEqual(unauth_logout.status_code, status.HTTP_401_UNAUTHORIZED)

        # Authenticated logout succeeds
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        logout_resp = self.client.post(self.logout_url, {"refresh": refresh}, format="json")
        self.assertEqual(logout_resp.status_code, status.HTTP_200_OK)

        # Refreshing with blacklisted token fails
        self.client.credentials()
        refresh_after_logout = self.client.post(self.refresh_url, {"refresh": refresh}, format="json")
        self.assertEqual(refresh_after_logout.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_create_super_admin_management_command(self) -> None:
        stdout = StringIO()
        with patch.dict(
            os.environ,
            {
                "SUPER_ADMIN_EMAIL": "cli-admin@enterprise-lms.test",
                "SUPER_ADMIN_PASSWORD": "Cli!SuperAdminPassword88",
                "SUPER_ADMIN_FULL_NAME": "CLI Admin",
            },
        ):
            call_command("create_super_admin", "--noinput", stdout=stdout)

        created = User.objects.get(email="cli-admin@enterprise-lms.test")
        self.assertTrue(created.has_portal_access)
        self.assertEqual(created.full_name, "CLI Admin")

        # Duplicate email is rejected
        with patch.dict(
            os.environ,
            {
                "SUPER_ADMIN_EMAIL": "cli-admin@enterprise-lms.test",
                "SUPER_ADMIN_PASSWORD": "Cli!SuperAdminPassword88",
            },
        ):
            with self.assertRaises(CommandError):
                call_command("create_super_admin", "--noinput", stdout=stdout)


class LearnerAuthAndRoleIsolationTests(APITestCase):
    """Verify dedicated Learner authentication, strict role isolation, and demo provisioning."""

    def setUp(self) -> None:
        self.admin_email = "admin-iso@enterprise-lms.test"
        self.admin_password = "Str0ng!AdminPassword99"
        self.admin_user = User.objects.create_superuser(
            email=self.admin_email,
            password=self.admin_password,
            full_name="Isolation Super Admin",
        )

        self.learner_email = "learner-iso@enterprise-lms.test"
        self.learner_password = "Str0ng!LearnerPassword99"
        self.learner_user = User.objects.create_user(
            email=self.learner_email,
            password=self.learner_password,
            full_name="Isolation Learner",
        )

        self.admin_login_url = reverse("accounts:login")
        self.admin_me_url = reverse("accounts:me")
        self.learner_login_url = reverse("learner_accounts:login")
        self.learner_refresh_url = reverse("learner_accounts:token-refresh")
        self.learner_logout_url = reverse("learner_accounts:logout")
        self.learner_me_url = reverse("learner_accounts:me")
        self.learner_register_url = reverse("learner_accounts:register")

    def test_learner_login_issues_learner_role_tokens(self) -> None:
        response = self.client.post(
            self.learner_login_url,
            {"email": self.learner_email, "password": self.learner_password},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)
        self.assertEqual(response.data["user"]["email"], self.learner_email)
        self.assertEqual(response.data["user"]["role"], "learner")
        self.assertFalse(response.data["user"]["is_super_admin"])

    def test_strict_role_isolation_blocks_cross_portal_login_and_tokens(self) -> None:
        # Super Admin cannot log into Learner portal endpoint
        sa_to_learner = self.client.post(
            self.learner_login_url,
            {"email": self.admin_email, "password": self.admin_password},
            format="json",
        )
        self.assertEqual(sa_to_learner.status_code, status.HTTP_403_FORBIDDEN)

        # Learner cannot log into Super Admin portal endpoint
        learner_to_sa = self.client.post(
            self.admin_login_url,
            {"email": self.learner_email, "password": self.learner_password},
            format="json",
        )
        self.assertEqual(learner_to_sa.status_code, status.HTTP_403_FORBIDDEN)

        # Learner JWT cannot access Super Admin /me/
        learner_login = self.client.post(
            self.learner_login_url,
            {"email": self.learner_email, "password": self.learner_password},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {learner_login.data['access']}")
        self.assertEqual(self.client.get(self.learner_me_url).status_code, status.HTTP_200_OK)
        self.assertEqual(self.client.get(self.admin_me_url).status_code, status.HTTP_403_FORBIDDEN)

        # Super Admin JWT cannot access Learner /me/
        sa_login = self.client.post(
            self.admin_login_url,
            {"email": self.admin_email, "password": self.admin_password},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {sa_login.data['access']}")
        self.assertEqual(self.client.get(self.learner_me_url).status_code, status.HTTP_403_FORBIDDEN)

    def test_learner_refresh_and_logout_blacklist(self) -> None:
        login_resp = self.client.post(
            self.learner_login_url,
            {"email": self.learner_email, "password": self.learner_password},
            format="json",
        )
        refresh_resp = self.client.post(
            self.learner_refresh_url,
            {"refresh": login_resp.data["refresh"]},
            format="json",
        )
        self.assertEqual(refresh_resp.status_code, status.HTTP_200_OK)
        new_refresh = refresh_resp.data["refresh"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {refresh_resp.data['access']}")
        logout_resp = self.client.post(
            self.learner_logout_url,
            {"refresh": new_refresh},
            format="json",
        )
        self.assertEqual(logout_resp.status_code, status.HTTP_200_OK)

        self.client.credentials()
        replay_resp = self.client.post(
            self.learner_refresh_url,
            {"refresh": new_refresh},
            format="json",
        )
        self.assertEqual(replay_resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_learner_self_registration_creates_non_admin_user_only(self) -> None:
        resp = self.client.post(
            self.learner_register_url,
            {
                "full_name": "Self Registered Learner",
                "email": "self-learner@enterprise-lms.test",
                "password": "Str0ng!SelfPassword99",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        created = User.objects.get(email="self-learner@enterprise-lms.test")
        self.assertTrue(created.has_learner_access)
        self.assertFalse(created.has_portal_access)

    def test_seed_demo_accounts_command_provisions_distinct_verified_roles(self) -> None:
        stdout = StringIO()
        with patch.dict(
            os.environ,
            {
                "DEMO_SUPER_ADMIN_EMAIL": "demo-sa@enterprise-lms.test",
                "DEMO_SUPER_ADMIN_PASSWORD": "Demo!SuperAdminPass99",
                "DEMO_LEARNER_EMAIL": "demo-lr@enterprise-lms.test",
                "DEMO_LEARNER_PASSWORD": "Demo!LearnerPass99",
            },
        ):
            call_command("seed_demo_accounts", stdout=stdout)

        sa = User.objects.get(email="demo-sa@enterprise-lms.test")
        lr = User.objects.get(email="demo-lr@enterprise-lms.test")
        self.assertTrue(sa.has_portal_access)
        self.assertFalse(sa.has_learner_access)
        self.assertTrue(lr.has_learner_access)
        self.assertFalse(lr.has_portal_access)
