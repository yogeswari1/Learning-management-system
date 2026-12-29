"""Views for Instructor Portal, Super Admin Course Review, and Published Instructor Courses."""

from decimal import Decimal

from django.db.models import Avg, Count, Q, Sum
from django.db.models.functions import TruncMonth
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.permissions import IsApprovedInstructor, IsSuperAdmin
from apps.audit.models import AuditLog
from apps.audit.services import record_audit_event

from .models import (
    Course,
    CourseAnnouncement,
    CourseAssessment,
    CourseAssignment,
    CourseBundle,
    CourseEnrollment,
    CourseLecture,
    CourseQuestion,
    CourseReview,
    CourseSection,
    InstructorMessageThread,
    InstructorNotification,
    InstructorPerformanceAnalytics,
    LectureResource,
)
from .serializers import (
    CourseAnnouncementSerializer,
    CourseAssessmentSerializer,
    CourseAssignmentSerializer,
    CourseBundleSerializer,
    CourseEnrollmentSerializer,
    CourseLectureSerializer,
    CourseQuestionSerializer,
    CourseReviewSerializer,
    CourseSectionSerializer,
    CourseSerializer,
    PublicCourseCatalogSerializer,
    LectureResourceSerializer,
)


def _get_owned_course(user, course_id: str) -> Course:
    return get_object_or_404(Course, id=course_id, instructor=user)


class InstructorDashboardView(APIView):
    """Real KPIs, trends, recent enrollments, and reviews for the logged-in Instructor."""

    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        courses = Course.objects.filter(instructor=request.user).prefetch_related(
            "enrollments", "reviews"
        )
        total_courses = courses.count()
        published_courses = courses.filter(status=Course.Status.PUBLISHED).count()
        draft_courses = courses.filter(status=Course.Status.DRAFT).count()
        submitted_courses = courses.filter(
            status__in=[Course.Status.SUBMITTED, Course.Status.UNDER_REVIEW]
        ).count()
        approved_courses = courses.filter(status=Course.Status.APPROVED).count()
        rejected_courses = courses.filter(status=Course.Status.REJECTED).count()

        enrollments_qs = CourseEnrollment.objects.filter(course__instructor=request.user).exclude(
            status=CourseEnrollment.Status.CANCELLED
        )
        total_enrollments = enrollments_qs.count()
        total_students = enrollments_qs.values("learner_email").distinct().count()
        revenue_agg = enrollments_qs.aggregate(total=Sum("amount_paid"))["total"]
        total_revenue = float(revenue_agg or Decimal("0"))

        reviews_qs = CourseReview.objects.filter(course__instructor=request.user)
        avg_rating_val = reviews_qs.aggregate(avg=Avg("rating"))["avg"]
        average_rating = round(float(avg_rating_val), 2) if avg_rating_val is not None else None

        course_performance = [
            {
                "id": str(course.id),
                "title": course.title,
                "status": course.status,
                "category": course.category,
                "price": float(course.price),
                "enrollments": course.enrollments.exclude(
                    status=CourseEnrollment.Status.CANCELLED
                ).count(),
                "revenue": float(
                    course.enrollments.exclude(status=CourseEnrollment.Status.CANCELLED)
                    .aggregate(total=Sum("amount_paid"))["total"]
                    or Decimal("0")
                ),
                "average_rating": (
                    round(float(course.reviews.aggregate(avg=Avg("rating"))["avg"]), 2)
                    if course.reviews.exists()
                    else None
                ),
            }
            for course in courses
        ]

        return Response(
            {
                "kpis": {
                    "total_courses": total_courses,
                    "published_courses": published_courses,
                    "draft_courses": draft_courses,
                    "submitted_courses": submitted_courses,
                    "approved_courses": approved_courses,
                    "rejected_courses": rejected_courses,
                    "total_students": total_students,
                    "total_enrollments": total_enrollments,
                    "total_revenue": total_revenue,
                    "average_rating": average_rating,
                },
                "status_summary": {
                    "draft": draft_courses,
                    "submitted": courses.filter(status=Course.Status.SUBMITTED).count(),
                    "under_review": courses.filter(status=Course.Status.UNDER_REVIEW).count(),
                    "approved": approved_courses,
                    "published": published_courses,
                    "rejected": rejected_courses,
                },
                "course_performance": course_performance,
                "recent_enrollments": CourseEnrollmentSerializer(
                    enrollments_qs.select_related("course")[:10], many=True
                ).data,
                "recent_reviews": CourseReviewSerializer(
                    reviews_qs.select_related("course")[:10], many=True
                ).data,
            }
        )


