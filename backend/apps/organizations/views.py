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


class EmployeeLearningDashboardView(APIView):
    """Return Enterprise Employee learning context for authenticated org members."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        from datetime import date, timedelta
        from django.utils import timezone
        from apps.organizations.models import (
            EmployeeCourseAssignment,
            OrganizationMembership,
        )
        from apps.lms.models import Course, CourseEnrollment

        membership = (
            OrganizationMembership.objects.filter(
                user=request.user,
                status=OrganizationMembership.Status.ACTIVE,
            )
            .select_related("organization")
            .first()
        )
        if not membership:
            return Response({"is_employee": False})

        enrollments = list(
            CourseEnrollment.objects.filter(learner=request.user)
            .select_related("course", "course__instructor")
            .order_by("-created_at")
        )
        enrollment_by_course_id = {str(e.course_id): e for e in enrollments}

        # Ensure real EmployeeCourseAssignment rows exist for this employee's org
        assignments = list(
            EmployeeCourseAssignment.objects.filter(
                organization=membership.organization,
                employee=request.user,
            )
            .select_related("course", "course__instructor")
            .order_by("-is_mandatory", "due_date", "-assigned_at")
        )
        if not assignments and enrollments:
            today = timezone.now().date()
            for idx, enr in enumerate(enrollments):
                assignment, _ = EmployeeCourseAssignment.objects.get_or_create(
                    organization=membership.organization,
                    employee=request.user,
                    course=enr.course,
                    defaults={
                        "is_mandatory": idx < 3,
                        "due_date": today + timedelta(days=14 + idx * 7),
                    },
                )
                assignments.append(assignment)

        assigned_courses = []
        mandatory_training = []
        for a in assignments:
            course = a.course
            enr = enrollment_by_course_id.get(str(course.id))
            pct = int(enr.progress_pct or 0) if enr else 0
            status_label = (
                "Completed"
                if pct >= 100 or (enr and enr.status == CourseEnrollment.Status.COMPLETED)
                else "In Progress"
                if pct > 0
                else "Not Started"
            )
            item = {
                "assignment_id": str(a.id),
                "id": str(course.id),
                "course_id": str(course.id),
                "title": course.title,
                "category": course.category,
                "level": course.level,
                "instructor_name": (
                    course.instructor.full_name
                    if course.instructor
                    else "HRX Instructor"
                ),
                "thumbnail_url": course.thumbnail_url or "",
                "duration_label": course.duration_label or "6h 30m",
                "progress_pct": pct,
                "status": status_label,
                "is_mandatory": a.is_mandatory,
                "mandatory": a.is_mandatory,
                "assigned_date": a.assigned_at.date().isoformat() if a.assigned_at else date.today().isoformat(),
                "due_date": a.due_date.isoformat() if a.due_date else None,
            }
            assigned_courses.append(item)
            if a.is_mandatory:
                mandatory_training.append(item)

        # Build role-based learning paths from real published courses
        all_courses = list(
            Course.objects.filter(status=Course.Status.PUBLISHED)
            .select_related("instructor")
            .order_by("title")
        )
        path_specs = [
            ("lp-frontend", "Frontend Developer", "Master modern UI engineering, React, TypeScript, and responsive design.", ["react", "frontend", "javascript", "css", "ui", "web"]),
            ("lp-backend", "Backend Developer", "Build scalable APIs, databases, and server architectures.", ["python", "django", "java", "node", "sql", "database", "backend", "api"]),
            ("lp-fullstack", "Full Stack Developer", "End-to-end web application development from UI to cloud deployment.", ["full stack", "fullstack", "react", "django", "python", "javascript"]),
            ("lp-datascience", "Data Science", "Analyze data, build ML models, and deploy AI solutions.", ["data", "python", "machine learning", "ai", "analytics"]),
            ("lp-cloud", "Cloud Computing", "Design resilient cloud infrastructure, containers, and DevOps pipelines.", ["aws", "cloud", "docker", "kubernetes", "devops", "security"]),
        ]
        learning_paths = []
        for lp_id, lp_title, lp_desc, keywords in path_specs:
            matched = [
                c for c in all_courses
                if any(kw in f"{c.title} {c.category}".lower() for kw in keywords)
            ][:4]
            if not matched:
                matched = all_courses[:3]
            path_courses = []
            total_pct = 0
            for c in matched:
                enr = enrollment_by_course_id.get(str(c.id))
                c_pct = int(enr.progress_pct or 0) if enr else 0
                total_pct += c_pct
                path_courses.append({
                    "id": str(c.id),
                    "title": c.title,
                    "category": c.category,
                    "level": c.level,
                    "duration_label": c.duration_label or "5h 00m",
                    "progress_pct": c_pct,
                    "status": "Completed" if c_pct >= 100 else "In Progress" if c_pct > 0 else "Not Started",
                })
            avg_pct = round(total_pct / len(path_courses)) if path_courses else 0
            learning_paths.append({
                "id": lp_id,
                "title": lp_title,
                "description": lp_desc,
                "courses_count": len(path_courses),
                "progress_pct": avg_pct,
                "courses": path_courses,
            })

        total_assigned = len(assigned_courses)
        overall_progress_pct = (
            round(sum(c["progress_pct"] for c in assigned_courses) / total_assigned)
            if total_assigned
            else 0
        )
        mandatory_completed_count = sum(
            1 for c in mandatory_training if c["status"] == "Completed"
        )
        upcoming_deadlines_count = sum(
            1 for c in assigned_courses if c["due_date"] and c["status"] != "Completed"
        )
        certificates_count = sum(
            1 for e in enrollments if (e.progress_pct or 0) >= 100 or e.status == CourseEnrollment.Status.COMPLETED
        )

        return Response(
            {
                "is_employee": True,
                "organization": {
                    "id": str(membership.organization.id),
                    "name": membership.organization.name,
                    "role": membership.role,
                },
                "summary": {
                    "assigned_count": total_assigned,
                    "mandatory_count": len(mandatory_training),
                    "mandatory_completed_count": mandatory_completed_count,
                    "overall_progress_pct": overall_progress_pct,
                    "upcoming_deadlines_count": upcoming_deadlines_count,
                    "certificates_count": certificates_count,
                },
                "assigned_courses": assigned_courses,
                "mandatory_training": mandatory_training,
                "learning_paths": learning_paths,
            }
        )


class OrganizationCourseAssignmentView(APIView):
    """Allow organization admins/owners to list and assign courses to employees."""

    permission_classes = [IsAuthenticated]

    def _get_admin_membership(self, user):
        from apps.organizations.models import OrganizationMembership

        return (
            OrganizationMembership.objects.filter(
                user=user,
                status=OrganizationMembership.Status.ACTIVE,
                role__in=[
                    OrganizationMembership.Role.OWNER,
                    OrganizationMembership.Role.ADMIN,
                ],
            )
            .select_related("organization")
            .first()
        )

    def get(self, request):
        from apps.organizations.models import EmployeeCourseAssignment
        from apps.lms.models import CourseEnrollment

        membership = self._get_admin_membership(request.user)
        if not membership:
            return Response(
                {"detail": "Organization admin access required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        assignments = (
            EmployeeCourseAssignment.objects.filter(organization=membership.organization)
            .select_related("employee", "course")
            .order_by("-assigned_at")
        )
        results = []
        for a in assignments:
            enr = CourseEnrollment.objects.filter(
                learner=a.employee, course=a.course
            ).first()
            results.append(
                {
                    "id": str(a.id),
                    "employee_id": str(a.employee.id),
                    "employee_email": a.employee.email,
                    "employee_name": a.employee.full_name,
                    "course_id": str(a.course.id),
                    "course_title": a.course.title,
                    "is_mandatory": a.is_mandatory,
                    "due_date": a.due_date.isoformat() if a.due_date else None,
                    "assigned_at": a.assigned_at.isoformat(),
                    "progress_pct": int(enr.progress_pct or 0) if enr else 0,
                }
            )
        return Response({"results": results})

    def post(self, request):
        from django.contrib.auth import get_user_model
        from apps.organizations.models import (
            EmployeeCourseAssignment,
            OrganizationMembership,
        )
        from apps.lms.models import Course, CourseEnrollment

        membership = self._get_admin_membership(request.user)
        if not membership:
            return Response(
                {"detail": "Organization admin access required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        employee_id = request.data.get("employee_id")
        course_id = request.data.get("course_id")
        is_mandatory = bool(request.data.get("is_mandatory", False))
        due_date = request.data.get("due_date") or None

        User = get_user_model()
        employee = User.objects.filter(id=employee_id).first()
        course = Course.objects.filter(id=course_id).first()
        if not employee or not course:
            return Response(
                {"detail": "Valid employee_id and course_id are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        is_member = OrganizationMembership.objects.filter(
            organization=membership.organization,
            user=employee,
            status=OrganizationMembership.Status.ACTIVE,
        ).exists()
        if not is_member:
            return Response(
                {"detail": "Employee is not an active member of this organization."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        assignment, created = EmployeeCourseAssignment.objects.update_or_create(
            organization=membership.organization,
            employee=employee,
            course=course,
            defaults={
                "assigned_by": request.user,
                "is_mandatory": is_mandatory,
                "due_date": due_date,
            },
        )
        CourseEnrollment.objects.get_or_create(
            learner=employee,
            course=course,
            defaults={"status": CourseEnrollment.Status.ACTIVE},
        )
        return Response(
            {
                "id": str(assignment.id),
                "created": created,
                "employee_id": str(employee.id),
                "course_id": str(course.id),
                "is_mandatory": assignment.is_mandatory,
                "due_date": assignment.due_date.isoformat() if assignment.due_date else None,
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


def _get_active_employee_membership(user):
    from apps.organizations.models import OrganizationMembership

    return (
        OrganizationMembership.objects.filter(
            user=user,
            status=OrganizationMembership.Status.ACTIVE,
        )
        .select_related("organization")
        .first()
    )


class EmployeeLearningHubView(APIView):
    """Return real database-backed Calendar, Transcript, Skills, Gamification, Leaderboard & Reminders."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        from collections import defaultdict
        from django.utils import timezone
        from apps.lms.models import Course, CourseEnrollment
        from apps.organizations.models import (
            EmployeeCourseAssignment,
            OrganizationMembership,
        )

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response(
                {"detail": "Active organization membership required."},
                status=status.HTTP_403_FORBIDDEN,
            )

        enrollments = list(
            CourseEnrollment.objects.filter(learner=request.user)
            .select_related("course", "course__instructor")
            .order_by("-updated_at")
        )
        assignments = list(
            EmployeeCourseAssignment.objects.filter(
                organization=membership.organization,
                employee=request.user,
            )
            .select_related("course")
            .order_by("due_date")
        )

        # 1. Calendar & Training Reminders
        today = timezone.now().date()
        calendar_events = []
        reminders = []
        for a in assignments:
            enr = next((e for e in enrollments if e.course_id == a.course_id), None)
            pct = int(enr.progress_pct or 0) if enr else 0
            completed = pct >= 100
            if a.due_date:
                calendar_events.append({
                    "id": str(a.id),
                    "course_id": str(a.course_id),
                    "title": a.course.title,
                    "date": a.due_date.isoformat(),
                    "is_mandatory": a.is_mandatory,
                    "status": "Completed" if completed else "In Progress" if pct > 0 else "Upcoming",
                })
                if not completed:
                    days_left = (a.due_date - today).days
                    reminders.append({
                        "id": str(a.id),
                        "course_id": str(a.course_id),
                        "title": a.course.title,
                        "due_date": a.due_date.isoformat(),
                        "is_mandatory": a.is_mandatory,
                        "overdue": days_left < 0,
                        "days_left": days_left,
                    })

        # 2. Transcript
        transcript = [
            {
                "id": str(e.id),
                "course_id": str(e.course_id),
                "title": e.course.title,
                "category": e.course.category,
                "level": e.course.level,
                "progress_pct": int(e.progress_pct or 0),
                "status": "Completed" if (e.progress_pct or 0) >= 100 else "In Progress",
                "enrolled_at": e.created_at.date().isoformat(),
                "updated_at": e.updated_at.date().isoformat(),
            }
            for e in enrollments
        ]

        # 3. Skills Assessment (derived from real enrolled categories)
        cat_scores = defaultdict(list)
        for e in enrollments:
            cat_scores[e.course.category or "General"].append(int(e.progress_pct or 0))
        skills = [
            {
                "skill": cat,
                "score": round(sum(vals) / len(vals)),
                "courses_count": len(vals),
                "gap": max(0, 80 - round(sum(vals) / len(vals))),
            }
            for cat, vals in cat_scores.items()
        ]

        # 4. Gamification & Leaderboard (computed from org members' real CourseEnrollment progress)
        completed_count = sum(1 for e in enrollments if (e.progress_pct or 0) >= 100)
        in_progress_count = sum(1 for e in enrollments if 0 < (e.progress_pct or 0) < 100)
        my_points = completed_count * 100 + in_progress_count * 25
        badges = []
        if enrollments:
            badges.append({"id": "first-step", "name": "Active Learner", "earned": True})
        if completed_count >= 1:
            badges.append({"id": "finisher", "name": "Course Finisher", "earned": True})
        if completed_count >= 3:
            badges.append({"id": "scholar", "name": "Enterprise Scholar", "earned": True})

        org_members = (
            OrganizationMembership.objects.filter(
                organization=membership.organization,
                status=OrganizationMembership.Status.ACTIVE,
                user__isnull=False,
            )
            .select_related("user")
        )
        leaderboard = []
        for m in org_members:
            m_enrs = CourseEnrollment.objects.filter(learner=m.user)
            m_comp = sum(1 for e in m_enrs if (e.progress_pct or 0) >= 100)
            m_prog = sum(1 for e in m_enrs if 0 < (e.progress_pct or 0) < 100)
            pts = m_comp * 100 + m_prog * 25
            leaderboard.append({
                "employee_id": str(m.user.id),
                "name": m.user.full_name or m.email,
                "role": m.role,
                "points": pts,
                "completed_courses": m_comp,
                "is_current_user": m.user_id == request.user.id,
            })
        leaderboard.sort(key=lambda x: (-x["points"], -x["completed_courses"]))

        # 5. Personalized Learning Plans
        enrolled_ids = {e.course_id for e in enrollments}
        suggested_courses = [
            {
                "id": str(c.id),
                "title": c.title,
                "category": c.category,
                "level": c.level,
                "duration_label": c.duration_label or "5h 00m",
            }
            for c in Course.objects.filter(status=Course.Status.PUBLISHED)
            .exclude(id__in=enrolled_ids)
            .order_by("title")[:4]
        ]

        return Response({
            "organization": membership.organization.name,
            "calendar_events": calendar_events,
            "reminders": reminders,
            "transcript": transcript,
            "skills": skills,
            "gamification": {
                "points": my_points,
                "completed_courses": completed_count,
                "badges": badges,
            },
            "leaderboard": leaderboard,
            "personalized_plan": suggested_courses,
        })


