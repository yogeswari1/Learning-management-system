"""Super Admin Dashboard, Courses, Categories, and Enrollments API views."""

from datetime import timedelta
from decimal import Decimal

from django.contrib.auth import get_user_model
from django.db.models import Q, Sum
from django.db.models.functions import TruncDate
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.text import slugify
from rest_framework import status
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsSuperAdmin
from apps.audit.models import AuditLog
from apps.audit.services import record_audit_event

from .models import (
    Category,
    Course,
    CourseAssessment,
    CourseAssignment,
    CourseEnrollment,
)
from .serializers import (
    AdminEnrollmentSerializer,
    CategorySerializer,
    CourseAssessmentSerializer,
    CourseAssignmentSerializer,
    CourseSerializer,
)

User = get_user_model()


def _paginate_queryset(request: Request, qs, serializer_cls):
    try:
        page = max(1, int(request.query_params.get("page", 1)))
    except (TypeError, ValueError):
        page = 1
    try:
        page_size = min(100, max(1, int(request.query_params.get("page_size", 10))))
    except (TypeError, ValueError):
        page_size = 10

    total = qs.count()
    start = (page - 1) * page_size
    end = start + page_size
    items = qs[start:end]

    next_url = f"?page={page + 1}&page_size={page_size}" if end < total else None
    prev_url = f"?page={page - 1}&page_size={page_size}" if page > 1 else None
    return {
        "count": total,
        "next": next_url,
        "previous": prev_url,
        "results": serializer_cls(items, many=True).data,
    }


class AdminDashboardOverviewView(APIView):
    """Live PostgreSQL KPIs for the Super Admin Dashboard Overview."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        total_courses = Course.objects.count()
        total_learners = User.objects.filter(
            is_super_admin=False, is_staff=False, is_superuser=False
        ).count()
        active_learners = User.objects.filter(
            is_super_admin=False, is_staff=False, is_superuser=False, is_active=True
        ).count()

        enrollments = CourseEnrollment.objects.exclude(
            status=CourseEnrollment.Status.CANCELLED
        )
        total_enrollments = enrollments.count()
        completed_count = enrollments.filter(
            status=CourseEnrollment.Status.COMPLETED
        ).count()
        completion_rate = (
            round((completed_count / total_enrollments) * 100)
            if total_enrollments > 0
            else 0
        )
        revenue_agg = enrollments.aggregate(total=Sum("amount_paid"))["total"]
        total_revenue = float(revenue_agg or Decimal("0"))

        return Response(
            {
                "total_courses": total_courses,
                "total_learners": total_learners,
                "total_enrollments": total_enrollments,
                "total_revenue": total_revenue,
                "active_learners": active_learners,
                "completion_rate": completion_rate,
                "currency": "USD",
                "updated_at": timezone.now().isoformat(),
            }
        )


class AdminDashboardTrendsView(APIView):
    """Range-scoped revenue and enrollment trends from PostgreSQL."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        range_key = request.query_params.get("range", "30d").strip().lower()
        days_map = {"today": 1, "7d": 7, "30d": 30, "90d": 90, "year": 365}
        days = days_map.get(range_key, 30)
        since = timezone.now() - timedelta(days=days)

        rows = (
            CourseEnrollment.objects.filter(created_at__gte=since)
            .exclude(status=CourseEnrollment.Status.CANCELLED)
            .annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(revenue=Sum("amount_paid"))
            .order_by("day")
        )
        counts_by_day = {
            r["day"]: CourseEnrollment.objects.filter(created_at__date=r["day"])
            .exclude(status=CourseEnrollment.Status.CANCELLED)
            .count()
            for r in rows
        }

        monthly_revenue = [
            {"label": r["day"].strftime("%b %d"), "revenue": float(r["revenue"] or 0)}
            for r in rows
        ]
        enrollment_trends = [
            {"label": r["day"].strftime("%b %d"), "enrollments": counts_by_day[r["day"]]}
            for r in rows
        ]

        return Response(
            {
                "range": range_key,
                "currency": "USD",
                "monthly_revenue": monthly_revenue,
                "enrollment_trends": enrollment_trends,
            }
        )


class AdminRecentEnrollmentsView(APIView):
    """Recent enrollments table for Super Admin Dashboard."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        qs = CourseEnrollment.objects.select_related("course").order_by("-created_at")[:10]
        results = [
            {
                "id": str(item.id),
                "learner_name": item.learner_name,
                "learner_email": item.learner_email,
                "course_title": item.course.title,
                "status": item.status,
                "enrolled_at": item.created_at.isoformat(),
            }
            for item in qs
        ]
        return Response({"results": results})


class AdminRecentOrdersView(APIView):
    """Recent enrollment payment records for Super Admin Dashboard."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        qs = (
            CourseEnrollment.objects.filter(amount_paid__gt=0)
            .select_related("course")
            .order_by("-created_at")[:10]
        )
        results = [
            {
                "id": str(item.id),
                "order_number": f"ORD-{str(item.id)[:8].upper()}",
                "learner_name": item.learner_name,
                "course_title": item.course.title,
                "amount": float(item.amount_paid),
                "currency": "USD",
                "status": "paid",
                "created_at": item.created_at.isoformat(),
            }
            for item in qs
        ]
        return Response({"results": results})


class AdminCourseListCreateView(APIView):
    """Super Admin course listing, filtering, pagination, and creation."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        qs = Course.objects.select_related("instructor").prefetch_related(
            "sections__lectures", "assessments", "assignments"
        )
        search = request.query_params.get("search", "").strip()
        status_filter = request.query_params.get("status", "").strip().lower()
        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(category__icontains=search)
                | Q(description__icontains=search)
            )
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        return Response(_paginate_queryset(request, qs, CourseSerializer))

    def post(self, request: Request) -> Response:
        serializer = CourseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        requested_status = str(request.data.get("status", Course.Status.DRAFT)).strip().lower()
        valid_statuses = {choice[0] for choice in Course.Status.choices}
        next_status = requested_status if requested_status in valid_statuses else Course.Status.DRAFT
        course = serializer.save(
            instructor=request.user,
            status=next_status,
            published_at=timezone.now() if next_status == Course.Status.PUBLISHED else None,
        )
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.course.created",
            resource_type="Course",
            resource_id=str(course.id),
            summary=f"Super Admin {request.user.email} created course '{course.title}'.",
        )
        return Response(CourseSerializer(course).data, status=status.HTTP_201_CREATED)


class AdminCourseDetailView(APIView):
    """Retrieve, update, or delete any Course as Super Admin."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request, course_id: str) -> Response:
        course = get_object_or_404(Course.objects.select_related("instructor"), id=course_id)
        return Response(CourseSerializer(course).data)

    def patch(self, request: Request, course_id: str) -> Response:
        course = get_object_or_404(Course, id=course_id)
        before = {
            "status": course.status,
            "market_availability": course.market_availability,
            "visibility": course.visibility,
            "is_subscription_eligible": course.is_subscription_eligible,
        }
        serializer = CourseSerializer(course, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()

        requested_status = str(request.data.get("status", "")).strip().lower()
        valid_statuses = {choice[0] for choice in Course.Status.choices}
        if requested_status in valid_statuses:
            updated.status = requested_status
            if requested_status == Course.Status.PUBLISHED and not updated.published_at:
                updated.published_at = timezone.now()
            updated.save(update_fields=["status", "published_at", "updated_at"])

        after = {
            "status": updated.status,
            "market_availability": updated.market_availability,
            "visibility": updated.visibility,
            "is_subscription_eligible": updated.is_subscription_eligible,
        }
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.course.updated",
            resource_type="Course",
            resource_id=str(updated.id),
            summary=f"Super Admin {request.user.email} updated course '{updated.title}'.",
            metadata={"before": before, "after": after},
        )
        return Response(CourseSerializer(updated).data)

    def delete(self, request: Request, course_id: str) -> Response:
        course = get_object_or_404(Course, id=course_id)
        title = course.title
        course.delete()
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.course.deleted",
            resource_type="Course",
            resource_id=str(course_id),
            summary=f"Super Admin {request.user.email} deleted course '{title}'.",
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminCategoryListCreateView(APIView):
    """Super Admin category listing, filtering, pagination, and creation.

    NOTE: In config/urls.py, apps.categories.urls is currently mounted before
    apps.lms.superadmin_urls, so /api/v1/categories/ requests are currently
    shadowed by apps.categories.views. Flagged for team route consolidation.
    """

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        qs = Category.objects.all()
        search = request.query_params.get("search", "").strip()
        status_filter = request.query_params.get("status", "").strip().lower()
        if search:
            qs = qs.filter(
                Q(name__icontains=search)
                | Q(slug__icontains=search)
                | Q(description__icontains=search)
            )
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        return Response(_paginate_queryset(request, qs, CategorySerializer))

    def post(self, request: Request) -> Response:
        payload = request.data.copy() if hasattr(request.data, "copy") else dict(request.data)
        if not str(payload.get("slug", "")).strip() and payload.get("name"):
            payload["slug"] = slugify(str(payload["name"]))
        serializer = CategorySerializer(data=payload)
        serializer.is_valid(raise_exception=True)
        category = serializer.save()
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.category.created",
            resource_type="Category",
            resource_id=str(category.id),
            summary=f"Super Admin {request.user.email} created category '{category.name}'.",
        )
        return Response(CategorySerializer(category).data, status=status.HTTP_201_CREATED)