class InstructorCourseListCreateView(APIView):
    """List instructor's own courses or create a new Draft course."""

    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        status_filter = request.query_params.get("status", "").strip().lower()
        search = request.query_params.get("search", "").strip()
        qs = Course.objects.filter(instructor=request.user).prefetch_related(
            "sections__lectures", "assessments", "assignments"
        )
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        if search:
            qs = qs.filter(title__icontains=search)
        return Response({"count": qs.count(), "results": CourseSerializer(qs, many=True).data})

    def post(self, request: Request) -> Response:
        requested_status = str(request.data.get("status", "draft")).strip().lower()
        if requested_status in {"published", "approved", "under_review"}:
            return Response(
                {
                    "detail": "Instructors cannot publish or self-approve courses directly. Save as Draft and submit for Super Admin review."
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = CourseSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        course = serializer.save(instructor=request.user, status=Course.Status.DRAFT)

        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.INSTRUCTOR,
            action="instructor.course.created",
            resource_type="Course",
            resource_id=str(course.id),
            summary=f"Instructor {request.user.email} created course draft '{course.title}'.",
        )
        return Response(CourseSerializer(course).data, status=status.HTTP_201_CREATED)


class InstructorCourseDetailView(APIView):
    """Retrieve, update, or delete an Instructor's own course."""

    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request, course_id: str) -> Response:
        course = _get_owned_course(request.user, course_id)
        return Response(CourseSerializer(course).data)


class InstructorMarketInsightsView(APIView):
    """Dynamic topic-filtered Market Insights backed by PostgreSQL courses and enrollments."""

    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        topic = (request.query_params.get("topic") or "").strip()
        if not topic:
            return Response(
                {
                    "topic": "",
                    "matching_courses_count": 0,
                    "total_enrollments": 0,
                    "total_revenue": 0.0,
                    "average_rating": None,
                    "top_earning_courses": [],
                    "monthly_revenue_trend": [],
                }
            )

        qs = (
            Course.objects.filter(status=Course.Status.PUBLISHED)
            .filter(
                Q(title__icontains=topic)
                | Q(category__icontains=topic)
                | Q(description__icontains=topic)
            )
            .select_related("instructor")
            .annotate(
                active_enrollments=Count(
                    "enrollments",
                    filter=~Q(enrollments__status=CourseEnrollment.Status.CANCELLED),
                    distinct=True,
                ),
                avg_rating=Avg("reviews__rating"),
            )
        )

        courses_list = list(qs)
        top_courses = []
        total_enrollments = 0
        total_revenue = 0.0
        ratings = []

        for course in courses_list:
            enrollments_count = int(getattr(course, "active_enrollments", 0) or 0)
            price = float(course.price or 0)
            revenue = round(price * enrollments_count, 2)
            total_enrollments += enrollments_count
            total_revenue += revenue
            if course.avg_rating is not None:
                ratings.append(float(course.avg_rating))
            top_courses.append(
                {
                    "id": str(course.id),
                    "title": course.title,
                    "instructor_name": course.instructor.full_name if course.instructor else "HRX Instructor",
                    "category": course.category,
                    "price": price,
                    "thumbnail_url": course.thumbnail_url or "",
                    "enrollments_count": enrollments_count,
                    "calculated_revenue": revenue,
                    "average_rating": round(float(course.avg_rating), 1) if course.avg_rating is not None else None,
                }
            )

        top_courses.sort(key=lambda c: (c["calculated_revenue"], c["enrollments_count"]), reverse=True)

        # Also include published Learner Marketplace courses (apps.courses.models.Course)
        try:
            from apps.courses.models import Course as CatalogCourse
            from apps.enrollments.models import Enrollment as CatalogEnrollment

            catalog_qs = CatalogCourse.objects.filter(
                Q(title__icontains=topic)
                | Q(description__icontains=topic)
                | Q(category__name__icontains=topic)
            ).select_related("category", "created_by")[:20]

            existing_titles = {c["title"].strip().lower() for c in top_courses}
            for cat_course in catalog_qs:
                if cat_course.title.strip().lower() in existing_titles:
                    continue
                if getattr(cat_course, "status", "published") not in {"published", "active"}:
                    continue
                enroll_cnt = CatalogEnrollment.objects.filter(course=cat_course).count()
                price = float(getattr(cat_course, "price", 0) or 0)
                rev = round(price * enroll_cnt, 2)
                total_enrollments += enroll_cnt
                total_revenue += rev
                top_courses.append(
                    {
                        "id": str(cat_course.id),
                        "title": cat_course.title,
                        "instructor_name": (
                            cat_course.created_by.full_name
                            if getattr(cat_course, "created_by", None)
                            else "HRX Instructor"
                        ),
                        "category": (
                            cat_course.category.name
                            if getattr(cat_course, "category", None)
                            else "General"
                        ),
                        "price": price,
                        "thumbnail_url": getattr(cat_course, "thumbnail_url", "") or "",
                        "enrollments_count": enroll_cnt,
                        "calculated_revenue": rev,
                        "average_rating": None,
                    }
                )
            top_courses.sort(key=lambda c: (c["calculated_revenue"], c["enrollments_count"]), reverse=True)
        except Exception:
            pass

        course_ids = [c.id for c in courses_list]
        monthly_rows = (
            CourseEnrollment.objects.filter(course_id__in=course_ids)
            .exclude(status=CourseEnrollment.Status.CANCELLED)
            .annotate(month=TruncMonth("created_at"))
            .values("month")
            .annotate(
                enrollments=Count("id"),
                revenue=Sum("course__price"),
            )
            .order_by("month")
        )
        monthly_trend = [
            {
                "month": row["month"].strftime("%b %Y") if row["month"] else "Unknown",
                "enrollments": int(row["enrollments"] or 0),
                "revenue": float(row["revenue"] or 0),
            }
            for row in monthly_rows
        ]

        return Response(
            {
                "topic": topic,
                "matching_courses_count": len(top_courses),
                "total_enrollments": total_enrollments,
                "total_revenue": round(total_revenue, 2),
                "average_rating": round(sum(ratings) / len(ratings), 1) if ratings else None,
                "top_earning_courses": top_courses,
                "monthly_revenue_trend": monthly_trend,
            }
        )


