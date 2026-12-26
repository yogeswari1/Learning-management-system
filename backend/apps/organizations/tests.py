"""Comprehensive API, permission, tenant-isolation, and workflow tests for Organizations."""

from __future__ import annotations

from django.contrib.auth import get_user_model
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase
from rest_framework_simplejwt.tokens import RefreshToken

from apps.categories.models import Category
from apps.courses.models import Course
from apps.enrollments.models import Enrollment

from .models import (
    Department,
    Organization,
    OrganizationInvitation,
    OrganizationMembership,
    Team,
)

User = get_user_model()


class OrganizationsBusinessAPITests(APITestCase):
    """Verify Udemy Business workspace APIs, invitations, learning paths, and tenant isolation."""

    def setUp(self) -> None:
        self.super_admin = User.objects.create_superuser(
            email="super@hrx.test",
            password="Str0ng!SuperPassword",
            full_name="Super Admin",
        )
        self.org_a_admin = User.objects.create_user(
            email="admin@acme.test",
            password="Str0ng!UserPassword",
            full_name="Acme Admin",
        )
        self.org_a_employee = User.objects.create_user(
            email="emp@acme.test",
            password="Str0ng!UserPassword",
            full_name="Acme Employee",
        )
        self.org_b_admin = User.objects.create_user(
            email="admin@globex.test",
            password="Str0ng!UserPassword",
            full_name="Globex Admin",
        )

        self.org_a = Organization.objects.create(
            name="Acme Corp",
            slug="acme-corp",
            industry="Technology",
            seat_limit=25,
            created_by=self.super_admin,
        )
        self.org_b = Organization.objects.create(
            name="Globex Inc",
            slug="globex-inc",
            industry="Finance",
            seat_limit=25,
            created_by=self.super_admin,
        )

        OrganizationMembership.objects.create(
            organization=self.org_a,
            user=self.org_a_admin,
            role=OrganizationMembership.Role.ORG_ADMIN,
            job_title="L&D Director",
        )
        OrganizationMembership.objects.create(
            organization=self.org_a,
            user=self.org_a_employee,
            role=OrganizationMembership.Role.EMPLOYEE,
            job_title="Software Engineer",
        )
        OrganizationMembership.objects.create(
            organization=self.org_b,
            user=self.org_b_admin,
            role=OrganizationMembership.Role.ORG_ADMIN,
            job_title="VP Learning",
        )

        self.category = Category.objects.create(name="Software Engineering", slug="software-engineering")
        self.course = Course.objects.create(
            title="Python Enterprise Microservices",
            description="Build scalable Python services.",
            category=self.category,
            duration_minutes=180,
            status=Course.Status.PUBLISHED,
        )

        self.org_a_admin_token = str(RefreshToken.for_user(self.org_a_admin).access_token)
        self.org_a_emp_token = str(RefreshToken.for_user(self.org_a_employee).access_token)
        self.org_b_admin_token = str(RefreshToken.for_user(self.org_b_admin).access_token)

    def test_public_demo_request(self) -> None:
        url = reverse("organizations:demo-request-create")
        resp = self.client.post(
            url,
            {
                "full_name": "Jane Doe",
                "work_email": "jane@enterprise.com",
                "company_name": "Enterprise Co",
                "company_size": "200-500",
                "industry": "Technology",
                "number_of_employees": 350,
                "learning_requirements": "Python and AI upskilling",
                "message": "Interested in team upskilling.",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data["company_name"], "Enterprise Co")
        self.assertEqual(resp.data["industry"], "Technology")
        self.assertEqual(resp.data["number_of_employees"], 350)

    def test_dedicated_business_auth_login_refresh_me_logout_and_isolation(self) -> None:
        login_url = reverse("organizations:business-login")
        me_url = reverse("organizations:business-me")
        refresh_url = reverse("organizations:business-token-refresh")
        logout_url = reverse("organizations:business-logout")

        # 1. Invalid credentials return 401
        bad = self.client.post(
            login_url,
            {"email": "admin@acme.test", "password": "WrongPassword!"},
            format="json",
        )
        self.assertEqual(bad.status_code, status.HTTP_401_UNAUTHORIZED)

        # 2. Ordinary user or Super Admin without OrganizationMembership is rejected (403)
        outsider = User.objects.create_user(
            email="outsider@lms.test",
            password="Str0ng!UserPassword",
            full_name="Outsider Learner",
        )
        outsider_resp = self.client.post(
            login_url,
            {"email": outsider.email, "password": "Str0ng!UserPassword"},
            format="json",
        )
        self.assertEqual(outsider_resp.status_code, status.HTTP_403_FORBIDDEN)

        sa_resp = self.client.post(
            login_url,
            {"email": self.super_admin.email, "password": "Str0ng!SuperPassword"},
            format="json",
        )
        self.assertEqual(sa_resp.status_code, status.HTTP_403_FORBIDDEN)

        # 3. Authorized Business Org Admin logs in cleanly
        ok = self.client.post(
            login_url,
            {"email": "admin@acme.test", "password": "Str0ng!UserPassword"},
            format="json",
        )
        self.assertEqual(ok.status_code, status.HTTP_200_OK)
        self.assertEqual(ok.data["role"], "org_admin")
        self.assertTrue(ok.data["is_org_admin"])
        self.assertEqual(ok.data["organization"]["name"], "Acme Corp")

        access = ok.data["access"]
        refresh = ok.data["refresh"]

        # 4. /auth/me/ returns session
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
        me_resp = self.client.get(me_url)
        self.assertEqual(me_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(me_resp.data["organization"]["slug"], "acme-corp")

        # 5. /auth/refresh/ rotates token
        ref_resp = self.client.post(refresh_url, {"refresh": refresh}, format="json")
        self.assertEqual(ref_resp.status_code, status.HTTP_200_OK)
        self.assertIn("access", ref_resp.data)
        new_refresh = ref_resp.data.get("refresh", refresh)

        # 6. /auth/logout/ blacklists refresh token
        out_resp = self.client.post(logout_url, {"refresh": new_refresh}, format="json")
        self.assertEqual(out_resp.status_code, status.HTTP_200_OK)

    def test_business_onboarding_pending_approve_reject_and_login_workflow(self) -> None:
        from .models import BusinessDemoRequest

        req_url = reverse("organizations:demo-request-create")
        login_url = reverse("organizations:business-login")

        # 1. Submit onboarding request with password + confirm_password
        resp = self.client.post(
            req_url,
            {
                "company_name": "Wayne Enterprises",
                "full_name": "Lucius Fox",
                "work_email": "lucius@wayne.test",
                "password": "Str0ng!WaynePassword",
                "confirm_password": "Str0ng!WaynePassword",
                "industry": "Technology",
                "number_of_employees": 200,
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        req_id = resp.data["id"]
        onboarding_obj = BusinessDemoRequest.objects.get(id=req_id)
        self.assertEqual(onboarding_obj.approval_status, "pending")
        self.assertNotEqual(onboarding_obj.password_hash, "Str0ng!WaynePassword")
        self.assertTrue(onboarding_obj.password_hash)

        # 2. Duplicate email or company is rejected
        dup = self.client.post(
            req_url,
            {
                "company_name": "Wayne Enterprises",
                "full_name": "Lucius Fox",
                "work_email": "lucius@wayne.test",
                "password": "Str0ng!WaynePassword",
                "confirm_password": "Str0ng!WaynePassword",
            },
            format="json",
        )
        self.assertEqual(dup.status_code, status.HTTP_400_BAD_REQUEST)

        # 3. Pending user cannot log in (403 with review message)
        pending_login = self.client.post(
            login_url,
            {"email": "lucius@wayne.test", "password": "Str0ng!WaynePassword"},
            format="json",
        )
        self.assertEqual(pending_login.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("under review", str(pending_login.data["detail"]).lower())

        # 4. Non-Super-Admin cannot approve
        approve_url = reverse(
            "organizations:admin-onboarding-approve",
            kwargs={"request_id": req_id},
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")
        forbidden_approve = self.client.post(approve_url)
        self.assertEqual(forbidden_approve.status_code, status.HTTP_403_FORBIDDEN)

        # 5. Super Admin approves -> creates org, activates user, assigns org_admin
        super_token = str(RefreshToken.for_user(self.super_admin).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {super_token}")
        ok_approve = self.client.post(approve_url)
        self.assertEqual(ok_approve.status_code, status.HTTP_200_OK)
        self.assertEqual(ok_approve.data["organization"]["name"], "Wayne Enterprises")

        # 6. Approved Business Admin logs in with original password
        self.client.credentials()
        approved_login = self.client.post(
            login_url,
            {"email": "lucius@wayne.test", "password": "Str0ng!WaynePassword"},
            format="json",
        )
        self.assertEqual(approved_login.status_code, status.HTTP_200_OK)
        self.assertEqual(approved_login.data["role"], "org_admin")
        self.assertEqual(approved_login.data["organization"]["name"], "Wayne Enterprises")

        # 7. Rejection workflow blocks login
        rej_req = self.client.post(
            req_url,
            {
                "company_name": "Rejected Corp",
                "full_name": "Bob Test",
                "work_email": "bob@rejected.test",
                "password": "Str0ng!RejectPassword",
                "confirm_password": "Str0ng!RejectPassword",
            },
            format="json",
        )
        self.assertEqual(rej_req.status_code, status.HTTP_201_CREATED)
        rej_id = rej_req.data["id"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {super_token}")
        rej_resp = self.client.post(
            reverse(
                "organizations:admin-onboarding-reject",
                kwargs={"request_id": rej_id},
            ),
            {"reason": "Incomplete verification"},
            format="json",
        )
        self.assertEqual(rej_resp.status_code, status.HTTP_200_OK)

        self.client.credentials()
        rejected_login = self.client.post(
            login_url,
            {"email": "bob@rejected.test", "password": "Str0ng!RejectPassword"},
            format="json",
        )
        self.assertEqual(rejected_login.status_code, status.HTTP_403_FORBIDDEN)
        self.assertIn("not approved", str(rejected_login.data["detail"]).lower())

    def test_org_admin_direct_employee_creation_and_login(self) -> None:
        members_url = reverse("organizations:member-list")
        login_url = reverse("organizations:business-login")

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")
        resp = self.client.post(
            members_url,
            {
                "email": "direct.hire@acme.test",
                "full_name": "Direct Hire",
                "password": "Str0ng!DirectHire1",
                "role": "employee",
                "job_title": "QA Engineer",
            },
            format="json",
        )
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data["email"], "direct.hire@acme.test")

        # Employee can immediately sign in via Business login
        self.client.credentials()
        emp_login = self.client.post(
            login_url,
            {"email": "direct.hire@acme.test", "password": "Str0ng!DirectHire1"},
            format="json",
        )
        self.assertEqual(emp_login.status_code, status.HTTP_200_OK)
        self.assertEqual(emp_login.data["role"], "employee")

    def test_organization_data_isolation(self) -> None:
        dept_b = Department.objects.create(organization=self.org_b, name="Globex Secret Dept")

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")
        list_resp = self.client.get(reverse("organizations:department-list"))
        self.assertEqual(list_resp.status_code, status.HTTP_200_OK)
        names = [d["name"] for d in list_resp.data["results"]]
        self.assertNotIn("Globex Secret Dept", names)

        detail_url = reverse(
            "organizations:department-detail",
            kwargs={"department_id": dept_b.id},
        )
        patch_resp = self.client.patch(detail_url, {"name": "Hacked"}, format="json")
        self.assertEqual(patch_resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_invitation_workflow_and_email_verification(self) -> None:
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")
        invite_resp = self.client.post(
            reverse("organizations:invitation-list"),
            {
                "email": "newjoiner@acme.test",
                "full_name": "New Joiner",
                "role": "employee",
                "job_title": "Backend Engineer",
            },
            format="json",
        )
        self.assertEqual(invite_resp.status_code, status.HTTP_201_CREATED)
        token = invite_resp.data["token"]

        # Wrong user cannot accept another user's invitation
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_b_admin_token}")
        wrong_accept = self.client.post(
            reverse("organizations:invitation-accept"),
            {"token": token},
            format="json",
        )
        self.assertEqual(wrong_accept.status_code, status.HTTP_403_FORBIDDEN)

        # Matching user accepts invitation cleanly
        new_user = User.objects.create_user(
            email="newjoiner@acme.test",
            password="Str0ng!UserPassword",
            full_name="New Joiner",
        )
        new_token = str(RefreshToken.for_user(new_user).access_token)
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {new_token}")
        ok_accept = self.client.post(
            reverse("organizations:invitation-accept"),
            {"token": token},
            format="json",
        )
        self.assertEqual(ok_accept.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            OrganizationMembership.objects.filter(
                organization=self.org_a, user=new_user, is_active=True
            ).exists()
        )
        self.assertEqual(
            OrganizationInvitation.objects.get(token=token).status,
            OrganizationInvitation.Status.ACCEPTED,
        )

    def test_course_assignment_learning_path_analytics_and_employee_learning(self) -> None:
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")

        # 1. Create Department & Team
        dept_resp = self.client.post(
            reverse("organizations:department-list"),
            {"name": "Engineering"},
            format="json",
        )
        self.assertEqual(dept_resp.status_code, status.HTTP_201_CREATED)
        dept_id = dept_resp.data["id"]

        team_resp = self.client.post(
            reverse("organizations:team-list"),
            {"name": "Platform Team", "department": dept_id},
            format="json",
        )
        self.assertEqual(team_resp.status_code, status.HTTP_201_CREATED)
        team_id = team_resp.data["id"]

        # Assign employee to team
        emp_membership = OrganizationMembership.objects.get(
            organization=self.org_a, user=self.org_a_employee
        )
        self.client.patch(
            reverse("organizations:member-detail", kwargs={"member_id": emp_membership.id}),
            {"department": dept_id, "team": team_id},
            format="json",
        )

        # 2. Assign course to team -> auto-enrolls employee
        assign_resp = self.client.post(
            reverse("organizations:course-assignment-list"),
            {
                "course": str(self.course.id),
                "assignee_team": team_id,
                "message": "Complete by end of sprint",
                "is_mandatory": True,
            },
            format="json",
        )
        self.assertEqual(assign_resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Enrollment.objects.filter(learner=self.org_a_employee, course=self.course).exists()
        )

        # 3. Create Learning Path, add course, assign to employee
        lp_resp = self.client.post(
            reverse("organizations:learning-path-list"),
            {
                "title": "Python Developer Learning Path",
                "description": "Master Python backend engineering",
                "category": "Programming",
                "level": "intermediate",
                "estimated_hours": 12,
                "is_published": True,
            },
            format="json",
        )
        self.assertEqual(lp_resp.status_code, status.HTTP_201_CREATED)
        lp_id = lp_resp.data["id"]

        add_course_resp = self.client.post(
            reverse("organizations:learning-path-courses", kwargs={"path_id": lp_id}),
            {"course": str(self.course.id), "order_index": 1, "is_required": True},
            format="json",
        )
        self.assertEqual(add_course_resp.status_code, status.HTTP_201_CREATED)

        lp_assign_resp = self.client.post(
            reverse("organizations:learning-path-assignment-list"),
            {
                "learning_path": lp_id,
                "assignee_user": str(self.org_a_employee.id),
                "message": "Q1 upskilling track",
            },
            format="json",
        )
        self.assertEqual(lp_assign_resp.status_code, status.HTTP_201_CREATED)

        # 4. Verify Dashboard, Analytics, and CSV Export
        dash_resp = self.client.get(reverse("organizations:workspace-dashboard"))
        self.assertEqual(dash_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(dash_resp.data["kpis"]["total_employees"], 2)
        self.assertGreaterEqual(dash_resp.data["kpis"]["total_enrolled_courses"], 1)

        csv_resp = self.client.get(reverse("organizations:workspace-analytics-export"))
        self.assertEqual(csv_resp.status_code, status.HTTP_200_OK)
        self.assertIn("text/csv", csv_resp["Content-Type"])

        # 5. Verify Employee My Learning view & permission restriction on admin endpoints
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_emp_token}")
        emp_learning_resp = self.client.get(reverse("organizations:workspace-my-learning"))
        self.assertEqual(emp_learning_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(emp_learning_resp.data["assigned_courses"]), 1)
        self.assertEqual(len(emp_learning_resp.data["assigned_learning_paths"]), 1)

        # Employee cannot access manager analytics
        denied_analytics = self.client.get(reverse("organizations:workspace-analytics"))
        self.assertEqual(denied_analytics.status_code, status.HTTP_403_FORBIDDEN)

    def test_business_assignments_quizzes_and_isolation(self) -> None:
        # Org A admin creates an assignment and a quiz
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")
        assign_resp = self.client.post(
            reverse("organizations:workspace-assignments"),
            {
                "course": str(self.course.id),
                "assignee_user": str(self.org_a_employee.id),
                "title": "Build REST API",
                "description": "Implement CRUD endpoints",
                "max_marks": 100,
            },
            format="json",
        )
        self.assertEqual(assign_resp.status_code, status.HTTP_201_CREATED)
        assignment_id = assign_resp.data["id"]
        sub_id = assign_resp.data["submissions"][0]["id"]

        quiz_resp = self.client.post(
            reverse("organizations:workspace-quizzes"),
            {
                "course": str(self.course.id),
                "title": "Python Fundamentals Quiz",
                "passing_score_pct": 70,
                "time_limit_minutes": 15,
            },
            format="json",
        )
        self.assertEqual(quiz_resp.status_code, status.HTTP_201_CREATED)

        # Employee submits assignment
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_emp_token}")
        submit_resp = self.client.post(
            reverse("organizations:workspace-assignment-submit", kwargs={"assignment_id": assignment_id}),
            {"submission_text": "Completed all endpoints."},
            format="json",
        )
        self.assertEqual(submit_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(submit_resp.data["status"], "submitted")

        # Org A admin grades submission
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")
        grade_resp = self.client.post(
            reverse("organizations:workspace-assignment-grade", kwargs={"submission_id": sub_id}),
            {"score": 92, "feedback": "Well structured."},
            format="json",
        )
        self.assertEqual(grade_resp.status_code, status.HTTP_200_OK)
        self.assertEqual(grade_resp.data["status"], "graded")
        self.assertEqual(grade_resp.data["score"], 92)

        # Org B admin cannot see Org A assignments or quizzes
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_b_admin_token}")
        b_assigns = self.client.get(reverse("organizations:workspace-assignments"))
        b_quizzes = self.client.get(reverse("organizations:workspace-quizzes"))
        self.assertEqual(b_assigns.status_code, status.HTTP_200_OK)
        self.assertEqual(len(b_assigns.data["results"]), 0)
        self.assertEqual(b_quizzes.status_code, status.HTTP_200_OK)
        self.assertEqual(len(b_quizzes.data["results"]), 0)

        # Course detail & certificates endpoints respond cleanly
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")
        detail_resp = self.client.get(
            reverse("organizations:workspace-course-detail", kwargs={"course_id": str(self.course.id)})
        )
        self.assertEqual(detail_resp.status_code, status.HTTP_200_OK)
        cert_resp = self.client.get(reverse("organizations:workspace-certificates"))
        self.assertEqual(cert_resp.status_code, status.HTTP_200_OK)

    def test_business_demo_data_seed_idempotency_and_clear(self) -> None:
        demo_url = reverse("organizations:workspace-demo-data")
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")

        status_resp = self.client.get(demo_url)
        self.assertEqual(status_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(status_resp.data["has_demo_data"])

        # Seed once
        seed_1 = self.client.post(demo_url, {}, format="json")
        self.assertEqual(seed_1.status_code, status.HTTP_201_CREATED)
        self.assertTrue(seed_1.data["has_demo_data"])

        # Seed again (idempotent - no duplicates)
        seed_2 = self.client.post(demo_url, {}, format="json")
        self.assertEqual(seed_2.status_code, status.HTTP_201_CREATED)
        members_after = OrganizationMembership.objects.filter(organization=self.org_a).count()
        self.assertEqual(members_after, 6)  # 2 genuine + 4 demo

        # Clear demo data leaves genuine members intact
        clear_resp = self.client.delete(demo_url)
        self.assertEqual(clear_resp.status_code, status.HTTP_200_OK)
        self.assertFalse(clear_resp.data["has_demo_data"])
        self.assertEqual(
            OrganizationMembership.objects.filter(organization=self.org_a).count(), 2
        )

    def test_blueprint_group_admin_csv_bulk_custom_courses_and_notifications(self) -> None:
        # 1. Create two teams & a Group Admin assigned to team_1
        team_1 = Team.objects.create(organization=self.org_a, name="Team Alpha", seat_limit=10)
        team_2 = Team.objects.create(organization=self.org_a, name="Team Beta", seat_limit=5)
        group_admin_user = User.objects.create_user(
            email="group.admin@acme.test",
            password="Str0ng!GroupAdmin1",
            full_name="Group Admin",
        )
        OrganizationMembership.objects.create(
            organization=self.org_a,
            user=group_admin_user,
            role=OrganizationMembership.Role.GROUP_ADMIN,
            team=team_1,
            is_active=True,
        )
        other_emp = User.objects.create_user(
            email="beta.emp@acme.test",
            password="Str0ng!BetaEmp1",
            full_name="Beta Employee",
        )
        other_membership = OrganizationMembership.objects.create(
            organization=self.org_a,
            user=other_emp,
            role=OrganizationMembership.Role.EMPLOYEE,
            team=team_2,
            is_active=True,
        )

        login_resp = self.client.post(
            reverse("organizations:business-login"),
            {"email": "group.admin@acme.test", "password": "Str0ng!GroupAdmin1"},
            format="json",
        )
        self.assertEqual(login_resp.status_code, status.HTTP_200_OK)
        group_admin_token = login_resp.data["access"]

        # Group Admin only sees Team Alpha, not Team Beta, and cannot access Beta Employee
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {group_admin_token}")
        teams_resp = self.client.get(reverse("organizations:team-list"))
        self.assertEqual(teams_resp.status_code, status.HTTP_200_OK)
        self.assertEqual([t["name"] for t in teams_resp.data["results"]], ["Team Alpha"])

        beta_detail = self.client.get(
            reverse("organizations:member-detail", kwargs={"member_id": str(other_membership.id)})
        )
        self.assertEqual(beta_detail.status_code, status.HTTP_403_FORBIDDEN)

        # 2. Org Admin CSV bulk import & resend invitation
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")
        bulk_resp = self.client.post(
            reverse("organizations:member-bulk-import"),
            {
                "csv_text": "email,full_name,role,job_title,team\nbulk1@acme.test,Bulk One,employee,Analyst,Team Alpha\n"
            },
            format="json",
        )
        self.assertEqual(bulk_resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(bulk_resp.data["created_count"], 1)

        inv_list = self.client.get(reverse("organizations:invitation-list"))
        inv_id = inv_list.data["results"][0]["id"]
        resend_resp = self.client.post(
            reverse("organizations:invitation-resend", kwargs={"invitation_id": inv_id}),
            {},
            format="json",
        )
        self.assertEqual(resend_resp.status_code, status.HTTP_200_OK)

        # 3. Company-Specific Custom Course + Lessons
        cc_resp = self.client.post(
            reverse("organizations:custom-course-list"),
            {
                "title": "Acme Security Onboarding",
                "description": "Internal security policies",
                "category": "Compliance",
                "level": "Beginner",
                "estimated_minutes": 45,
                "is_published": True,
            },
            format="json",
        )
        self.assertEqual(cc_resp.status_code, status.HTTP_201_CREATED)
        cc_id = cc_resp.data["id"]

        lesson_resp = self.client.post(
            reverse("organizations:custom-course-lesson-create", kwargs={"course_id": cc_id}),
            {
                "title": "Security Handbook PDF",
                "content_type": "pdf",
                "resource_url": "https://example.com/handbook.pdf",
                "order_index": 1,
                "duration_minutes": 15,
            },
            format="json",
        )
        self.assertEqual(lesson_resp.status_code, status.HTTP_201_CREATED)

        # 4. Notifications & Due-Date Reminders + Dashboard KPIs
        rem_resp = self.client.post(reverse("organizations:workspace-send-due-reminders"), {}, format="json")
        self.assertEqual(rem_resp.status_code, status.HTTP_200_OK)

        dash_resp = self.client.get(reverse("organizations:workspace-dashboard"))
        self.assertEqual(dash_resp.status_code, status.HTTP_200_OK)
        self.assertIn("seats_available", dash_resp.data["kpis"])
        self.assertIn("certificates_count", dash_resp.data["kpis"])

    def test_end_to_end_udemy_business_workflows(self) -> None:
        # 1. Org Admin invites employee -> Employee accepts -> becomes active
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")
        inv_resp = self.client.post(
            reverse("organizations:invitation-list"),
            {"email": "e2e.learner@acme.test", "full_name": "E2E Learner", "role": "employee"},
            format="json",
        )
        self.assertEqual(inv_resp.status_code, status.HTTP_201_CREATED)
        token = inv_resp.data["token"]

        e2e_user = User.objects.create_user(
            email="e2e.learner@acme.test",
            password="Str0ng!E2EPassword",
            full_name="E2E Learner",
        )
        self.client.force_authenticate(user=e2e_user)
        accept_resp = self.client.post(
            reverse("organizations:invitation-accept"),
            {"token": token},
            format="json",
        )
        self.assertEqual(accept_resp.status_code, status.HTTP_201_CREATED)
        self.client.force_authenticate(user=None)
        e2e_login = self.client.post(
            reverse("organizations:business-login"),
            {"email": "e2e.learner@acme.test", "password": "Str0ng!E2EPassword"},
            format="json",
        )
        self.assertEqual(e2e_login.status_code, status.HTTP_200_OK)
        e2e_token = e2e_login.data["access"]
        e2e_user_id = e2e_login.data["user"]["id"]

        # 2. Employee completes a quiz -> Org Admin monitors result
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")
        q_resp = self.client.post(
            reverse("organizations:workspace-quizzes"),
            {
                "course": str(self.course.id),
                "title": "E2E Quiz",
                "passing_score_pct": 70,
                "questions": [{"prompt": "1+1?", "options": ["1", "2"], "correct_index": 1}],
            },
            format="json",
        )
        self.assertEqual(q_resp.status_code, status.HTTP_201_CREATED)
        quiz_id = q_resp.data["id"]

        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {e2e_token}")
        q_submit = self.client.post(
            reverse("organizations:workspace-quiz-submit", kwargs={"quiz_id": quiz_id}),
            {"answers": {"0": 1}},
            format="json",
        )
        self.assertEqual(q_submit.status_code, status.HTTP_200_OK)
        self.assertEqual(q_submit.data["score_pct"], 100)
        self.assertTrue(q_submit.data["passed"])

        # 3. Course completion -> Certificate generated -> Admin views it
        Enrollment.objects.create(
            learner_id=e2e_user_id,
            course=self.course,
            status=Enrollment.Status.COMPLETED,
            progress_percent=100,
        )
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {self.org_a_admin_token}")
        certs = self.client.get(reverse("organizations:workspace-certificates"))
        self.assertEqual(certs.status_code, status.HTTP_200_OK)
        self.assertGreaterEqual(len(certs.data["results"]), 1)

        # 4. Deactivate employee -> Available seat count updates
        before_dash = self.client.get(reverse("organizations:workspace-dashboard")).data["kpis"]
        e2e_membership = OrganizationMembership.objects.get(
            organization=self.org_a, user_id=e2e_user_id
        )
        self.client.patch(
            reverse("organizations:member-detail", kwargs={"member_id": str(e2e_membership.id)}),
            {"is_active": False},
            format="json",
        )
        after_dash = self.client.get(reverse("organizations:workspace-dashboard")).data["kpis"]
        self.assertEqual(after_dash["seats_available"], before_dash["seats_available"] + 1)