class AdminCategoryDetailView(APIView):
    """Retrieve, update, or delete a Category as Super Admin."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request, category_id: str) -> Response:
        category = get_object_or_404(Category, id=category_id)
        return Response(CategorySerializer(category).data)

    def patch(self, request: Request, category_id: str) -> Response:
        category = get_object_or_404(Category, id=category_id)
        serializer = CategorySerializer(category, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.category.updated",
            resource_type="Category",
            resource_id=str(updated.id),
            summary=f"Super Admin {request.user.email} updated category '{updated.name}'.",
        )
        return Response(CategorySerializer(updated).data)

    def delete(self, request: Request, category_id: str) -> Response:
        category = get_object_or_404(Category, id=category_id)
        deleted_id = str(category.id)
        deleted_name = category.name
        category.delete()
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.category.deleted",
            resource_type="Category",
            resource_id=deleted_id,
            summary=f"Super Admin {request.user.email} deleted category '{deleted_name}'.",
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminEnrollmentListCreateView(APIView):
    """Super Admin enrollment listing, filtering, pagination, and manual enrollment."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        qs = CourseEnrollment.objects.select_related("course", "learner")
        search = request.query_params.get("search", "").strip()
        status_filter = request.query_params.get("status", "").strip().lower()
        course_id = request.query_params.get("course", "").strip()
        if search:
            qs = qs.filter(
                Q(learner_name__icontains=search)
                | Q(learner_email__icontains=search)
                | Q(course__title__icontains=search)
            )
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        if course_id:
            qs = qs.filter(course_id=course_id)
        return Response(_paginate_queryset(request, qs, AdminEnrollmentSerializer))

    def post(self, request: Request) -> Response:
        learner_id = str(request.data.get("learner_id", "")).strip()
        course_id = str(request.data.get("course_id", "")).strip()
        learner = get_object_or_404(User, id=learner_id)
        course = get_object_or_404(Course, id=course_id)

        if CourseEnrollment.objects.filter(course=course, learner_email=learner.email).exists():
            return Response(
                {"detail": "Learner is already enrolled in this course."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        next_status = str(request.data.get("status", CourseEnrollment.Status.ACTIVE)).strip().lower()
        if next_status not in {c[0] for c in CourseEnrollment.Status.choices}:
            next_status = CourseEnrollment.Status.ACTIVE

        enrollment = CourseEnrollment.objects.create(
            course=course,
            learner=learner,
            learner_name=learner.full_name or learner.email,
            learner_email=learner.email,
            status=next_status,
            amount_paid=course.price,
        )
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.enrollment.created",
            resource_type="CourseEnrollment",
            resource_id=str(enrollment.id),
            summary=f"Super Admin {request.user.email} enrolled '{enrollment.learner_email}' in '{course.title}'.",
            metadata={"status": enrollment.status, "course_id": str(course.id)},
        )
        return Response(
            AdminEnrollmentSerializer(enrollment).data,
            status=status.HTTP_201_CREATED,
        )


class AdminEnrollmentDetailView(APIView):
    """Retrieve or update an Enrollment (e.g., status/progress) as Super Admin."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request, enrollment_id: str) -> Response:
        enrollment = get_object_or_404(
            CourseEnrollment.objects.select_related("course", "learner"),
            id=enrollment_id,
        )
        return Response(AdminEnrollmentSerializer(enrollment).data)

    def patch(self, request: Request, enrollment_id: str) -> Response:
        enrollment = get_object_or_404(
            CourseEnrollment.objects.select_related("course", "learner"),
            id=enrollment_id,
        )
        previous_status = enrollment.status
        previous_progress = enrollment.progress_pct
        next_status = str(request.data.get("status", "")).strip().lower()
        if next_status in {c[0] for c in CourseEnrollment.Status.choices}:
            enrollment.status = next_status
        if "progress_percent" in request.data:
            try:
                pct = max(0, min(100, int(request.data["progress_percent"])))
                enrollment.progress_pct = pct
            except (TypeError, ValueError):
                pass
        enrollment.save(update_fields=["status", "progress_pct", "updated_at"])
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.enrollment.updated",
            resource_type="CourseEnrollment",
            resource_id=str(enrollment.id),
            summary=f"Super Admin {request.user.email} updated enrollment for '{enrollment.learner_email}' ({previous_status} -> {enrollment.status}).",
            metadata={
                "previous_status": previous_status,
                "status": enrollment.status,
                "previous_progress_pct": previous_progress,
                "progress_pct": enrollment.progress_pct,
            },
        )
        return Response(AdminEnrollmentSerializer(enrollment).data)


def _serialize_order(item: CourseEnrollment) -> dict:
    if item.status == CourseEnrollment.Status.CANCELLED:
        order_status = "refunded"
    elif item.amount_paid and item.amount_paid > 0:
        order_status = "paid"
    else:
        order_status = "pending"

    return {
        "id": str(item.id),
        "order_number": f"ORD-{str(item.id)[:8].upper()}",
        "enrollment_id": str(item.id),
        "learner_name": item.learner_name,
        "learner_email": item.learner_email,
        "course_id": str(item.course_id),
        "course_title": item.course.title,
        "amount": float(item.amount_paid or Decimal("0")),
        "currency": "USD",
        "payment_method": "LMS Checkout",
        "status": order_status,
        "enrollment_status": item.status,
        "created_at": item.created_at.isoformat(),
    }


class AdminOrderListView(APIView):
    """Super Admin orders and payment transactions backed by PostgreSQL CourseEnrollment."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        qs = CourseEnrollment.objects.select_related("course").order_by("-created_at")

        search = request.query_params.get("search", "").strip()
        status_filter = request.query_params.get("status", "").strip().lower()
        range_key = request.query_params.get("range", "").strip().lower()
        date_from = request.query_params.get("date_from", "").strip()
        date_to = request.query_params.get("date_to", "").strip()

        if range_key in {"7d", "30d", "90d"}:
            days = {"7d": 7, "30d": 30, "90d": 90}[range_key]
            qs = qs.filter(created_at__gte=timezone.now() - timedelta(days=days))
        if date_from:
            qs = qs.filter(created_at__date__gte=date_from)
        if date_to:
            qs = qs.filter(created_at__date__lte=date_to)

        if search:
            normalized_hex = search.upper().removeprefix("ORD-").lower()
            qs = qs.filter(
                Q(learner_name__icontains=search)
                | Q(learner_email__icontains=search)
                | Q(course__title__icontains=search)
                | Q(id__icontains=normalized_hex)
            )

        if status_filter == "paid":
            qs = qs.exclude(status=CourseEnrollment.Status.CANCELLED).filter(
                amount_paid__gt=0
            )
        elif status_filter == "pending":
            qs = qs.exclude(status=CourseEnrollment.Status.CANCELLED).filter(
                amount_paid__lte=0
            )
        elif status_filter == "refunded":
            qs = qs.filter(status=CourseEnrollment.Status.CANCELLED)
        elif status_filter == "failed":
            qs = qs.none()

        total_revenue = float(
            qs.exclude(status=CourseEnrollment.Status.CANCELLED).aggregate(
                total=Sum("amount_paid")
            )["total"]
            or Decimal("0")
        )
        paid_count = (
            qs.exclude(status=CourseEnrollment.Status.CANCELLED)
            .filter(amount_paid__gt=0)
            .count()
        )
        pending_count = (
            qs.exclude(status=CourseEnrollment.Status.CANCELLED)
            .filter(amount_paid__lte=0)
            .count()
        )
        refunded_count = qs.filter(status=CourseEnrollment.Status.CANCELLED).count()

        try:
            page = max(1, int(request.query_params.get("page", 1)))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = min(100, max(1, int(request.query_params.get("page_size", 8))))
        except (TypeError, ValueError):
            page_size = 8

        total = qs.count()
        start = (page - 1) * page_size
        end = start + page_size
        items = [_serialize_order(item) for item in qs[start:end]]

        return Response(
            {
                "count": total,
                "next": f"?page={page + 1}&page_size={page_size}" if end < total else None,
                "previous": f"?page={page - 1}&page_size={page_size}" if page > 1 else None,
                "summary": {
                    "total_revenue": total_revenue,
                    "paid_count": paid_count,
                    "pending_count": pending_count,
                    "refunded_count": refunded_count,
                },
                "results": items,
            }
        )


class AdminOrderDetailView(APIView):
    """Retrieve a single Order & Payment transaction as Super Admin."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request, order_id: str) -> Response:
        item = get_object_or_404(
            CourseEnrollment.objects.select_related("course"), id=order_id
        )
        return Response(_serialize_order(item))


def _serialize_admin_assessment(item: CourseAssessment) -> dict:
    return {
        "id": str(item.id),
        "course_id": str(item.course_id),
        "course_title": item.course.title,
        "title": item.title,
        "description": item.description,
        "passing_score_pct": item.passing_score_pct,
        "time_limit_minutes": item.time_limit_minutes,
        "questions_count": len(item.questions or []),
        "questions": item.questions or [],
        "status": "published" if item.is_published else "draft",
        "is_published": item.is_published,
        "created_at": item.created_at.isoformat(),
        "updated_at": item.updated_at.isoformat(),
    }


class AdminAssessmentListCreateView(APIView):
    """Super Admin assessments listing, filtering, pagination, and creation."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        qs = CourseAssessment.objects.select_related("course").order_by("-created_at")
        search = request.query_params.get("search", "").strip()
        status_filter = request.query_params.get("status", "").strip().lower()
        course_id = request.query_params.get("course", "").strip()

        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(course__title__icontains=search)
            )
        if course_id and course_id != "all":
            qs = qs.filter(course_id=course_id)
        if status_filter == "published":
            qs = qs.filter(is_published=True)
        elif status_filter == "draft":
            qs = qs.filter(is_published=False)

        total = qs.count()
        published_count = qs.filter(is_published=True).count()
        draft_count = qs.filter(is_published=False).count()

        try:
            page = max(1, int(request.query_params.get("page", 1)))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = min(100, max(1, int(request.query_params.get("page_size", 8))))
        except (TypeError, ValueError):
            page_size = 8

        start = (page - 1) * page_size
        end = start + page_size
        results = [_serialize_admin_assessment(item) for item in qs[start:end]]
        return Response(
            {
                "count": total,
                "next": f"?page={page + 1}&page_size={page_size}" if end < total else None,
                "previous": f"?page={page - 1}&page_size={page_size}" if page > 1 else None,
                "summary": {
                    "total": total,
                    "published": published_count,
                    "draft": draft_count,
                },
                "results": results,
            }
        )

    def post(self, request: Request) -> Response:
        course = get_object_or_404(Course, id=str(request.data.get("course_id") or request.data.get("course") or ""))
        serializer = CourseAssessmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assessment = serializer.save(course=course)
        return Response(_serialize_admin_assessment(assessment), status=status.HTTP_201_CREATED)