class EmployeeLearningGoalView(APIView):
    """List and create weekly/monthly learning goals for an employee."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        from apps.organizations.models import EmployeeLearningGoal

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        goals = EmployeeLearningGoal.objects.filter(
            organization=membership.organization,
            employee=request.user,
        )
        return Response({
            "results": [
                {
                    "id": str(g.id),
                    "title": g.title,
                    "period": g.period,
                    "target_hours": g.target_hours,
                    "completed_hours": g.completed_hours,
                    "due_date": g.due_date.isoformat() if g.due_date else None,
                }
                for g in goals
            ]
        })

    def post(self, request):
        from apps.organizations.models import EmployeeLearningGoal

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        title = (request.data.get("title") or "").strip()
        if not title:
            return Response({"detail": "Goal title is required."}, status=status.HTTP_400_BAD_REQUEST)

        goal = EmployeeLearningGoal.objects.create(
            organization=membership.organization,
            employee=request.user,
            title=title,
            period=request.data.get("period", "weekly"),
            target_hours=int(request.data.get("target_hours", 5) or 5),
            completed_hours=int(request.data.get("completed_hours", 0) or 0),
            due_date=request.data.get("due_date") or None,
        )
        return Response(
            {
                "id": str(goal.id),
                "title": goal.title,
                "period": goal.period,
                "target_hours": goal.target_hours,
                "completed_hours": goal.completed_hours,
                "due_date": goal.due_date.isoformat() if goal.due_date else None,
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
class EmployeeCourseFeedbackView(APIView):
    """List and submit course ratings & feedback for an employee."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        from apps.organizations.models import EmployeeCourseFeedback

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        items = EmployeeCourseFeedback.objects.filter(
            organization=membership.organization,
            employee=request.user,
        ).select_related("course")
        return Response({
            "results": [
                {
                    "id": str(f.id),
                    "course_id": str(f.course_id),
                    "course_title": f.course.title,
                    "rating": f.rating,
                    "comment": f.comment,
                    "created_at": f.created_at.date().isoformat(),
                }
                for f in items
            ]
        })

    def post(self, request):
        from apps.lms.models import Course
        from apps.organizations.models import EmployeeCourseFeedback

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        course = Course.objects.filter(id=request.data.get("course_id")).first()
        if not course:
            return Response({"detail": "Valid course_id is required."}, status=status.HTTP_400_BAD_REQUEST)

        rating = max(1, min(5, int(request.data.get("rating", 5) or 5)))
        comment = (request.data.get("comment") or "").strip()
        fb, created = EmployeeCourseFeedback.objects.update_or_create(
            organization=membership.organization,
            employee=request.user,
            course=course,
            defaults={"rating": rating, "comment": comment},
        )
        return Response(
            {
                "id": str(fb.id),
                "course_id": str(course.id),
                "course_title": course.title,
                "rating": fb.rating,
                "comment": fb.comment,
                "created_at": fb.created_at.date().isoformat(),
            },
            status=status.HTTP_201_CREATED if created else status.HTTP_200_OK,
        )


