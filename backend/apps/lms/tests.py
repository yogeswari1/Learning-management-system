"""Tests for Instructor course creation, isolation, review workflow, and Super Admin approval."""

from django.contrib.auth import get_user_model
from rest_framework import status
from rest_framework.test import APITestCase

from apps.instructors.models import InstructorProfile

from .models import Course

User = get_user_model()


class InstructorCourseWorkflowTests(APITestCase):
    """Ensure instructors manage only own courses and only Super Admin approves/publishes."""

    def setUp(self) -> None:
        self.password = "Str0ng!CoursePass99"
        self.admin = User.objects.create_superuser(
            email="course-admin@hrxlms.test",
            password=self.password,
            full_name="Course Admin",
        )
        self.inst1 = User.objects.create_user(
            email="inst1@hrxlms.test",
            password=self.password,
            full_name="Instructor One",
        )
        self.inst2 = User.objects.create_user(
            email="inst2@hrxlms.test",
            password=self.password,
            full_name="Instructor Two",
        )
        for user in (self.inst1, self.inst2):
            InstructorProfile.objects.create(
                user=user,
                status=InstructorProfile.Status.ACTIVE,
                area_of_expertise="Software Engineering",
                professional_experience="6 years",
                teaching_experience="2 years",
                biography="Experienced software engineering mentor.",
            )

    def _switch_to_instructor(self, email: str) -> str:
        login_resp = self.client.post(
            "/api/v1/learner/auth/login/",
            {"email": email, "password": self.password},
            format="json",
        )
        sw = self.client.post(
            "/api/v1/auth/switch-portal/",
            {"target_portal": "instructor"},
            HTTP_AUTHORIZATION=f"Bearer {login_resp.data['access']}",
            format="json",
        )
        self.assertEqual(sw.status_code, status.HTTP_200_OK)
        return sw.data["access"]

    def test_course_draft_submit_admin_approve_publish_and_isolation(self) -> None:
        inst1_token = self._switch_to_instructor(self.inst1.email)
        inst2_token = self._switch_to_instructor(self.inst2.email)

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {inst1_token}")

        # Instructor cannot create directly as Published
        blocked_pub = self.client.post(
            "/api/v1/instructor/courses/",
            {
                "title": "Direct Publish Attempt",
                "description": "Should fail.",
                "domain": "Development",
                "category": "Web Development",
                "status": "published",
            },
            format="json",
        )
        self.assertEqual(blocked_pub.status_code, status.HTTP_403_FORBIDDEN)

        # Create Draft
        create_resp = self.client.post(
            "/api/v1/instructor/courses/",
            {
                "title": "Modern TypeScript Systems",
                "description": "Build production-grade TypeScript systems end to end.",
                "domain": "Development",
                "category": "Web Development",
                "level": "Intermediate",
                "price": "49.00",
            },
            format="json",
        )
        self.assertEqual(create_resp.status_code, status.HTTP_201_CREATED)
        course_id = create_resp.data["id"]

        # Submit fails without at least one curriculum section
        no_sec = self.client.post(f"/api/v1/instructor/courses/{course_id}/submit/")
        self.assertEqual(no_sec.status_code, status.HTTP_400_BAD_REQUEST)

        # Add Section + Lecture
        sec_resp = self.client.post(
            f"/api/v1/instructor/courses/{course_id}/sections/",
            {"title": "Foundations"},
            format="json",
        )
        self.assertEqual(sec_resp.status_code, status.HTTP_201_CREATED)
        lec_resp = self.client.post(
            f"/api/v1/instructor/sections/{sec_resp.data['id']}/lectures/",
            {
                "title": "Type System Architecture",
                "lecture_type": "video",
                "video_url": "https://cdn.hrxlms.test/video-1.mp4",
                "duration_minutes": 18,
            },
            format="json",
        )
        self.assertEqual(lec_resp.status_code, status.HTTP_201_CREATED)

        # Instructor 2 cannot view or modify Instructor 1's course
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {inst2_token}")
        self.assertEqual(
            self.client.get(f"/api/v1/instructor/courses/{course_id}/").status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # Instructor 1 submits course
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {inst1_token}")
        sub_resp = self.client.post(f"/api/v1/instructor/courses/{course_id}/submit/")
        self.assertEqual(sub_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(sub_resp.data["status"], Course.Status.SUBMITTED)

        # Instructor cannot approve or publish own submitted course
        self_review = self.client.post(
            f"/api/v1/admin/course-reviews/{course_id}/review/",
            {"action": "publish"},
            format="json",
        )
        self.assertEqual(self_review.status_code, status.HTTP_403_FORBIDDEN)

        # Super Admin moves Submitted -> Under Review -> Approved -> Published
        admin_login = self.client.post(
            "/api/v1/auth/login/",
            {"email": self.admin.email, "password": self.password},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_login.data['access']}")

        for act, expected in (
            ("start_review", Course.Status.UNDER_REVIEW),
            ("approve", Course.Status.APPROVED),
            ("publish", Course.Status.PUBLISHED),
        ):
            r = self.client.post(
                f"/api/v1/admin/course-reviews/{course_id}/review/",
                {"action": act},
                format="json",
            )
            self.assertEqual(r.status_code, status.HTTP_200_OK)
            self.assertEqual(r.data["status"], expected)

        # Published course appears on public published endpoint
        self.client.credentials()
        pub_resp = self.client.get("/api/v1/public/lms/courses/")
        self.assertEqual(pub_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(
            any(c["id"] == course_id for c in pub_resp.data["results"])
        )


class SuperAdminCoreCatalogAndDashboardTests(APITestCase):
    """Verify Super Admin Dashboard KPIs, Trends, Courses, Categories, and Enrollments APIs."""

    def setUp(self) -> None:
        self.password = "Str0ng!AdminPass99"
        self.admin = User.objects.create_superuser(
            email="superadmin-catalog@hrxlms.test",
            password=self.password,
            full_name="Catalog Admin",
        )
        self.learner = User.objects.create_user(
            email="learner-catalog@hrxlms.test",
            password=self.password,
            full_name="Catalog Learner",
        )

    def test_super_admin_dashboard_categories_courses_enrollments_and_rbac(self) -> None:
        # Learner cannot access Super Admin endpoints
        learner_login = self.client.post(
            "/api/v1/learner/auth/login/",
            {"email": self.learner.email, "password": self.password},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {learner_login.data['access']}")
        self.assertEqual(
            self.client.get("/api/v1/admin/lms/dashboard/overview/").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            self.client.post("/api/v1/admin/lms/courses/", {}, format="json").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Authenticate as Super Admin
        admin_login = self.client.post(
            "/api/v1/auth/login/",
            {"email": self.admin.email, "password": self.password},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_login.data['access']}")

        # Create Category (via unshadowed /api/v1/admin/lms/ prefix)
        cat_resp = self.client.post(
            "/api/v1/admin/lms/categories/",
            {"name": "Cloud Engineering", "description": "Cloud architecture", "status": "active"},
            format="json",
        )
        self.assertEqual(cat_resp.status_code, status.HTTP_201_CREATED)
        cat_id = cat_resp.data["id"]

        # Create Course
        course_resp = self.client.post(
            "/api/v1/admin/lms/courses/",
            {
                "title": "AWS Production Systems",
                "description": "Deploy scalable AWS workloads.",
                "category": "Cloud Engineering",
                "price": "120.00",
                "status": "published",
            },
            format="json",
        )
        self.assertEqual(course_resp.status_code, status.HTTP_201_CREATED)
        course_id = course_resp.data["id"]

        # Enroll Learner manually
        enr_resp = self.client.post(
            "/api/v1/admin/lms/enrollments/",
            {"learner_id": str(self.learner.id), "course_id": course_id},
            format="json",
        )
        self.assertEqual(enr_resp.status_code, status.HTTP_201_CREATED)
        enr_id = enr_resp.data["id"]

        # Update Enrollment progress & status
        patch_enr = self.client.patch(
            f"/api/v1/admin/lms/enrollments/{enr_id}/",
            {"status": "completed", "progress_percent": 100},
            format="json",
        )
        self.assertEqual(patch_enr.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_enr.data["progress_percent"], 100)

        # Verify Dashboard Overview, Trends, Recent Enrollments & Recent Orders
        ov = self.client.get("/api/v1/admin/lms/dashboard/overview/")
        self.assertEqual(ov.status_code, status.HTTP_200_OK)
        self.assertEqual(ov.data["total_courses"], 1)
        self.assertEqual(ov.data["total_enrollments"], 1)
        self.assertEqual(ov.data["total_revenue"], 120.0)

        tr = self.client.get("/api/v1/admin/lms/dashboard/trends/?range=30d")
        self.assertEqual(tr.status_code, status.HTTP_200_OK)
        self.assertEqual(len(tr.data["monthly_revenue"]), 1)

        rec_enr = self.client.get("/api/v1/admin/lms/enrollments/recent/")
        self.assertEqual(rec_enr.status_code, status.HTTP_200_OK)
        self.assertEqual(len(rec_enr.data["results"]), 1)

        rec_ord = self.client.get("/api/v1/admin/lms/orders/recent/")
        self.assertEqual(rec_ord.status_code, status.HTTP_200_OK)
        self.assertEqual(len(rec_ord.data["results"]), 1)

        # Verify Orders & Payments List, Search, Status, and Detail APIs
        orders_list = self.client.get("/api/v1/admin/lms/orders/")
        self.assertEqual(orders_list.status_code, status.HTTP_200_OK)
        self.assertEqual(orders_list.data["count"], 1)
        self.assertEqual(orders_list.data["summary"]["total_revenue"], 120.0)
        self.assertEqual(orders_list.data["summary"]["paid_count"], 1)
        order_id = orders_list.data["results"][0]["id"]

        order_detail = self.client.get(f"/api/v1/admin/lms/orders/{order_id}/")
        self.assertEqual(order_detail.status_code, status.HTTP_200_OK)
        self.assertEqual(order_detail.data["amount"], 120.0)
        self.assertEqual(order_detail.data["status"], "paid")

        paid_only = self.client.get("/api/v1/admin/lms/orders/?status=paid&range=30d")
        self.assertEqual(paid_only.status_code, status.HTTP_200_OK)
        self.assertEqual(paid_only.data["count"], 1)

        # Learner cannot access /api/v1/admin/lms/orders/
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {learner_login.data['access']}")
        self.assertEqual(
            self.client.get("/api/v1/admin/lms/orders/").status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_login.data['access']}")

        # Phase 4.2: Assessments, Assignments, Question Banks, Certificates & Verification
        asmt_resp = self.client.post(
            "/api/v1/admin/lms/assessments/",
            {
                "course_id": course_id,
                "title": "Cloud Architecture Quiz",
                "description": "Verify cloud fundamentals",
                "passing_score_pct": 75,
                "time_limit_minutes": 25,
                "questions": [{"prompt": "Q1", "options": ["A", "B"], "correct_index": 0}],
            },
            format="json",
        )
        self.assertEqual(asmt_resp.status_code, status.HTTP_201_CREATED)
        asmt_id = asmt_resp.data["id"]

        asgn_resp = self.client.post(
            "/api/v1/admin/lms/assignments/",
            {
                "course_id": course_id,
                "title": "VPC Design Lab",
                "instructions": "Submit architecture diagram",
                "max_marks": 100,
                "due_days": 7,
            },
            format="json",
        )
        self.assertEqual(asgn_resp.status_code, status.HTTP_201_CREATED)
        asgn_id = asgn_resp.data["id"]

        self.assertEqual(
            self.client.get("/api/v1/admin/lms/assessments/?status=published").data["count"], 1
        )
        self.assertEqual(
            self.client.get("/api/v1/admin/lms/assignments/?search=VPC").data["count"], 1
        )
        self.assertEqual(
            self.client.get("/api/v1/admin/lms/question-banks/").data["count"], 1
        )

        # Certificate issued from completed enrollment & verified
        certs = self.client.get("/api/v1/admin/lms/certificates/?status=issued")
        self.assertEqual(certs.status_code, status.HTTP_200_OK)
        self.assertEqual(certs.data["count"], 1)
        cert_id = certs.data["results"][0]["id"]

        verify_resp = self.client.get(f"/api/v1/admin/lms/certificates/{cert_id}/")
        self.assertEqual(verify_resp.status_code, status.HTTP_200_OK)
        self.assertTrue(verify_resp.data["verified"])

        revoke_resp = self.client.post(f"/api/v1/admin/lms/certificates/{cert_id}/revoke/")
        self.assertEqual(revoke_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(revoke_resp.data["status"], "revoked")
        self.assertFalse(revoke_resp.data["verified"])

        self.assertEqual(
            self.client.delete(f"/api/v1/admin/lms/assessments/{asmt_id}/").status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertEqual(
            self.client.delete(f"/api/v1/admin/lms/assignments/{asgn_id}/").status_code,
            status.HTTP_204_NO_CONTENT,
        )

        # Cleanup Category & Course
        self.assertEqual(
            self.client.delete(f"/api/v1/admin/lms/courses/{course_id}/").status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertEqual(
            self.client.delete(f"/api/v1/admin/lms/categories/{cat_id}/").status_code,
            status.HTTP_204_NO_CONTENT,
        )

    def test_dashboard_summary_separates_markets_and_financial_statuses(self) -> None:
        from decimal import Decimal
        from apps.payments.models import Payment

        course = Course.objects.create(
            instructor=self.admin,
            title="Decimal Ledger Course",
            description="Verify exact GTV calculations",
            category="Finance",
            price=Decimal("500.00"),
            currency="INR",
            status=Course.Status.PUBLISHED,
        )
        Payment.objects.create(
            learner=self.learner,
            lms_course=course,
            amount=Decimal("500.00"),
            currency="INR",
            status=Payment.Status.APPROVED,
            utr_number="UTR-APPROVED-1",
        )
        Payment.objects.create(
            learner=self.learner,
            lms_course=course,
            amount=Decimal("250.00"),
            currency="INR",
            status=Payment.Status.PENDING,
            utr_number="UTR-PENDING-1",
        )
        Payment.objects.create(
            learner=self.learner,
            lms_course=course,
            amount=Decimal("100.00"),
            currency="INR",
            status=Payment.Status.REFUNDED,
            utr_number="UTR-REFUND-1",
        )

        # Learner denied
        learner_login = self.client.post(
            "/api/v1/learner/auth/login/",
            {"email": self.learner.email, "password": self.password},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {learner_login.data['access']}")
        self.assertEqual(
            self.client.get("/api/v1/admin/lms/dashboard/summary/").status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # Super Admin gets separated totals
        admin_login = self.client.post(
            "/api/v1/auth/login/",
            {"email": self.admin.email, "password": self.password},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_login.data['access']}")
        res = self.client.get("/api/v1/admin/lms/dashboard/summary/?range=all&market=all")
        self.assertEqual(res.status_code, status.HTTP_200_OK)
        self.assertEqual(res.data["financial"]["gross_transaction_value"], "500.00")
        self.assertEqual(res.data["financial"]["pending_payments_value"], "250.00")
        self.assertEqual(res.data["financial"]["refunded_payments_value"], "100.00")
        self.assertEqual(res.data["financial"]["successful_payments_count"], 1)
        self.assertEqual(res.data["individual_marketplace"]["paid_learners"], 1)

        # Organization-only filter excludes individual marketplace sales
        org_res = self.client.get("/api/v1/admin/lms/dashboard/summary/?range=all&market=organization")
        self.assertEqual(org_res.status_code, status.HTTP_200_OK)
        self.assertEqual(org_res.data["financial"]["gross_transaction_value"], "0.00")
        self.assertEqual(org_res.data["financial"]["by_channel"]["individual_course"], "0.00")

        # Phase 3: Update course market_availability & visibility with audit metadata
        patch_res = self.client.patch(
            f"/api/v1/admin/lms/courses/{course.id}/",
            {"market_availability": "organization_only", "visibility": "restricted"},
            format="json",
        )
        self.assertEqual(patch_res.status_code, status.HTTP_200_OK)
        self.assertEqual(patch_res.data["market_availability"], "organization_only")
        self.assertEqual(patch_res.data["visibility"], "restricted")
        course.refresh_from_db()
        self.assertEqual(course.market_availability, "organization_only")
        self.assertEqual(course.visibility, "restricted")

    def test_phase4_users_orgs_status_guards_and_rbac_roles(self) -> None:
        from apps.organizations.models import Organization

        admin_login = self.client.post(
            "/api/v1/auth/login/",
            {"email": self.admin.email, "password": self.password},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_login.data['access']}")

        # Users directory excludes password hash
        users_res = self.client.get("/api/v1/admin/lms/users/")
        self.assertEqual(users_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(users_res.data["count"], 2)
        self.assertNotIn("password", users_res.data["results"][0])

        # Cannot suspend self
        self_suspend = self.client.patch(
            f"/api/v1/admin/lms/users/{self.admin.id}/status/",
            {"is_active": False, "reason": "Testing self-lockout guard"},
            format="json",
        )
        self.assertEqual(self_suspend.status_code, status.HTTP_400_BAD_REQUEST)

        # Requires reason to suspend learner
        no_reason = self.client.patch(
            f"/api/v1/admin/lms/users/{self.learner.id}/status/",
            {"is_active": False, "reason": "no"},
            format="json",
        )
        self.assertEqual(no_reason.status_code, status.HTTP_400_BAD_REQUEST)

        # Suspend & reactivate learner with valid reason
        suspend = self.client.patch(
            f"/api/v1/admin/lms/users/{self.learner.id}/status/",
            {"is_active": False, "reason": "Policy violation investigation"},
            format="json",
        )
        self.assertEqual(suspend.status_code, status.HTTP_200_OK)
        self.assertFalse(suspend.data["is_active"])
        reactivate = self.client.patch(
            f"/api/v1/admin/lms/users/{self.learner.id}/status/",
            {"is_active": True, "reason": "Investigation resolved cleanly"},
            format="json",
        )
        self.assertEqual(reactivate.status_code, status.HTTP_200_OK)
        self.assertTrue(reactivate.data["is_active"])

        # Organization directory uses teammate's canonical /api/v1/organizations/provision/ endpoint
        org = Organization.objects.create(
            name="Acme Learning Corp",
            work_email="hr@acme.example",
            contact_email="hr@acme.example",
            contact_name="HR Lead",
            phone="+91-9000000000",
            industry="Technology",
            owner=self.learner,
            status=Organization.Status.ACTIVE,
        )
        org_list = self.client.get("/api/v1/organizations/provision/")
        self.assertEqual(org_list.status_code, status.HTTP_200_OK)
        self.assertTrue(any(str(item["id"]) == str(org.id) for item in org_list.data))

        # Canonical platform RBAC roles
        roles_res = self.client.get("/api/v1/admin/lms/rbac/roles/")
        self.assertEqual(roles_res.status_code, status.HTTP_200_OK)
        self.assertEqual(len(roles_res.data["results"]), 6)

    def test_phase5_6_7_commercial_ops_security_analytics_settings(self) -> None:
        from decimal import Decimal
        from apps.lms.models import CourseEnrollment
        from apps.payments.models import Payment

        course = Course.objects.create(
            instructor=self.admin,
            title="Full Stack Governance",
            description="End-to-end test course",
            category="Architecture",
            price=Decimal("300.00"),
            currency="INR",
            status=Course.Status.PUBLISHED,
        )
        CourseEnrollment.objects.create(
            course=course,
            learner=self.learner,
            learner_name=self.learner.full_name or self.learner.email,
            learner_email=self.learner.email,
            progress_pct=100,
            amount_paid=Decimal("300.00"),
            status=CourseEnrollment.Status.COMPLETED,
        )
        Payment.objects.create(
            learner=self.learner,
            lms_course=course,
            amount=Decimal("300.00"),
            currency="INR",
            status=Payment.Status.APPROVED,
            utr_number="UTR-LEDGER-1",
        )

        # Learner denied on new commercial/ops endpoints
        learner_login = self.client.post(
            "/api/v1/learner/auth/login/",
            {"email": self.learner.email, "password": self.password},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {learner_login.data['access']}")
        for path in (
            "/api/v1/admin/lms/commercial/payments/",
            "/api/v1/admin/lms/commercial/subscriptions/",
            "/api/v1/admin/lms/support/tickets/",
            "/api/v1/admin/lms/announcements/",
            "/api/v1/admin/lms/security/sessions/",
            "/api/v1/admin/lms/analytics/funnel/",
            "/api/v1/admin/lms/settings/",
            "/api/v1/admin/lms/data/overview/",
        ):
            self.assertEqual(self.client.get(path).status_code, status.HTTP_403_FORBIDDEN, path)

        admin_login = self.client.post(
            "/api/v1/auth/login/",
            {"email": self.admin.email, "password": self.password},
            format="json",
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {admin_login.data['access']}")

        # Phase 5: Unified payments & separate subscriptions
        pay_res = self.client.get("/api/v1/admin/lms/commercial/payments/")
        self.assertEqual(pay_res.status_code, status.HTTP_200_OK)
        self.assertEqual(pay_res.data["count"], 1)
        self.assertEqual(pay_res.data["summary"]["gross_transaction_value"], "300.00")

        sub_res = self.client.get("/api/v1/admin/lms/commercial/subscriptions/")
        self.assertEqual(sub_res.status_code, status.HTTP_200_OK)
        self.assertIn("individual_subscriptions", sub_res.data)
        self.assertIn("organization_subscriptions", sub_res.data)

        # Phase 6: Support ticket + internal note
        tkt_res = self.client.post(
            "/api/v1/admin/lms/support/tickets/",
            {
                "subject": "Cannot download invoice",
                "description": "Need PDF receipt",
                "requester_name": "Test Learner",
                "requester_email": self.learner.email,
                "category": "billing",
                "priority": "high",
            },
            format="json",
        )
        self.assertEqual(tkt_res.status_code, status.HTTP_201_CREATED)
        tkt_id = tkt_res.data["id"]
        note_res = self.client.post(
            f"/api/v1/admin/lms/support/tickets/{tkt_id}/notes/",
            {"note_type": "internal_note", "body": "Checking UTR record"},
            format="json",
        )
        self.assertEqual(note_res.status_code, status.HTTP_201_CREATED)
        self.assertEqual(len(note_res.data["notes"]), 1)

        # Phase 6: Announcement CRUD
        ann_res = self.client.post(
            "/api/v1/admin/lms/announcements/",
            {
                "title": "Maintenance Window",
                "body": "Scheduled Sunday 02:00 UTC.",
                "audience": "individual_learners",
                "priority": "high",
            },
            format="json",
        )
        self.assertEqual(ann_res.status_code, status.HTTP_201_CREATED)
        ann_id = ann_res.data["id"]
        self.assertEqual(
            self.client.patch(
                f"/api/v1/admin/lms/announcements/{ann_id}/",
                {"is_active": False},
                format="json",
            ).data["is_active"],
            False,
        )
        self.assertEqual(
            self.client.delete(f"/api/v1/admin/lms/announcements/{ann_id}/").status_code,
            status.HTTP_204_NO_CONTENT,
        )

        # Phase 6: Security sessions list & revoke
        sess_res = self.client.get("/api/v1/admin/lms/security/sessions/")
        self.assertEqual(sess_res.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(sess_res.data["count"], 1)
        token_id = sess_res.data["results"][0]["id"]
        rev_res = self.client.post(f"/api/v1/admin/lms/security/sessions/{token_id}/revoke/")
        self.assertEqual(rev_res.status_code, status.HTTP_200_OK)
        self.assertTrue(rev_res.data["is_revoked"])

        # Phase 7: Analytics funnel, settings validation & data overview
        funnel = self.client.get("/api/v1/admin/lms/analytics/funnel/")
        self.assertEqual(funnel.status_code, status.HTTP_200_OK)
        self.assertEqual(funnel.data["funnel"][3]["count"], 1)

        bad_fee = self.client.patch(
            "/api/v1/admin/lms/settings/",
            {"platform_fee_pct": "150"},
            format="json",
        )
        self.assertEqual(bad_fee.status_code, status.HTTP_400_BAD_REQUEST)

        good_set = self.client.patch(
            "/api/v1/admin/lms/settings/",
            {"site_name": "HRX LMS Enterprise", "default_currency": "INR", "platform_fee_pct": "12.50"},
            format="json",
        )
        self.assertEqual(good_set.status_code, status.HTTP_200_OK)
        self.assertEqual(good_set.data["platform_fee_pct"], "12.50")

        data_ov = self.client.get("/api/v1/admin/lms/data/overview/")
        self.assertEqual(data_ov.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(data_ov.data["tables"]), 10)