class AdminAssessmentDetailView(APIView):
    """Retrieve, update, or delete an Assessment as Super Admin."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request, assessment_id: str) -> Response:
        item = get_object_or_404(CourseAssessment.objects.select_related("course"), id=assessment_id)
        return Response(_serialize_admin_assessment(item))

    def patch(self, request: Request, assessment_id: str) -> Response:
        item = get_object_or_404(CourseAssessment.objects.select_related("course"), id=assessment_id)
        serializer = CourseAssessmentSerializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        return Response(_serialize_admin_assessment(updated))

    def delete(self, request: Request, assessment_id: str) -> Response:
        item = get_object_or_404(CourseAssessment, id=assessment_id)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def _serialize_admin_assignment(item: CourseAssignment) -> dict:
    return {
        "id": str(item.id),
        "course_id": str(item.course_id),
        "course_title": item.course.title,
        "title": item.title,
        "description": item.description,
        "instructions": item.instructions,
        "max_marks": item.max_marks,
        "due_days": item.due_days,
        "created_at": item.created_at.isoformat(),
        "updated_at": item.updated_at.isoformat(),
    }


class AdminAssignmentListCreateView(APIView):
    """Super Admin assignments listing, filtering, pagination, and creation."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        qs = CourseAssignment.objects.select_related("course").order_by("-created_at")
        search = request.query_params.get("search", "").strip()
        course_id = request.query_params.get("course", "").strip()
        if search:
            qs = qs.filter(
                Q(title__icontains=search)
                | Q(description__icontains=search)
                | Q(course__title__icontains=search)
            )
        if course_id and course_id != "all":
            qs = qs.filter(course_id=course_id)

        total = qs.count()
        try:
            page = max(1, int(request.query_params.get("page", 1)))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = min(100, max(1, int(request.query_params.get("page_size", 8))))
        except (TypeError, ValueError):
            page_size = 8

        start = (page - 1) * page_size
        end = start + page_size
        results = [_serialize_admin_assignment(item) for item in qs[start:end]]
        return Response(
            {
                "count": total,
                "next": f"?page={page + 1}&page_size={page_size}" if end < total else None,
                "previous": f"?page={page - 1}&page_size={page_size}" if page > 1 else None,
                "summary": {"total": total},
                "results": results,
            }
        )

    def post(self, request: Request) -> Response:
        course = get_object_or_404(Course, id=str(request.data.get("course_id") or request.data.get("course") or ""))
        serializer = CourseAssignmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assignment = serializer.save(course=course)
        return Response(_serialize_admin_assignment(assignment), status=status.HTTP_201_CREATED)


class AdminAssignmentDetailView(APIView):
    """Retrieve, update, or delete an Assignment as Super Admin."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request, assignment_id: str) -> Response:
        item = get_object_or_404(CourseAssignment.objects.select_related("course"), id=assignment_id)
        return Response(_serialize_admin_assignment(item))

    def patch(self, request: Request, assignment_id: str) -> Response:
        item = get_object_or_404(CourseAssignment.objects.select_related("course"), id=assignment_id)
        serializer = CourseAssignmentSerializer(item, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        return Response(_serialize_admin_assignment(updated))

    def delete(self, request: Request, assignment_id: str) -> Response:
        item = get_object_or_404(CourseAssignment, id=assignment_id)
        item.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


def _serialize_certificate(item: CourseEnrollment) -> dict:
    cert_status = (
        "revoked"
        if item.status == CourseEnrollment.Status.CANCELLED
        else "issued"
    )
    return {
        "id": str(item.id),
        "certificate_code": f"CERT-{str(item.id)[:8].upper()}",
        "learner_name": item.learner_name,
        "learner_email": item.learner_email,
        "course_id": str(item.course_id),
        "course_title": item.course.title,
        "status": cert_status,
        "issued_at": item.updated_at.isoformat(),
        "verified": cert_status == "issued",
    }


class AdminCertificateListView(APIView):
    """Super Admin certificates listing & verification backed by completed/cancelled CourseEnrollment."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        qs = (
            CourseEnrollment.objects.filter(
                status__in=[
                    CourseEnrollment.Status.COMPLETED,
                    CourseEnrollment.Status.CANCELLED,
                ]
            )
            .select_related("course")
            .order_by("-updated_at")
        )
        search = request.query_params.get("search", "").strip()
        status_filter = request.query_params.get("status", "").strip().lower()
        course_id = request.query_params.get("course", "").strip()

        if search:
            normalized_hex = search.upper().removeprefix("CERT-").lower()
            qs = qs.filter(
                Q(learner_name__icontains=search)
                | Q(learner_email__icontains=search)
                | Q(course__title__icontains=search)
                | Q(id__icontains=normalized_hex)
            )
        if course_id and course_id != "all":
            qs = qs.filter(course_id=course_id)
        if status_filter == "issued":
            qs = qs.filter(status=CourseEnrollment.Status.COMPLETED)
        elif status_filter == "revoked":
            qs = qs.filter(status=CourseEnrollment.Status.CANCELLED)

        total = qs.count()
        issued_count = qs.filter(status=CourseEnrollment.Status.COMPLETED).count()
        revoked_count = qs.filter(status=CourseEnrollment.Status.CANCELLED).count()

        try:
            page = max(1, int(request.query_params.get("page", 1)))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = min(100, max(1, int(request.query_params.get("page_size", 8))))
        except (TypeError, ValueError):
            page_size = 8

        start = (page - 1) * page_size
        end = start + page_size
        results = [_serialize_certificate(item) for item in qs[start:end]]
        return Response(
            {
                "count": total,
                "next": f"?page={page + 1}&page_size={page_size}" if end < total else None,
                "previous": f"?page={page - 1}&page_size={page_size}" if page > 1 else None,
                "summary": {
                    "total": total,
                    "issued": issued_count,
                    "revoked": revoked_count,
                },
                "results": results,
            }
        )


