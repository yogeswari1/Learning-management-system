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

        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action="admin.course.updated",
            resource_type="Course",
            resource_id=str(updated.id),
            summary=f"Super Admin {request.user.email} updated course '{updated.title}'.",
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