class InstructorMessageThreadListView(APIView):
    """List and filter direct message threads for the authenticated instructor."""

    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        profile = request.user.instructor_profile
        threads = InstructorMessageThread.objects.filter(instructor=profile).order_by("-updated_at")
        status_filter = (request.query_params.get("status") or "").strip().lower()
        if status_filter == "unread":
            threads = threads.filter(unread=True)
        elif status_filter == "read":
            threads = threads.filter(unread=False)
        search = (request.query_params.get("search") or "").strip().lower()
        results = []
        for t in threads:
            if search and search not in t.learner_name.lower() and search not in t.course_title.lower():
                continue
            results.append(
                {
                    "id": str(t.id),
                    "learner_name": t.learner_name,
                    "learner_email": t.learner_email,
                    "course_title": t.course_title,
                    "unread": t.unread,
                    "online": t.online,
                    "is_demo": t.is_demo,
                    "messages": t.messages or [],
                    "updated_at": t.updated_at.isoformat(),
                }
            )
        return Response({"results": results})


class InstructorMessageReplyView(APIView):
    """Send a reply or mark a message thread as read."""

    permission_classes = [IsApprovedInstructor]

    def post(self, request: Request, thread_id: str) -> Response:
        profile = request.user.instructor_profile
        thread = get_object_or_404(InstructorMessageThread, id=thread_id, instructor=profile)
        body = (request.data.get("body") or "").strip()
        mark_read = bool(request.data.get("mark_read", False))
        if not body and not mark_read:
            return Response({"detail": "Message body is required."}, status=status.HTTP_400_BAD_REQUEST)

        messages = list(thread.messages or [])
        if body:
            messages.append(
                {
                    "id": f"msg-{timezone.now().timestamp()}",
                    "sender": "instructor",
                    "author": request.user.full_name or "Instructor",
                    "body": body,
                    "sent_at": timezone.now().isoformat(),
                }
            )
            thread.messages = messages
            thread.unread = False
            thread.save(update_fields=["messages", "unread", "updated_at"])
        elif mark_read and thread.unread:
            thread.unread = False
            thread.save(update_fields=["unread", "updated_at"])

        return Response(
            {
                "id": str(thread.id),
                "learner_name": thread.learner_name,
                "learner_email": thread.learner_email,
                "course_title": thread.course_title,
                "unread": thread.unread,
                "online": thread.online,
                "is_demo": thread.is_demo,
                "messages": thread.messages or [],
                "updated_at": thread.updated_at.isoformat(),
            }
        )


class InstructorNotificationListView(APIView):
    """List notifications and unread count for the authenticated instructor."""

    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        profile = request.user.instructor_profile
        qs = InstructorNotification.objects.filter(instructor=profile).order_by("-created_at")[:30]
        results = [
            {
                "id": str(n.id),
                "title": n.title,
                "message": n.message,
                "notification_type": n.notification_type,
                "target_url": n.target_url or "/instructor",
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
            }
            for n in qs
        ]
        unread_count = InstructorNotification.objects.filter(
            instructor=profile, is_read=False
        ).count()
        return Response({"unread_count": unread_count, "results": results})