class AdminCertificateDetailView(APIView):
    """Verify or inspect a persisted Certificate record."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request, certificate_id: str) -> Response:
        item = get_object_or_404(
            CourseEnrollment.objects.select_related("course"),
            id=certificate_id,
            status__in=[
                CourseEnrollment.Status.COMPLETED,
                CourseEnrollment.Status.CANCELLED,
            ],
        )
        return Response(_serialize_certificate(item))


class AdminCertificateRevokeView(APIView):
    """Revoke an issued certificate by setting enrollment status to cancelled."""

    permission_classes = [IsSuperAdmin]

    def post(self, request: Request, certificate_id: str) -> Response:
        item = get_object_or_404(
            CourseEnrollment.objects.select_related("course"), id=certificate_id
        )
        reason = str(request.data.get("reason", "")).strip()
        previous_status = item.status
        item.status = CourseEnrollment.Status.CANCELLED
        item.save(update_fields=["status", "updated_at"])
        cert_code = f"CERT-{str(item.id)[:8].upper()}"
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.certificate.revoked",
            resource_type="Certificate",
            resource_id=str(item.id),
            summary=(
                f"Super Admin {request.user.email} revoked certificate {cert_code} "
                f"for '{item.learner_email}' on '{item.course.title}'."
                + (f" Reason: {reason}" if reason else "")
            ),
            metadata={
                "certificate_code": cert_code,
                "previous_enrollment_status": previous_status,
                "reason": reason,
            },
        )
        return Response(_serialize_certificate(item))


class AdminQuestionBankListCreateView(AdminAssessmentListCreateView):
    """Question Banks backed by CourseAssessment.questions."""


class AdminQuestionBankDetailView(AdminAssessmentDetailView):
    """Retrieve, update, or delete a Question Bank backed by CourseAssessment."""


class AdminDashboardSummaryView(APIView):
    """Comprehensive live dual-market, financial, and operational dashboard summary.

    Separates Individual Marketplace from Organization Learning and keeps
    GTV, pending, failed, rejected, and refunded transactions strictly distinct.
    """

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        from apps.instructors.models import InstructorApplication, InstructorProfile
        from apps.organizations.models import (
            Organization,
            OrganizationMembership,
            TeamSubscription,
            TeamSubscriptionPayment,
        )
        from apps.payments.models import Payment
        from apps.subscriptions.models import Subscription, SubscriptionPayment

        range_key = request.query_params.get("range", "30d").strip().lower()
        days_map = {"today": 1, "7d": 7, "30d": 30, "90d": 90, "year": 365}
        now = timezone.now()
        since = now - timedelta(days=days_map[range_key]) if range_key in days_map else None
        market = request.query_params.get("market", "all").strip().lower()
        if market not in {"all", "individual", "organization"}:
            market = "all"
        org_filter_id = request.query_params.get("organization_id", "").strip() or None

        def _money(val: Decimal | None) -> str:
            return f"{(val or Decimal('0.00')).quantize(Decimal('0.01'))}"

        # Platform users
        all_users_qs = User.objects.all()
        learners_qs = all_users_qs.filter(
            is_super_admin=False, is_staff=False, is_superuser=False
        )
        new_regs_qs = all_users_qs.filter(created_at__gte=since) if since else all_users_qs
        total_instructors = InstructorProfile.objects.filter(
            status=InstructorProfile.Status.ACTIVE
        ).count()
        pending_instructor_apps = InstructorApplication.objects.filter(
            status=InstructorApplication.Status.PENDING
        ).count()

        # Organizations & memberships
        orgs_qs = Organization.objects.all()
        if org_filter_id:
            orgs_qs = orgs_qs.filter(id=org_filter_id)
        active_memberships = OrganizationMembership.objects.filter(
            status=OrganizationMembership.Status.ACTIVE
        )
        if org_filter_id:
            active_memberships = active_memberships.filter(organization_id=org_filter_id)
        org_user_ids = set(
            active_memberships.exclude(user_id__isnull=True).values_list("user_id", flat=True)
        )
        total_learners = learners_qs.count()
        organization_learners = len(org_user_ids)
        individual_learners = learners_qs.exclude(id__in=org_user_ids).count()

        # Courses & enrollments
        courses_qs = Course.objects.all()
        published_courses = courses_qs.filter(status=Course.Status.PUBLISHED).count()
        pending_course_reviews = courses_qs.filter(
            status__in=[Course.Status.SUBMITTED, Course.Status.UNDER_REVIEW]
        ).count()
        enrollments_qs = CourseEnrollment.objects.exclude(
            status=CourseEnrollment.Status.CANCELLED
        )
        if since:
            enrollments_in_range = enrollments_qs.filter(created_at__gte=since).count()
        else:
            enrollments_in_range = enrollments_qs.count()
        total_enrollments = enrollments_qs.count()
        completed_enrollments = enrollments_qs.filter(
            status=CourseEnrollment.Status.COMPLETED
        ).count()
        completion_rate = (
            round((completed_enrollments / total_enrollments) * 100)
            if total_enrollments > 0
            else 0
        )

        # Individual course payments
        course_pay_qs = Payment.objects.all()
        if since:
            course_pay_range = course_pay_qs.filter(created_at__gte=since)
        else:
            course_pay_range = course_pay_qs
        successful_course_pays = course_pay_range.filter(
            status__in=[Payment.Status.APPROVED, Payment.Status.PAID]
        )
        course_sales_sum = successful_course_pays.aggregate(t=Sum("amount"))["t"] or Decimal("0.00")
        pending_course_pays_qs = course_pay_qs.filter(status=Payment.Status.PENDING)
        failed_course_pays_count = course_pay_range.filter(status=Payment.Status.FAILED).count()
        rejected_course_pays_count = course_pay_range.filter(status=Payment.Status.REJECTED).count()
        refunded_course_pays_qs = course_pay_range.filter(status=Payment.Status.REFUNDED)
        refunded_course_sum = refunded_course_pays_qs.aggregate(t=Sum("amount"))["t"] or Decimal("0.00")

        # Individual subscriptions & payments
        ind_subs_qs = Subscription.objects.all()
        expiring_window = now + timedelta(days=14)
        ind_active_subs = ind_subs_qs.filter(
            status=Subscription.Status.ACTIVE,
            current_period_end__gte=now,
        )
        ind_expiring_subs = ind_active_subs.filter(
            current_period_end__lte=expiring_window
        ).count()
        ind_expired_subs = ind_subs_qs.filter(
            Q(status=Subscription.Status.EXPIRED)
            | Q(status=Subscription.Status.ACTIVE, current_period_end__lt=now)
        ).count()
        ind_sub_pay_qs = SubscriptionPayment.objects.all()
        ind_sub_pay_range = ind_sub_pay_qs.filter(created_at__gte=since) if since else ind_sub_pay_qs
        ind_sub_approved = ind_sub_pay_range.filter(status=SubscriptionPayment.Status.APPROVED)
        ind_sub_sales_sum = ind_sub_approved.aggregate(t=Sum("amount"))["t"] or Decimal("0.00")
        pending_ind_sub_pays = ind_sub_pay_qs.filter(status=SubscriptionPayment.Status.PENDING)
        rejected_ind_sub_count = ind_sub_pay_range.filter(status=SubscriptionPayment.Status.REJECTED).count()

        # Paid vs free individual learners (distinct, based on actual records)
        paid_course_learner_ids = set(
            Payment.objects.filter(
                status__in=[Payment.Status.APPROVED, Payment.Status.PAID]
            ).values_list("learner_id", flat=True)
        )
        paid_sub_learner_ids = set(ind_active_subs.values_list("learner_id", flat=True))
        paid_learner_ids = (paid_course_learner_ids | paid_sub_learner_ids) - org_user_ids
        paid_learners_count = len(paid_learner_ids)
        free_learners_count = max(0, individual_learners - paid_learners_count)

        # Organization team subscriptions, seats & payments
        team_subs_qs = TeamSubscription.objects.all()
        team_pay_qs = TeamSubscriptionPayment.objects.all()
        if org_filter_id:
            team_subs_qs = team_subs_qs.filter(organization_id=org_filter_id)
            team_pay_qs = team_pay_qs.filter(team_subscription__organization_id=org_filter_id)
        team_active_subs = team_subs_qs.filter(status=TeamSubscription.Status.ACTIVE)
        team_expiring_subs = team_active_subs.filter(
            current_period_end__isnull=False,
            current_period_end__gte=now,
            current_period_end__lte=expiring_window,
        ).count()
        purchased_seats = team_active_subs.aggregate(t=Sum("seat_count"))["t"] or 0
        used_seats = active_memberships.count()
        available_seats = max(0, purchased_seats - used_seats)
        team_pay_range = team_pay_qs.filter(created_at__gte=since) if since else team_pay_qs
        team_approved = team_pay_range.filter(status=TeamSubscriptionPayment.Status.APPROVED)
        team_sales_sum = team_approved.aggregate(t=Sum("amount"))["t"] or Decimal("0.00")
        pending_team_pays = team_pay_qs.filter(status=TeamSubscriptionPayment.Status.PENDING)
        rejected_team_count = team_pay_range.filter(status=TeamSubscriptionPayment.Status.REJECTED).count()

        # Market-filtered financial totals (never mix pending/failed/refunded into GTV)
        include_ind = market in {"all", "individual"}
        include_org = market in {"all", "organization"}
        eff_course_sum = course_sales_sum if include_ind else Decimal("0.00")
        eff_ind_sub_sum = ind_sub_sales_sum if include_ind else Decimal("0.00")
        eff_team_sum = team_sales_sum if include_org else Decimal("0.00")
        gross_tv = eff_course_sum + eff_ind_sub_sum + eff_team_sum

        successful_count = (
            (successful_course_pays.count() + ind_sub_approved.count() if include_ind else 0)
            + (team_approved.count() if include_org else 0)
        )
        pending_course_sum = pending_course_pays_qs.aggregate(t=Sum("amount"))["t"] or Decimal("0.00")
        pending_ind_sum = pending_ind_sub_pays.aggregate(t=Sum("amount"))["t"] or Decimal("0.00")
        pending_team_sum = pending_team_pays.aggregate(t=Sum("amount"))["t"] or Decimal("0.00")
        pending_count = (
            (pending_course_pays_qs.count() + pending_ind_sub_pays.count() if include_ind else 0)
            + (pending_team_pays.count() if include_org else 0)
        )
        pending_value = (
            (pending_course_sum + pending_ind_sum if include_ind else Decimal("0.00"))
            + (pending_team_sum if include_org else Decimal("0.00"))
        )

        # Recent audit trail (read-only from AuditLog)
        recent_audit = [
            {
                "id": str(ev.id),
                "action": ev.action,
                "portal": ev.portal,
                "actor_email": ev.actor_email,
                "resource_type": ev.resource_type,
                "resource_id": ev.resource_id,
                "summary": ev.summary,
                "created_at": ev.created_at.isoformat(),
            }
            for ev in AuditLog.objects.order_by("-created_at")[:8]
        ]

        pending_orgs_count = orgs_qs.filter(status=Organization.Status.PENDING).count()
        pending_team_pricing_count = team_subs_qs.filter(
            status=TeamSubscription.Status.PENDING_PRICING
        ).count()

        return Response(
            {
                "filters": {
                    "range": range_key,
                    "market": market,
                    "organization_id": org_filter_id,
                    "since": since.isoformat() if since else None,
                    "generated_at": now.isoformat(),
                },
                "platform": {
                    "total_users": all_users_qs.count(),
                    "active_users": all_users_qs.filter(is_active=True).count(),
                    "new_registrations": new_regs_qs.count(),
                    "total_learners": total_learners,
                    "total_instructors": total_instructors,
                    "pending_instructor_applications": pending_instructor_apps,
                    "total_organizations": orgs_qs.count(),
                    "active_organizations": orgs_qs.filter(status=Organization.Status.ACTIVE).count(),
                    "pending_organizations": pending_orgs_count,
                    "total_courses": courses_qs.count(),
                    "published_courses": published_courses,
                    "pending_course_reviews": pending_course_reviews,
                    "total_enrollments": total_enrollments,
                    "enrollments_in_range": enrollments_in_range,
                    "completed_enrollments": completed_enrollments,
                    "completion_rate": completion_rate,
                },
                "individual_marketplace": {
                    "individual_learners": individual_learners,
                    "free_learners": free_learners_count,
                    "paid_learners": paid_learners_count,
                    "course_purchases_count": successful_course_pays.count(),
                    "active_subscriptions": ind_active_subs.count(),
                    "expiring_subscriptions": ind_expiring_subs,
                    "expired_subscriptions": ind_expired_subs,
                    "enrollments_in_range": enrollments_in_range,
                    "gross_course_sales": _money(course_sales_sum),
                    "gross_subscription_sales": _money(ind_sub_sales_sum),
                },
                "organization_learning": {
                    "total_organizations": orgs_qs.count(),
                    "active_organizations": orgs_qs.filter(status=Organization.Status.ACTIVE).count(),
                    "pending_organizations": pending_orgs_count,
                    "suspended_organizations": orgs_qs.filter(status=Organization.Status.SUSPENDED).count(),
                    "organization_learners": organization_learners,
                    "active_subscriptions": team_active_subs.count(),
                    "pending_pricing_subscriptions": pending_team_pricing_count,
                    "pending_payment_subscriptions": team_subs_qs.filter(
                        status=TeamSubscription.Status.PENDING_PAYMENT
                    ).count(),
                    "expiring_subscriptions": team_expiring_subs,
                    "purchased_seats": purchased_seats,
                    "used_seats": used_seats,
                    "available_seats": available_seats,
                    "gross_team_sales": _money(team_sales_sum),
                },
                "financial": {
                    "currency": "INR",
                    "successful_payments_count": successful_count,
                    "gross_transaction_value": _money(gross_tv),
                    "pending_payments_count": pending_count,
                    "pending_payments_value": _money(pending_value),
                    "failed_payments_count": failed_course_pays_count if include_ind else 0,
                    "rejected_payments_count": (
                        (rejected_course_pays_count + rejected_ind_sub_count if include_ind else 0)
                        + (rejected_team_count if include_org else 0)
                    ),
                    "refunded_payments_count": refunded_course_pays_qs.count() if include_ind else 0,
                    "refunded_payments_value": _money(refunded_course_sum if include_ind else Decimal("0.00")),
                    "by_channel": {
                        "individual_course": _money(eff_course_sum),
                        "individual_subscription": _money(eff_ind_sub_sum),
                        "organization_team": _money(eff_team_sum),
                    },
                },
                "operations": {
                    "pending_course_reviews": pending_course_reviews,
                    "pending_organization_approvals": pending_orgs_count,
                    "pending_instructor_applications": pending_instructor_apps,
                    "pending_course_payments": pending_course_pays_qs.count(),
                    "pending_subscription_payments": pending_ind_sub_pays.count(),
                    "pending_team_payments": pending_team_pays.count(),
                    "pending_team_pricing": pending_team_pricing_count,
                    "expiring_subscriptions": ind_expiring_subs + team_expiring_subs,
                    "recent_audit_events": recent_audit,
                },
            }
        )


PLATFORM_ROLE_DEFINITIONS = [
    {
        "key": "super_admin",
        "name": "Super Admin",
        "description": "Full platform governance across marketplace, organizations, commercial operations, RBAC, and settings.",
        "is_system": True,
        "enforced_by": "IsSuperAdmin (is_active, is_staff, is_superuser, is_super_admin)",
        "permissions": [
            "dashboard.view",
            "organizations.manage",
            "users.manage",
            "roles.manage",
            "courses.approve",
            "enrollments.manage",
            "subscriptions.manage",
            "payments.review",
            "analytics.export",
            "audit.view",
            "settings.manage",
        ],
    },
    {
        "key": "operations_admin",
        "name": "Operations Admin",
        "description": "Scoped platform operations (courses, users, organizations) without destructive RBAC privileges.",
        "is_system": True,
        "enforced_by": "Requires explicit backend permission wiring for non-superuser delegation",
        "permissions": ["dashboard.view", "organizations.manage", "users.view", "courses.approve", "enrollments.manage"],
    },
    {
        "key": "finance_admin",
        "name": "Finance Admin",
        "description": "Manages manual payment verification, subscriptions, team pricing, and financial exports.",
        "is_system": True,
        "enforced_by": "Requires explicit backend permission wiring for non-superuser delegation",
        "permissions": ["dashboard.view", "subscriptions.manage", "payments.review", "analytics.export"],
    },
    {
        "key": "course_reviewer",
        "name": "Course Reviewer",
        "description": "Reviews instructor course submissions against marketplace quality standards.",
        "is_system": True,
        "enforced_by": "Requires explicit backend permission wiring for non-superuser delegation",
        "permissions": ["dashboard.view", "courses.approve"],
    },
    {
        "key": "support_agent",
        "name": "Support Agent",
        "description": "Handles learner and organization support requests and view-only enrollment lookup.",
        "is_system": True,
        "enforced_by": "Requires explicit backend permission wiring for non-superuser delegation",
        "permissions": ["users.view", "enrollments.view", "support.manage"],
    },
    {
        "key": "read_only_auditor",
        "name": "Read-Only Auditor",
        "description": "Inspects audit logs, governance history, and platform reports without write access.",
        "is_system": True,
        "enforced_by": "Requires explicit backend permission wiring for non-superuser delegation",
        "permissions": ["dashboard.view", "audit.view", "analytics.export"],
    },
]


def _serialize_admin_user(user, org_ids_map: dict, instructor_ids: set) -> dict:
    org_entries = org_ids_map.get(user.id, [])
    if user.is_super_admin and user.is_staff and user.is_superuser:
        role_label = "super_admin"
    elif user.id in instructor_ids:
        role_label = "instructor"
    elif org_entries:
        role_label = "organization_learner"
    else:
        role_label = "individual_learner"
    return {
        "id": str(user.id),
        "email": user.email,
        "full_name": user.full_name,
        "is_active": user.is_active,
        "is_staff": user.is_staff,
        "is_super_admin": user.is_super_admin,
        "role": role_label,
        "market_segment": (
            "super_admin"
            if role_label == "super_admin"
            else ("organization" if org_entries else "individual")
        ),
        "organizations": org_entries,
        "enrollments_count": user.lms_enrollments.count() if hasattr(user, "lms_enrollments") else 0,
        "last_login": user.last_login.isoformat() if user.last_login else None,
        "created_at": user.created_at.isoformat(),
    }


class AdminUserListView(APIView):
    """Super Admin centralized user directory with market/role/status filtering."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        from apps.instructors.models import InstructorProfile
        from apps.organizations.models import OrganizationMembership

        qs = User.objects.all().order_by("-created_at")
        search = request.query_params.get("search", "").strip()
        status_filter = request.query_params.get("status", "").strip().lower()
        role_filter = request.query_params.get("role", "").strip().lower()
        market_filter = request.query_params.get("market", "").strip().lower()

        if search:
            qs = qs.filter(
                Q(email__icontains=search)
                | Q(full_name__icontains=search)
            )
        if status_filter == "active":
            qs = qs.filter(is_active=True)
        elif status_filter == "inactive":
            qs = qs.filter(is_active=False)

        active_memberships = OrganizationMembership.objects.filter(
            status=OrganizationMembership.Status.ACTIVE,
            user_id__isnull=False,
        ).select_related("organization")
        org_ids_map: dict = {}
        for m in active_memberships:
            org_ids_map.setdefault(m.user_id, []).append(
                {
                    "id": str(m.organization_id),
                    "name": m.organization.name,
                    "role": m.role,
                }
            )
        instructor_ids = set(
            InstructorProfile.objects.filter(
                status=InstructorProfile.Status.ACTIVE
            ).values_list("user_id", flat=True)
        )

        if role_filter == "super_admin":
            qs = qs.filter(is_super_admin=True, is_staff=True, is_superuser=True)
        elif role_filter == "instructor":
            qs = qs.filter(id__in=instructor_ids)
        elif role_filter == "organization_learner":
            qs = qs.filter(id__in=org_ids_map.keys())
        elif role_filter == "individual_learner":
            qs = qs.filter(is_super_admin=False, is_staff=False, is_superuser=False).exclude(
                id__in=org_ids_map.keys()
            )

        if market_filter == "organization":
            qs = qs.filter(id__in=org_ids_map.keys())
        elif market_filter == "individual":
            qs = qs.filter(is_super_admin=False, is_staff=False, is_superuser=False).exclude(
                id__in=org_ids_map.keys()
            )

        try:
            page = max(1, int(request.query_params.get("page", 1)))
        except (TypeError, ValueError):
            page = 1
        try:
            page_size = min(100, max(1, int(request.query_params.get("page_size", 25))))
        except (TypeError, ValueError):
            page_size = 25

        total = qs.count()
        items = list(qs[(page - 1) * page_size : page * page_size])
        return Response(
            {
                "count": total,
                "page": page,
                "page_size": page_size,
                "results": [_serialize_admin_user(u, org_ids_map, instructor_ids) for u in items],
            }
        )