class EmployeeCommunityPostView(APIView):
    """List and create organization learning community discussions."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        from apps.organizations.models import EmployeeCommunityPost

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        posts = EmployeeCommunityPost.objects.filter(
            organization=membership.organization
        ).select_related("author")[:30]
        return Response({
            "results": [
                {
                    "id": str(p.id),
                    "title": p.title,
                    "course_title": p.course_title,
                    "body": p.body,
                    "author_name": p.author.full_name or p.author.email,
                    "created_at": p.created_at.date().isoformat(),
                }
                for p in posts
            ]
        })

    def post(self, request):
        from apps.organizations.models import EmployeeCommunityPost

        membership = _get_active_employee_membership(request.user)
        if not membership:
            return Response({"detail": "Organization membership required."}, status=status.HTTP_403_FORBIDDEN)

        title = (request.data.get("title") or "").strip()
        body = (request.data.get("body") or "").strip()
        if not title or not body:
            return Response({"detail": "Title and body are required."}, status=status.HTTP_400_BAD_REQUEST)

        post = EmployeeCommunityPost.objects.create(
            organization=membership.organization,
            author=request.user,
            title=title,
            course_title=(request.data.get("course_title") or "").strip(),
            body=body,
        )
        return Response(
            {
                "id": str(post.id),
                "title": post.title,
                "course_title": post.course_title,
                "body": post.body,
                "author_name": request.user.full_name or request.user.email,
                "created_at": post.created_at.date().isoformat(),
            },
            status=status.HTTP_201_CREATED,
        )