class InstructorNotificationMarkReadView(APIView):
    """Mark one or all instructor notifications as read."""

    permission_classes = [IsApprovedInstructor]

    def post(self, request: Request) -> Response:
        profile = request.user.instructor_profile
        mark_all = bool(request.data.get("mark_all", False))
        notification_id = request.data.get("notification_id")
        if mark_all:
            InstructorNotification.objects.filter(
                instructor=profile, is_read=False
            ).update(is_read=True)
        elif notification_id:
            InstructorNotification.objects.filter(
                instructor=profile, id=notification_id
            ).update(is_read=True)
        unread_count = InstructorNotification.objects.filter(
            instructor=profile, is_read=False
        ).count()
        return Response({"unread_count": unread_count})

    def patch(self, request: Request, course_id: str) -> Response:
        course = _get_owned_course(request.user, course_id)
        requested_status = str(request.data.get("status", "")).strip().lower()
        if requested_status in {"published", "approved", "under_review"}:
            return Response(
                {"detail": "Only Super Admins can approve or publish courses."},
                status=status.HTTP_403_FORBIDDEN,
            )

        serializer = CourseSerializer(course, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        updated = serializer.save()
        if requested_status == Course.Status.DRAFT and updated.status != Course.Status.PUBLISHED:
            updated.status = Course.Status.DRAFT
            updated.save(update_fields=["status", "updated_at"])
        return Response(CourseSerializer(updated).data)

    def delete(self, request: Request, course_id: str) -> Response:
        course = _get_owned_course(request.user, course_id)
        course.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class InstructorCourseSubmitView(APIView):
    """Submit an Instructor course for Super Admin approval (Draft/Rejected -> Submitted)."""

    permission_classes = [IsApprovedInstructor]

    def post(self, request: Request, course_id: str) -> Response:
        course = _get_owned_course(request.user, course_id)
        if course.status not in {Course.Status.DRAFT, Course.Status.REJECTED}:
            return Response(
                {"detail": f"Course in '{course.status}' status cannot be submitted again."},
                status=status.HTTP_400_BAD_REQUEST,
            )
        if not course.sections.exists():
            return Response(
                {"detail": "Add at least one curriculum section before submitting for review."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        course.status = Course.Status.SUBMITTED
        course.submitted_at = timezone.now()
        course.review_notes = ""
        course.save(update_fields=["status", "submitted_at", "review_notes", "updated_at"])

        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.INSTRUCTOR,
            action="instructor.course.submitted",
            resource_type="Course",
            resource_id=str(course.id),
            summary=f"Instructor {request.user.email} submitted '{course.title}' for Super Admin review.",
        )
        return Response(CourseSerializer(course).data, status=status.HTTP_200_OK)


class InstructorSectionListCreateView(APIView):
    permission_classes = [IsApprovedInstructor]

    def post(self, request: Request, course_id: str) -> Response:
        course = _get_owned_course(request.user, course_id)
        serializer = CourseSectionSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        next_order = course.sections.count() + 1
        section = serializer.save(
            course=course,
            order_index=request.data.get("order_index") or next_order,
        )
        return Response(CourseSectionSerializer(section).data, status=status.HTTP_201_CREATED)


class InstructorSectionDeleteView(APIView):
    permission_classes = [IsApprovedInstructor]

    def delete(self, request: Request, section_id: str) -> Response:
        section = get_object_or_404(CourseSection, id=section_id, course__instructor=request.user)
        section.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class InstructorLectureCreateView(APIView):
    permission_classes = [IsApprovedInstructor]

    def post(self, request: Request, section_id: str) -> Response:
        section = get_object_or_404(CourseSection, id=section_id, course__instructor=request.user)
        serializer = CourseLectureSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        next_order = section.lectures.count() + 1
        lecture = serializer.save(
            section=section,
            order_index=request.data.get("order_index") or next_order,
        )
        return Response(CourseLectureSerializer(lecture).data, status=status.HTTP_201_CREATED)


class InstructorLectureDeleteView(APIView):
    permission_classes = [IsApprovedInstructor]

    def delete(self, request: Request, lecture_id: str) -> Response:
        lecture = get_object_or_404(
            CourseLecture, id=lecture_id, section__course__instructor=request.user
        )
        lecture.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

class InstructorLectureResourceListCreateView(APIView):
    permission_classes = [IsApprovedInstructor]

    def get(self, request, lecture_id):
        lecture = get_object_or_404(
            CourseLecture,
            id=lecture_id,
            section__course__instructor=request.user,
        )

        resources = lecture.resources.all()

        return Response(
            LectureResourceSerializer(resources, many=True).data
        )

    def post(self, request, lecture_id):
        lecture = get_object_or_404(
            CourseLecture,
            id=lecture_id,
            section__course__instructor=request.user,
        )

        serializer = LectureResourceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        resource = serializer.save(lecture=lecture)

        return Response(
            LectureResourceSerializer(resource).data,
            status=status.HTTP_201_CREATED,
        )


class InstructorLectureResourceDeleteView(APIView):
    permission_classes = [IsApprovedInstructor]

    def delete(self, request, lecture_id, resource_id):
        resource = get_object_or_404(
            LectureResource,
            id=resource_id,
            lecture_id=lecture_id,
            lecture__section__course__instructor=request.user,
        )

        resource.delete()

        return Response(status=status.HTTP_204_NO_CONTENT)


class InstructorAssessmentListCreateView(APIView):
    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        qs = CourseAssessment.objects.filter(course__instructor=request.user).select_related("course")
        return Response({"results": CourseAssessmentSerializer(qs, many=True).data})

    def post(self, request: Request) -> Response:
        course = _get_owned_course(request.user, str(request.data.get("course", "")))
        serializer = CourseAssessmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assessment = serializer.save(course=course)
        return Response(CourseAssessmentSerializer(assessment).data, status=status.HTTP_201_CREATED)


class InstructorAssignmentListCreateView(APIView):
    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        qs = CourseAssignment.objects.filter(course__instructor=request.user).select_related("course")
        return Response({"results": CourseAssignmentSerializer(qs, many=True).data})

    def post(self, request: Request) -> Response:
        course = _get_owned_course(request.user, str(request.data.get("course", "")))
        serializer = CourseAssignmentSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        assignment = serializer.save(course=course)
        return Response(CourseAssignmentSerializer(assignment).data, status=status.HTTP_201_CREATED)


class InstructorQuestionListReplyView(APIView):
    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        qs = CourseQuestion.objects.filter(course__instructor=request.user).select_related("course")
        return Response({"results": CourseQuestionSerializer(qs, many=True).data})

    def post(self, request: Request, question_id: str) -> Response:
        question = get_object_or_404(
            CourseQuestion, id=question_id, course__instructor=request.user
        )
        reply_text = str(request.data.get("reply", "")).strip()
        if not reply_text:
            return Response(
                {"detail": "Reply text is required."}, status=status.HTTP_400_BAD_REQUEST
            )
        question.instructor_reply = reply_text
        question.replied_at = timezone.now()
        question.status = CourseQuestion.Status.ANSWERED
        question.save(update_fields=["instructor_reply", "replied_at", "status", "updated_at"])
        return Response(CourseQuestionSerializer(question).data, status=status.HTTP_200_OK)


class InstructorAnnouncementListCreateView(APIView):
    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        qs = CourseAnnouncement.objects.filter(instructor=request.user).select_related("course")
        return Response({"results": CourseAnnouncementSerializer(qs, many=True).data})

    def post(self, request: Request) -> Response:
        course = _get_owned_course(request.user, str(request.data.get("course", "")))
        serializer = CourseAnnouncementSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        announcement = serializer.save(course=course, instructor=request.user)
        return Response(
            CourseAnnouncementSerializer(announcement).data, status=status.HTTP_201_CREATED
        )


class InstructorStudentsAndReviewsView(APIView):
    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        enrollments = CourseEnrollment.objects.filter(
            course__instructor=request.user
        ).select_related("course")
        reviews = CourseReview.objects.filter(course__instructor=request.user).select_related(
            "course"
        )
        return Response(
            {
                "students": CourseEnrollmentSerializer(enrollments, many=True).data,
                "reviews": CourseReviewSerializer(reviews, many=True).data,
            }
        )


class InstructorCourseBundleListCreateView(APIView):
    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        bundles = (
            CourseBundle.objects.filter(instructor__user=request.user)
            .prefetch_related("courses")
            .order_by("-created_at")
        )
        search = (request.query_params.get("search") or "").strip()
        if search:
            bundles = bundles.filter(title__icontains=search)
        status_filter = (request.query_params.get("status") or "").strip().lower()
        if status_filter in {CourseBundle.Status.DRAFT, CourseBundle.Status.PUBLISHED}:
            bundles = bundles.filter(status=status_filter)
        return Response({"results": CourseBundleSerializer(bundles, many=True).data})

    def post(self, request: Request) -> Response:
        profile = request.user.instructor_profile
        serializer = CourseBundleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        bundle = serializer.save(instructor=profile)
        return Response(
            CourseBundleSerializer(bundle).data,
            status=status.HTTP_201_CREATED,
        )


class InstructorCourseBundleDetailView(APIView):
    permission_classes = [IsApprovedInstructor]

    def get_object(self, request: Request, bundle_id: str) -> CourseBundle:
        return get_object_or_404(
            CourseBundle.objects.prefetch_related("courses"),
            id=bundle_id,
            instructor__user=request.user,
        )

    def get(self, request: Request, bundle_id: str) -> Response:
        bundle = self.get_object(request, bundle_id)
        return Response(CourseBundleSerializer(bundle).data)

    def patch(self, request: Request, bundle_id: str) -> Response:
        bundle = self.get_object(request, bundle_id)
        serializer = CourseBundleSerializer(bundle, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        bundle = serializer.save()
        return Response(CourseBundleSerializer(bundle).data)

    def delete(self, request: Request, bundle_id: str) -> Response:
        bundle = self.get_object(request, bundle_id)
        bundle.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)


class InstructorPerformanceAnalyticsView(APIView):
    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        profile = request.user.instructor_profile
        analytics = InstructorPerformanceAnalytics.objects.filter(
            instructor=profile
        ).first()
        if not analytics:
            return Response(
                {
                    "is_demo": False,
                    "engagement_data": {},
                    "content_quality_data": {},
                    "traffic_conversion_data": {},
                    "updated_at": None,
                }
            )
        return Response(
            {
                "is_demo": analytics.is_demo,
                "engagement_data": analytics.engagement_data,
                "content_quality_data": analytics.content_quality_data,
                "traffic_conversion_data": analytics.traffic_conversion_data,
                "updated_at": analytics.updated_at.isoformat(),
            }
        )


class InstructorCoursePublishToggleView(APIView):
    """Allow an approved instructor to publish or unpublish their own course."""

    permission_classes = [IsApprovedInstructor]

    def post(self, request: Request, course_id: str) -> Response:
        course = _get_owned_course(request.user, course_id)
        action = str(request.data.get("action", "publish")).strip().lower()
        if action not in {"publish", "unpublish"}:
            return Response(
                {"detail": "Invalid action. Use 'publish' or 'unpublish'."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if action == "publish":
            missing = []
            if not (course.title or "").strip():
                missing.append("title")
            if not (course.short_description or course.description or "").strip():
                missing.append("description")
            if not (course.category or "").strip():
                missing.append("category")
            if missing:
                return Response(
                    {
                        "detail": f"Cannot publish course. Missing required fields: {', '.join(missing)}."
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )
            course.status = Course.Status.PUBLISHED
            if not course.published_at:
                course.published_at = timezone.now()
            course.save(update_fields=["status", "published_at", "updated_at"])
        else:
            course.status = Course.Status.DRAFT
            course.save(update_fields=["status", "updated_at"])

        return Response(CourseSerializer(course).data)


class InstructorMarketInsightsView(APIView):
    """Dynamic topic-filtered Market Insights backed by PostgreSQL courses and enrollments."""

    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        topic = (request.query_params.get("topic") or "").strip()
        if not topic:
            return Response(
                {
                    "topic": "",
                    "matching_courses_count": 0,
                    "total_enrollments": 0,
                    "total_revenue": 0.0,
                    "average_rating": None,
                    "top_earning_courses": [],
                    "monthly_revenue_trend": [],
                }
            )

        qs = (
            Course.objects.filter(status=Course.Status.PUBLISHED)
            .filter(
                Q(title__icontains=topic)
                | Q(category__icontains=topic)
                | Q(description__icontains=topic)
            )
            .select_related("instructor")
            .annotate(
                active_enrollments=Count(
                    "enrollments",
                    filter=~Q(enrollments__status=CourseEnrollment.Status.CANCELLED),
                    distinct=True,
                ),
                avg_rating=Avg("reviews__rating"),
            )
        )

        courses_list = list(qs)
        top_courses = []
        total_enrollments = 0
        total_revenue = 0.0
        ratings = []

        for course in courses_list:
            enrollments_count = int(getattr(course, "active_enrollments", 0) or 0)
            price = float(course.price or 0)
            revenue = round(price * enrollments_count, 2)
            total_enrollments += enrollments_count
            total_revenue += revenue
            if course.avg_rating is not None:
                ratings.append(float(course.avg_rating))
            top_courses.append(
                {
                    "id": str(course.id),
                    "title": course.title,
                    "instructor_name": course.instructor.full_name if course.instructor else "HRX Instructor",
                    "category": course.category,
                    "price": price,
                    "thumbnail_url": course.thumbnail_url or "",
                    "enrollments_count": enrollments_count,
                    "calculated_revenue": revenue,
                    "average_rating": round(float(course.avg_rating), 1) if course.avg_rating is not None else None,
                }
            )

        top_courses.sort(key=lambda c: (c["calculated_revenue"], c["enrollments_count"]), reverse=True)

        # Also include published Learner Marketplace courses (apps.courses.models.Course)
        try:
            from apps.courses.models import Course as CatalogCourse
            from apps.enrollments.models import Enrollment as CatalogEnrollment

            catalog_qs = CatalogCourse.objects.filter(
                Q(title__icontains=topic)
                | Q(description__icontains=topic)
                | Q(category__name__icontains=topic)
            ).select_related("category", "created_by")[:20]

            existing_titles = {c["title"].strip().lower() for c in top_courses}
            for cat_course in catalog_qs:
                if cat_course.title.strip().lower() in existing_titles:
                    continue
                if getattr(cat_course, "status", "published") not in {"published", "active"}:
                    continue
                enroll_cnt = CatalogEnrollment.objects.filter(course=cat_course).count()
                price = float(getattr(cat_course, "price", 0) or 0)
                rev = round(price * enroll_cnt, 2)
                total_enrollments += enroll_cnt
                total_revenue += rev
                top_courses.append(
                    {
                        "id": str(cat_course.id),
                        "title": cat_course.title,
                        "instructor_name": (
                            cat_course.created_by.full_name
                            if getattr(cat_course, "created_by", None)
                            else "HRX Instructor"
                        ),
                        "category": (
                            cat_course.category.name
                            if getattr(cat_course, "category", None)
                            else "General"
                        ),
                        "price": price,
                        "thumbnail_url": getattr(cat_course, "thumbnail_url", "") or "",
                        "enrollments_count": enroll_cnt,
                        "calculated_revenue": rev,
                        "average_rating": None,
                    }
                )
            top_courses.sort(key=lambda c: (c["calculated_revenue"], c["enrollments_count"]), reverse=True)
        except Exception:
            pass

        course_ids = [c.id for c in courses_list]
        monthly_rows = (
            CourseEnrollment.objects.filter(course_id__in=course_ids)
            .exclude(status=CourseEnrollment.Status.CANCELLED)
            .annotate(month=TruncMonth("created_at"))
            .values("month")
            .annotate(
                enrollments=Count("id"),
                revenue=Sum("course__price"),
            )
            .order_by("month")
        )
        monthly_trend = [
            {
                "month": row["month"].strftime("%b %Y") if row["month"] else "Unknown",
                "enrollments": int(row["enrollments"] or 0),
                "revenue": float(row["revenue"] or 0),
            }
            for row in monthly_rows
        ]

        return Response(
            {
                "topic": topic,
                "matching_courses_count": len(top_courses),
                "total_enrollments": total_enrollments,
                "total_revenue": round(total_revenue, 2),
                "average_rating": round(sum(ratings) / len(ratings), 1) if ratings else None,
                "top_earning_courses": top_courses,
                "monthly_revenue_trend": monthly_trend,
            }
        )


class InstructorMessageThreadListView(APIView):
    """List and filter direct message threads for the authenticated instructor."""

    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        profile = request.user.instructor_profile
        threads = InstructorMessageThread.objects.filter(instructor=profile).order_by("-updated_at")
        status_filter = (request.query_params.get("status") or "").strip().lower()
        if status_filter == "unread":
            threads = threads.filter(unread=True)
        elif status_filter == "read":
            threads = threads.filter(unread=False)
        search = (request.query_params.get("search") or "").strip().lower()
        results = []
        for t in threads:
            if search and search not in t.learner_name.lower() and search not in t.course_title.lower():
                continue
            results.append(
                {
                    "id": str(t.id),
                    "learner_name": t.learner_name,
                    "learner_email": t.learner_email,
                    "course_title": t.course_title,
                    "unread": t.unread,
                    "online": t.online,
                    "is_demo": t.is_demo,
                    "messages": t.messages or [],
                    "updated_at": t.updated_at.isoformat(),
                }
            )
        return Response({"results": results})


class InstructorMessageReplyView(APIView):
    """Send a reply or mark a message thread as read."""

    permission_classes = [IsApprovedInstructor]

    def post(self, request: Request, thread_id: str) -> Response:
        profile = request.user.instructor_profile
        thread = get_object_or_404(InstructorMessageThread, id=thread_id, instructor=profile)
        body = (request.data.get("body") or "").strip()
        mark_read = bool(request.data.get("mark_read", False))
        if not body and not mark_read:
            return Response({"detail": "Message body is required."}, status=status.HTTP_400_BAD_REQUEST)

        messages = list(thread.messages or [])
        if body:
            messages.append(
                {
                    "id": f"msg-{timezone.now().timestamp()}",
                    "sender": "instructor",
                    "author": request.user.full_name or "Instructor",
                    "body": body,
                    "sent_at": timezone.now().isoformat(),
                }
            )
            thread.messages = messages
            thread.unread = False
            thread.save(update_fields=["messages", "unread", "updated_at"])
        elif mark_read and thread.unread:
            thread.unread = False
            thread.save(update_fields=["unread", "updated_at"])

        return Response(
            {
                "id": str(thread.id),
                "learner_name": thread.learner_name,
                "learner_email": thread.learner_email,
                "course_title": thread.course_title,
                "unread": thread.unread,
                "online": thread.online,
                "is_demo": thread.is_demo,
                "messages": thread.messages or [],
                "updated_at": thread.updated_at.isoformat(),
            }
        )


class InstructorNotificationListView(APIView):
    """List notifications and unread count for the authenticated instructor."""

    permission_classes = [IsApprovedInstructor]

    def get(self, request: Request) -> Response:
        profile = request.user.instructor_profile
        qs = InstructorNotification.objects.filter(instructor=profile).order_by("-created_at")[:30]
        results = [
            {
                "id": str(n.id),
                "title": n.title,
                "message": n.message,
                "notification_type": n.notification_type,
                "target_url": n.target_url or "/instructor",
                "is_read": n.is_read,
                "created_at": n.created_at.isoformat(),
            }
            for n in qs
        ]
        unread_count = InstructorNotification.objects.filter(
            instructor=profile, is_read=False
        ).count()
        return Response({"unread_count": unread_count, "results": results})


class InstructorNotificationMarkReadView(APIView):
    """Mark one or all instructor notifications as read."""

    permission_classes = [IsApprovedInstructor]

    def post(self, request: Request) -> Response:
        profile = request.user.instructor_profile
        mark_all = bool(request.data.get("mark_all", False))
        notification_id = request.data.get("notification_id")
        if mark_all:
            InstructorNotification.objects.filter(
                instructor=profile, is_read=False
            ).update(is_read=True)
        elif notification_id:
            InstructorNotification.objects.filter(
                instructor=profile, id=notification_id
            ).update(is_read=True)
        unread_count = InstructorNotification.objects.filter(
            instructor=profile, is_read=False
        ).count()
        return Response({"unread_count": unread_count})


class AdminCourseReviewListView(APIView):
    """Super Admin queue of instructor courses across the approval workflow."""

    permission_classes = [IsSuperAdmin]

    def get(self, request: Request) -> Response:
        status_filter = request.query_params.get("status", "").strip().lower()
        qs = Course.objects.select_related("instructor").prefetch_related(
            "sections__lectures", "assessments", "assignments"
        )
        if status_filter and status_filter != "all":
            qs = qs.filter(status=status_filter)
        return Response({"count": qs.count(), "results": CourseSerializer(qs, many=True).data})


class AdminCourseReviewActionView(APIView):
    """Super Admin review actions: start_review, approve, publish, reject."""

    permission_classes = [IsSuperAdmin]

    def post(self, request: Request, course_id: str) -> Response:
        course = get_object_or_404(Course.objects.select_related("instructor"), id=course_id)
        action = str(request.data.get("action", "")).strip().lower()
        notes = str(request.data.get("review_notes") or request.data.get("reason") or "").strip()
        now = timezone.now()

        if action == "start_review":
            course.status = Course.Status.UNDER_REVIEW
        elif action == "approve":
            course.status = Course.Status.APPROVED
        elif action == "publish":
            course.status = Course.Status.PUBLISHED
            course.published_at = now
        elif action == "reject":
            if len(notes) < 5:
                return Response(
                    {"detail": "Please provide rejection feedback (at least 5 characters)."},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            course.status = Course.Status.REJECTED
        else:
            return Response(
                {"detail": "Invalid review action. Use start_review, approve, publish, or reject."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        course.review_notes = notes
        course.reviewed_by = request.user
        course.reviewed_at = now
        course.save(
            update_fields=[
                "status",
                "review_notes",
                "reviewed_by",
                "reviewed_at",
                "published_at",
                "updated_at",
            ]
        )

        record_audit_event(
            actor=request.user,
            portal=AuditLog.Portal.SUPER_ADMIN,
            action=f"admin.course.{action}",
            resource_type="Course",
            resource_id=str(course.id),
            summary=f"Super Admin {request.user.email} performed '{action}' on '{course.title}'.",
        )
        return Response(CourseSerializer(course).data, status=status.HTTP_200_OK)


class PublicPublishedInstructorCoursesView(APIView):
    """Public read-only catalogue of published instructor courses."""

    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request: Request) -> Response:
        qs = (
            Course.objects
            .filter(status=Course.Status.PUBLISHED)
            .select_related("instructor")
            .prefetch_related("reviews", "enrollments")
        )

        serializer = PublicCourseCatalogSerializer(
            qs,
            many=True,
            context={"request": request},
        )

        return Response(
            {
                "count": qs.count(),
                "results": serializer.data,
            },
            status=status.HTTP_200_OK,
        )