class AdminUserDetailView(APIView):
    """Super Admin user profile including enrollments, memberships, purchases, and subscriptions."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request, user_id: str) -> Response:
        from apps.instructors.models import InstructorProfile
        from apps.organizations.models import OrganizationMembership
        from apps.payments.models import Payment
        from apps.subscriptions.models import Subscription

        user = get_object_or_404(User, id=user_id)
        memberships = list(
            OrganizationMembership.objects.filter(user=user).select_related("organization")
        )
        org_ids_map = {
            user.id: [
                {"id": str(m.organization_id), "name": m.organization.name, "role": m.role}
                for m in memberships
                if m.status == OrganizationMembership.Status.ACTIVE
            ]
        }
        instructor_ids = set(
            InstructorProfile.objects.filter(
                user=user, status=InstructorProfile.Status.ACTIVE
            ).values_list("user_id", flat=True)
        )
        data = _serialize_admin_user(user, org_ids_map, instructor_ids)
        data["memberships"] = [
            {
                "id": str(m.id),
                "organization_id": str(m.organization_id),
                "organization_name": m.organization.name,
                "role": m.role,
                "status": m.status,
                "joined_at": m.joined_at.isoformat() if m.joined_at else None,
            }
            for m in memberships
        ]
        enrollments = CourseEnrollment.objects.filter(
            Q(learner=user) | Q(learner_email__iexact=user.email)
        ).select_related("course").order_by("-created_at")[:50]
        data["enrollments"] = [
            {
                "id": str(e.id),
                "course_id": str(e.course_id),
                "course_title": e.course.title,
                "status": e.status,
                "progress_pct": e.progress_pct,
                "amount_paid": str(e.amount_paid),
                "created_at": e.created_at.isoformat(),
            }
            for e in enrollments
        ]
        payments = Payment.objects.filter(learner=user).select_related("course", "lms_course").order_by("-created_at")[:50]
        data["payments"] = [
            {
                "id": str(p.id),
                "course_title": p.lms_course.title if p.lms_course_id else (p.course.title if p.course_id else "Course"),
                "amount": str(p.amount),
                "currency": p.currency,
                "status": p.status,
                "payment_method": p.payment_method,
                "utr_number": p.utr_number,
                "created_at": p.created_at.isoformat(),
            }
            for p in payments
        ]
        subs = Subscription.objects.filter(learner=user).select_related("plan").order_by("-created_at")[:20]
        data["subscriptions"] = [
            {
                "id": str(s.id),
                "plan_name": s.plan.name,
                "status": s.status,
                "started_at": s.started_at.isoformat(),
                "current_period_end": s.current_period_end.isoformat(),
            }
            for s in subs
        ]
        return Response(data)


class AdminUserStatusView(APIView):
    """Suspend or reactivate a user with mandatory reason and Super Admin lockout protection."""

    permission_classes = [IsSuperAdmin]

    def patch(self, request: Request, user_id: str) -> Response:
        target = get_object_or_404(User, id=user_id)
        if "is_active" not in request.data:
            return Response({"is_active": "Boolean value is required."}, status=status.HTTP_400_BAD_REQUEST)
        next_active = bool(request.data.get("is_active"))
        reason = str(request.data.get("reason", "")).strip()
        if len(reason) < 5:
            return Response(
                {"reason": "Please provide a written reason (at least 5 characters)."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not next_active:
            if target.id == request.user.id:
                return Response(
                    {"detail": "You cannot suspend your own Super Admin account."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            if target.has_portal_access:
                remaining = User.objects.filter(
                    is_active=True,
                    is_staff=True,
                    is_superuser=True,
                    is_super_admin=True,
                ).exclude(id=target.id).count()
                if remaining < 1:
                    return Response(
                        {"detail": "Cannot suspend the last active Super Admin account."},
                        status=status.HTTP_400_BAD_REQUEST,
                    )

        prev_active = target.is_active
        target.is_active = next_active
        target.save(update_fields=["is_active", "updated_at"])

        action = "admin.user.activated" if next_active else "admin.user.suspended"
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action=action,
            resource_type="User",
            resource_id=str(target.id),
            summary=(
                f"Super Admin {request.user.email} "
                f"{'activated' if next_active else 'suspended'} user '{target.email}'. Reason: {reason}"
            ),
            metadata={
                "target_email": target.email,
                "previous_is_active": prev_active,
                "is_active": next_active,
                "reason": reason,
            },
        )
        return Response(
            {
                "id": str(target.id),
                "email": target.email,
                "is_active": target.is_active,
                "status": "active" if target.is_active else "suspended",
            },
            status=status.HTTP_200_OK,
        )


class AdminPlatformRolesView(APIView):
    """Canonical server-backed platform RBAC role matrix with live assigned counts."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        super_admin_count = User.objects.filter(
            is_active=True,
            is_staff=True,
            is_superuser=True,
            is_super_admin=True,
        ).count()
        roles = []
        for role in PLATFORM_ROLE_DEFINITIONS:
            roles.append(
                {
                    **role,
                    "assigned_users_count": super_admin_count if role["key"] == "super_admin" else 0,
                }
            )
        return Response(
            {
                "enforcement_mode": "backend_is_super_admin",
                "note": (
                    "Full Super Admin access is actively enforced by Django IsSuperAdmin. "
                    "Scoped sub-admin roles are defined here as canonical templates pending "
                    "multi-admin account delegation."
                ),
                "results": roles,
            }
        )


# ---------------------------------------------------------------------------
# Phase 5: Commercial Management (Unified Ledger & Dual-Market Subscriptions)
# ---------------------------------------------------------------------------


class AdminCommercialPaymentsView(APIView):
    """Unified read-only ledger combining course, individual sub, and team sub payments."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        from apps.organizations.models import TeamSubscriptionPayment
        from apps.payments.models import Payment
        from apps.subscriptions.models import SubscriptionPayment

        channel = request.query_params.get("channel", "all").strip().lower()
        status_filter = request.query_params.get("status", "all").strip().lower()
        search = request.query_params.get("search", "").strip().lower()

        rows: list[dict] = []

        if channel in {"all", "individual_course"}:
            for p in Payment.objects.select_related("learner", "course", "lms_course").order_by("-created_at")[:200]:
                rows.append({
                    "id": str(p.id),
                    "channel": "individual_course",
                    "customer_name": p.learner.full_name or p.learner.email,
                    "customer_email": p.learner.email,
                    "item_label": p.lms_course.title if p.lms_course_id else (p.course.title if p.course_id else "Course"),
                    "amount": f"{p.amount:.2f}",
                    "amount_decimal": p.amount,
                    "currency": p.currency,
                    "payment_method": p.payment_method or "legacy",
                    "reference": p.utr_number or p.razorpay_payment_id or str(p.id)[:8].upper(),
                    "status": p.status,
                    "created_at": p.created_at.isoformat(),
                    "review_url": f"/api/v1/payments/admin/{p.id}/",
                })

        if channel in {"all", "individual_subscription"}:
            for sp in SubscriptionPayment.objects.select_related("learner", "plan").order_by("-created_at")[:200]:
                rows.append({
                    "id": str(sp.id),
                    "channel": "individual_subscription",
                    "customer_name": sp.learner.full_name or sp.learner.email,
                    "customer_email": sp.learner.email,
                    "item_label": f"Plan: {sp.plan.name}",
                    "amount": f"{sp.amount:.2f}",
                    "amount_decimal": sp.amount,
                    "currency": sp.currency,
                    "payment_method": sp.payment_method,
                    "reference": sp.utr_number,
                    "status": sp.status,
                    "created_at": sp.created_at.isoformat(),
                    "review_url": f"/api/v1/subscriptions/admin/payments/{sp.id}/",
                })

        if channel in {"all", "organization_team"}:
            for tp in TeamSubscriptionPayment.objects.select_related(
                "submitted_by", "team_subscription__organization"
            ).order_by("-created_at")[:200]:
                rows.append({
                    "id": str(tp.id),
                    "channel": "organization_team",
                    "customer_name": tp.team_subscription.organization.name,
                    "customer_email": tp.submitted_by.email,
                    "item_label": f"Team Plan ({tp.team_subscription.seat_count} seats)",
                    "amount": f"{tp.amount:.2f}",
                    "amount_decimal": tp.amount,
                    "currency": tp.currency,
                    "payment_method": tp.payment_method,
                    "reference": tp.utr_number,
                    "status": tp.status,
                    "created_at": tp.created_at.isoformat(),
                    "review_url": None,
                })

        if status_filter and status_filter != "all":
            rows = [r for r in rows if r["status"] == status_filter]
        if search:
            rows = [
                r for r in rows
                if search in r["customer_name"].lower()
                or search in r["customer_email"].lower()
                or search in r["item_label"].lower()
                or search in r["reference"].lower()
            ]

        rows.sort(key=lambda r: r["created_at"], reverse=True)

        gtv = Decimal("0.00")
        pending_val = Decimal("0.00")
        refunded_val = Decimal("0.00")
        counts = {"approved_or_paid": 0, "pending": 0, "rejected": 0, "failed": 0, "refunded": 0}
        for r in rows:
            amt = r["amount_decimal"]
            if r["status"] in {"approved", "paid"}:
                gtv += amt
                counts["approved_or_paid"] += 1
            elif r["status"] == "pending":
                pending_val += amt
                counts["pending"] += 1
            elif r["status"] == "rejected":
                counts["rejected"] += 1
            elif r["status"] == "failed":
                counts["failed"] += 1
            elif r["status"] == "refunded":
                refunded_val += amt
                counts["refunded"] += 1

        clean_rows = [{k: v for k, v in r.items() if k != "amount_decimal"} for r in rows]
        return Response(
            {
                "count": len(clean_rows),
                "summary": {
                    "currency": "INR",
                    "gross_transaction_value": f"{gtv.quantize(Decimal('0.01'))}",
                    "pending_value": f"{pending_val.quantize(Decimal('0.01'))}",
                    "refunded_value": f"{refunded_val.quantize(Decimal('0.01'))}",
                    "counts": counts,
                },
                "results": clean_rows,
            }
        )


class AdminCommercialSubscriptionsView(APIView):
    """Separate live view of Individual Learner Subscriptions and Organization Team Subscriptions."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        from apps.organizations.models import TeamSubscription
        from apps.subscriptions.models import Subscription, SubscriptionPlan

        plans = [
            {
                "id": str(p.id),
                "name": p.name,
                "billing_interval": p.billing_interval,
                "price": f"{p.price:.2f}",
                "currency": p.currency,
                "is_active": p.is_active,
            }
            for p in SubscriptionPlan.objects.order_by("display_order", "price")
        ]
        individual = [
            {
                "id": str(s.id),
                "learner_email": s.learner.email,
                "learner_name": s.learner.full_name or s.learner.email,
                "plan_name": s.plan.name,
                "billing_interval": s.plan.billing_interval,
                "status": s.status,
                "started_at": s.started_at.isoformat(),
                "current_period_end": s.current_period_end.isoformat(),
                "cancel_at_period_end": s.cancel_at_period_end,
            }
            for s in Subscription.objects.select_related("learner", "plan").order_by("-created_at")[:100]
        ]
        organizations = [
            {
                "id": str(ts.id),
                "organization_id": str(ts.organization_id),
                "organization_name": ts.organization.name,
                "seat_count": ts.seat_count,
                "billing_interval": ts.billing_interval,
                "price_per_seat": f"{ts.price_per_seat:.2f}" if ts.price_per_seat is not None else None,
                "agreed_amount": f"{ts.agreed_amount:.2f}" if ts.agreed_amount is not None else None,
                "currency": ts.currency,
                "status": ts.status,
                "current_period_end": ts.current_period_end.isoformat() if ts.current_period_end else None,
                "created_at": ts.created_at.isoformat(),
            }
            for ts in TeamSubscription.objects.select_related("organization").order_by("-created_at")[:100]
        ]
        return Response(
            {
                "plans": plans,
                "individual_subscriptions": individual,
                "organization_subscriptions": organizations,
            }
        )


# ---------------------------------------------------------------------------
# Phase 6: Operations & Governance (Support, Announcements, Security Sessions)
# ---------------------------------------------------------------------------


def _serialize_ticket(t) -> dict:
    org_name = (
        t.organization.name
        if t.organization_id and t.organization is not None
        else t.organization_name
    ) or "Individual Marketplace"
    return {
        "id": str(t.id),
        "ticket_code": t.ticket_code,
        "subject": t.subject,
        "description": t.description,
        "category": t.category,
        "priority": t.priority,
        "status": t.status,
        "requester_name": t.requester_name,
        "requester_email": t.requester_email,
        "requester_role": t.requester_role,
        "organization_id": str(t.organization_id) if t.organization_id else None,
        "organization_name": org_name,
        "resolution_notes": t.resolution_notes,
        "notes": [
            {
                "id": str(n.id),
                "author_email": n.author_email,
                "note_type": n.note_type,
                "body": n.body,
                "created_at": n.created_at.isoformat(),
            }
            for n in t.notes.all()
        ],
        "created_at": t.created_at.isoformat(),
        "updated_at": t.updated_at.isoformat(),
    }


class AdminSupportTicketListCreateView(APIView):
    """List, search, filter, and create persisted SupportTickets."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        import uuid
        from .models import SupportTicket

        qs = (
            SupportTicket.objects
            .select_related("organization")
            .prefetch_related("notes")
            .order_by("-created_at")
        )
        status_filter = request.query_params.get("status", "").strip().lower()
        search = request.query_params.get("search", "").strip()
        org_id_param = request.query_params.get("organization_id", "").strip()
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        if org_id_param:
            try:
                org_uuid = uuid.UUID(org_id_param)
            except ValueError:
                return Response(
                    {"organization_id": "Invalid organization ID."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            qs = qs.filter(organization_id=org_uuid)
        if search:
            qs = qs.filter(
                Q(subject__icontains=search)
                | Q(ticket_code__icontains=search)
                | Q(requester_email__icontains=search)
                | Q(organization_name__icontains=search)
                | Q(organization__name__icontains=search)
            )
        return Response({"count": qs.count(), "results": [_serialize_ticket(t) for t in qs[:100]]})

    def post(self, request: Request) -> Response:
        import uuid
        from apps.organizations.models import Organization
        from .models import SupportTicket

        subject = str(request.data.get("subject", "")).strip()
        description = str(request.data.get("description", "")).strip()
        requester_name = str(request.data.get("requester_name", "")).strip()
        requester_email = str(request.data.get("requester_email", "")).strip()
        if not subject or not description or not requester_email:
            return Response(
                {"detail": "Subject, description, and requester_email are required."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        category = str(request.data.get("category", "general")).strip().lower()
        if category not in {c[0] for c in SupportTicket.Category.choices}:
            category = SupportTicket.Category.GENERAL
        priority = str(request.data.get("priority", "medium")).strip().lower()
        if priority not in {c[0] for c in SupportTicket.Priority.choices}:
            priority = SupportTicket.Priority.MEDIUM

        raw_org_id = request.data.get("organization_id")
        organization = None
        if raw_org_id is not None and str(raw_org_id).strip() != "":
            try:
                org_uuid = uuid.UUID(str(raw_org_id).strip())
            except (ValueError, TypeError):
                return Response(
                    {"organization_id": "Invalid organization ID."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            organization = Organization.objects.filter(id=org_uuid).first()
            if organization is None:
                return Response(
                    {"organization_id": "Organization not found."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

        org_name = (
            organization.name
            if organization is not None
            else str(request.data.get("organization_name", "")).strip()
        )
        code = f"TKT-{uuid.uuid4().hex[:6].upper()}"
        ticket = SupportTicket.objects.create(
            ticket_code=code,
            subject=subject,
            description=description,
            category=category,
            priority=priority,
            requester_name=requester_name or requester_email,
            requester_email=requester_email,
            requester_role=str(request.data.get("requester_role", "individual_learner")).strip(),
            organization=organization,
            organization_name=org_name,
        )
        audit_metadata = {}
        if organization is not None:
            audit_metadata["organization_id"] = str(organization.id)
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.support_ticket.created",
            resource_type="SupportTicket",
            resource_id=str(ticket.id),
            summary=f"Created support ticket {code}: '{subject}'.",
            metadata=audit_metadata,
        )
        return Response(_serialize_ticket(ticket), status=status.HTTP_201_CREATED)


class AdminSupportTicketDetailView(APIView):
    """Update SupportTicket status, priority, or resolution notes."""

    permission_classes = [IsSuperAdmin]

    def patch(self, request: Request, ticket_id: str) -> Response:
        from .models import SupportTicket

        ticket = get_object_or_404(
            SupportTicket.objects.select_related("organization").prefetch_related("notes"),
            id=ticket_id,
        )
        prev_status = ticket.status
        next_status = str(request.data.get("status", "")).strip().lower()
        if next_status in {c[0] for c in SupportTicket.Status.choices}:
            ticket.status = next_status
        next_priority = str(request.data.get("priority", "")).strip().lower()
        if next_priority in {c[0] for c in SupportTicket.Priority.choices}:
            ticket.priority = next_priority
        if "resolution_notes" in request.data:
            ticket.resolution_notes = str(request.data.get("resolution_notes", "")).strip()
        ticket.save()
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.support_ticket.updated",
            resource_type="SupportTicket",
            resource_id=str(ticket.id),
            summary=f"Updated ticket {ticket.ticket_code} ({prev_status} -> {ticket.status}).",
        )
        return Response(_serialize_ticket(ticket))


class AdminSupportTicketNoteView(APIView):
    """Attach a private internal note or public response to a SupportTicket."""

    permission_classes = [IsSuperAdmin]

    def post(self, request: Request, ticket_id: str) -> Response:
        from .models import SupportTicket, SupportTicketNote

        ticket = get_object_or_404(SupportTicket, id=ticket_id)
        body = str(request.data.get("body", "")).strip()
        if not body:
            return Response({"body": "Note body is required."}, status=status.HTTP_400_BAD_REQUEST)
        note_type = str(request.data.get("note_type", "internal_note")).strip().lower()
        if note_type not in {c[0] for c in SupportTicketNote.NoteType.choices}:
            note_type = SupportTicketNote.NoteType.INTERNAL
        SupportTicketNote.objects.create(
            ticket=ticket,
            author=request.user,
            author_email=request.user.email,
            note_type=note_type,
            body=body,
        )
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.support_ticket.note_added",
            resource_type="SupportTicket",
            resource_id=str(ticket.id),
            summary=f"Added {note_type} on ticket {ticket.ticket_code}.",
        )
        ticket.refresh_from_db()
        return Response(_serialize_ticket(ticket), status=status.HTTP_201_CREATED)


def _serialize_announcement(a) -> dict:
    return {
        "id": str(a.id),
        "title": a.title,
        "body": a.body,
        "audience": a.audience,
        "category": a.category,
        "priority": a.priority,
        "is_active": a.is_active,
        "starts_at": a.starts_at.isoformat() if a.starts_at else None,
        "ends_at": a.ends_at.isoformat() if a.ends_at else None,
        "created_at": a.created_at.isoformat(),
    }


class AdminAnnouncementListCreateView(APIView):
    """CRUD for persisted platform-wide announcements."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        from .models import PlatformAnnouncement

        qs = PlatformAnnouncement.objects.order_by("-created_at")
        return Response({"count": qs.count(), "results": [_serialize_announcement(a) for a in qs[:100]]})

    def post(self, request: Request) -> Response:
        from .models import PlatformAnnouncement

        title = str(request.data.get("title", "")).strip()
        body = str(request.data.get("body", "")).strip()
        if not title or not body:
            return Response({"detail": "Title and body are required."}, status=status.HTTP_400_BAD_REQUEST)
        audience = str(request.data.get("audience", "all")).strip().lower()
        if audience not in {c[0] for c in PlatformAnnouncement.Audience.choices}:
            audience = PlatformAnnouncement.Audience.ALL
        priority = str(request.data.get("priority", "normal")).strip().lower()
        if priority not in {c[0] for c in PlatformAnnouncement.Priority.choices}:
            priority = PlatformAnnouncement.Priority.NORMAL
        ann = PlatformAnnouncement.objects.create(
            title=title,
            body=body,
            audience=audience,
            category=str(request.data.get("category", "platform")).strip() or "platform",
            priority=priority,
            is_active=bool(request.data.get("is_active", True)),
            created_by=request.user,
        )
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.announcement.created",
            resource_type="PlatformAnnouncement",
            resource_id=str(ann.id),
            summary=f"Created announcement '{ann.title}' for audience '{ann.audience}'.",
        )
        return Response(_serialize_announcement(ann), status=status.HTTP_201_CREATED)


class AdminAnnouncementDetailView(APIView):
    """Update or delete a persisted PlatformAnnouncement."""

    permission_classes = [IsSuperAdmin]

    def patch(self, request: Request, announcement_id: str) -> Response:
        from .models import PlatformAnnouncement

        ann = get_object_or_404(PlatformAnnouncement, id=announcement_id)
        for field in ("title", "body", "category"):
            if field in request.data:
                setattr(ann, field, str(request.data[field]).strip())
        if "is_active" in request.data:
            ann.is_active = bool(request.data["is_active"])
        if "audience" in request.data:
            val = str(request.data["audience"]).strip().lower()
            if val in {c[0] for c in PlatformAnnouncement.Audience.choices}:
                ann.audience = val
        if "priority" in request.data:
            val = str(request.data["priority"]).strip().lower()
            if val in {c[0] for c in PlatformAnnouncement.Priority.choices}:
                ann.priority = val
        ann.save()
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.announcement.updated",
            resource_type="PlatformAnnouncement",
            resource_id=str(ann.id),
            summary=f"Updated announcement '{ann.title}' (active={ann.is_active}).",
        )
        return Response(_serialize_announcement(ann))

    def delete(self, request: Request, announcement_id: str) -> Response:
        from .models import PlatformAnnouncement

        ann = get_object_or_404(PlatformAnnouncement, id=announcement_id)
        title = ann.title
        ann.delete()
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.announcement.deleted",
            resource_type="PlatformAnnouncement",
            resource_id=str(announcement_id),
            summary=f"Deleted announcement '{title}'.",
        )
        return Response(status=status.HTTP_204_NO_CONTENT)


class AdminSecuritySessionListView(APIView):
    """Real JWT refresh-token session monitor using SimpleJWT token_blacklist (never exposes raw tokens)."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

        blacklisted_ids = set(BlacklistedToken.objects.values_list("token_id", flat=True))
        tokens = OutstandingToken.objects.select_related("user").order_by("-created_at")[:100]
        results = [
            {
                "id": t.id,
                "jti_prefix": str(t.jti)[:10],
                "user_email": t.user.email if t.user_id else "Unknown",
                "is_revoked": t.id in blacklisted_ids,
                "created_at": t.created_at.isoformat() if t.created_at else None,
                "expires_at": t.expires_at.isoformat() if t.expires_at else None,
            }
            for t in tokens
        ]
        return Response({"count": len(results), "results": results})


class AdminSecuritySessionRevokeView(APIView):
    """Revoke a real JWT refresh token via BlacklistedToken and record AuditLog."""

    permission_classes = [IsSuperAdmin]

    def post(self, request: Request, token_id: int) -> Response:
        from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken

        token = get_object_or_404(OutstandingToken.objects.select_related("user"), id=token_id)
        _, created = BlacklistedToken.objects.get_or_create(token=token)
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.security.session_revoked",
            resource_type="OutstandingToken",
            resource_id=str(token.id),
            summary=f"Revoked refresh session {str(token.jti)[:10]} for '{token.user.email if token.user_id else 'unknown'}'.",
        )
        return Response({"id": token.id, "is_revoked": True, "newly_revoked": created})


# ---------------------------------------------------------------------------
# Phase 7: Analytics Funnel, Platform Settings & Read-Only Data Overview
# ---------------------------------------------------------------------------


class AdminAnalyticsFunnelView(APIView):
    """Real Udemy-style learner adoption funnel and category/course performance."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        from django.db.models import Count

        learners_qs = User.objects.filter(
            is_super_admin=False, is_staff=False, is_superuser=False
        )
        total_registered = learners_qs.count()
        enr_qs = CourseEnrollment.objects.exclude(status=CourseEnrollment.Status.CANCELLED)
        enrolled_emails = set(enr_qs.values_list("learner_email", flat=True))
        active_emails = set(enr_qs.filter(progress_pct__gt=0).values_list("learner_email", flat=True))
        completed_emails = set(
            enr_qs.filter(status=CourseEnrollment.Status.COMPLETED).values_list("learner_email", flat=True)
        )
        top_courses = [
            {
                "id": str(c.id),
                "title": c.title,
                "category": c.category,
                "market_availability": c.market_availability,
                "enrollments": c.enr_cnt,
            }
            for c in Course.objects.annotate(
                enr_cnt=Count("enrollments", filter=~Q(enrollments__status=CourseEnrollment.Status.CANCELLED))
            ).order_by("-enr_cnt")[:10]
        ]
        top_categories = [
            {"category": row["course__category"], "enrollments": row["cnt"]}
            for row in enr_qs.values("course__category").annotate(cnt=Count("id")).order_by("-cnt")[:10]
        ]
        return Response(
            {
                "funnel": [
                    {"stage": "Registered Learners", "count": total_registered},
                    {"stage": "Enrolled Learners", "count": len(enrolled_emails)},
                    {"stage": "Active Learners (>0% progress)", "count": len(active_emails)},
                    {"stage": "Completed Learners", "count": len(completed_emails)},
                ],
                "top_courses": top_courses,
                "top_categories": top_categories,
                "generated_at": timezone.now().isoformat(),
            }
        )


def _serialize_platform_setting(s) -> dict:
    return {
        "site_name": s.site_name,
        "support_email": s.support_email,
        "default_currency": s.default_currency,
        "require_course_approval": s.require_course_approval,
        "platform_fee_pct": f"{s.platform_fee_pct:.2f}",
        "maintenance_mode": s.maintenance_mode,
        "subscription_expiry_notice_days": s.subscription_expiry_notice_days,
        "updated_at": s.updated_at.isoformat(),
    }


class AdminPlatformSettingsView(APIView):
    """Singleton persisted PlatformSetting read/update with validation and audit logging."""

    permission_classes = [IsSuperAdmin]

    def _get(self):
        from .models import PlatformSetting

        obj, _ = PlatformSetting.objects.get_or_create(singleton_key=1)
        return obj

    def get(self, request: Request) -> Response:
        return Response(_serialize_platform_setting(self._get()))

    def patch(self, request: Request) -> Response:
        from decimal import InvalidOperation

        obj = self._get()
        before = _serialize_platform_setting(obj)
        if "site_name" in request.data:
            name = str(request.data["site_name"]).strip()
            if not name:
                return Response({"site_name": "Site name cannot be empty."}, status=status.HTTP_400_BAD_REQUEST)
            obj.site_name = name
        if "support_email" in request.data:
            obj.support_email = str(request.data["support_email"]).strip()
        if "default_currency" in request.data:
            curr = str(request.data["default_currency"]).strip().upper()
            if curr not in {"INR", "USD", "EUR", "GBP"}:
                return Response(
                    {"default_currency": "Must be INR, USD, EUR, or GBP."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            obj.default_currency = curr
        if "require_course_approval" in request.data:
            obj.require_course_approval = bool(request.data["require_course_approval"])
        if "maintenance_mode" in request.data:
            obj.maintenance_mode = bool(request.data["maintenance_mode"])
        if "platform_fee_pct" in request.data:
            try:
                fee = Decimal(str(request.data["platform_fee_pct"]))
                if fee < 0 or fee > 100:
                    raise ValueError
                obj.platform_fee_pct = fee
            except (InvalidOperation, ValueError):
                return Response(
                    {"platform_fee_pct": "Must be a number between 0 and 100."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        if "subscription_expiry_notice_days" in request.data:
            try:
                days = int(request.data["subscription_expiry_notice_days"])
                if days < 1 or days > 90:
                    raise ValueError
                obj.subscription_expiry_notice_days = days
            except (TypeError, ValueError):
                return Response(
                    {"subscription_expiry_notice_days": "Must be between 1 and 90 days."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
        obj.save()
        after = _serialize_platform_setting(obj)
        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.settings.updated",
            resource_type="PlatformSetting",
            resource_id="1",
            summary=f"Super Admin {request.user.email} updated platform settings.",
            metadata={"before": before, "after": after},
        )
        return Response(after)


class AdminDataOverviewView(APIView):
    """Honest read-only database record counts (infrastructure pg_dump backups remain external ops)."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        from apps.organizations.models import Organization, OrganizationMembership, TeamSubscription
        from apps.payments.models import Payment
        from apps.subscriptions.models import Subscription, SubscriptionPayment
        from .models import PlatformAnnouncement, SupportTicket

        return Response(
            {
                "backup_note": (
                    "Full database backups/restores should be executed via infrastructure tooling "
                    "(e.g. pg_dump / managed PostgreSQL snapshots). This view reports live record counts."
                ),
                "tables": [
                    {"name": "Users", "count": User.objects.count()},
                    {"name": "Organizations", "count": Organization.objects.count()},
                    {"name": "Organization Memberships", "count": OrganizationMembership.objects.count()},
                    {"name": "LMS Courses", "count": Course.objects.count()},
                    {"name": "LMS Enrollments", "count": CourseEnrollment.objects.count()},
                    {"name": "Categories", "count": Category.objects.count()},
                    {"name": "Course Payments", "count": Payment.objects.count()},
                    {"name": "Individual Subscriptions", "count": Subscription.objects.count()},
                    {"name": "Subscription Payments", "count": SubscriptionPayment.objects.count()},
                    {"name": "Team Subscriptions", "count": TeamSubscription.objects.count()},
                    {"name": "Support Tickets", "count": SupportTicket.objects.count()},
                    {"name": "Announcements", "count": PlatformAnnouncement.objects.count()},
                    {"name": "Audit Logs", "count": AuditLog.objects.count()},
                ],
                "checked_at": timezone.now().isoformat(),
            }
        )
