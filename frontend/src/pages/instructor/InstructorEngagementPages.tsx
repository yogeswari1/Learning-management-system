import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  Archive,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  FileEdit,
  GraduationCap,
  Megaphone,
  MessageSquare,
  Pencil,
  Search,
  Send,
  Star,
  UserPlus,
  Users,
} from "lucide-react";

import { CourseStatusBadge } from "@/components/courses/CourseStatusBadge";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InstructorSecondaryNavigation } from "@/pages/instructor/InstructorSecondaryNavigation";
import { InstructorKpiGrid, InstructorPanel } from "@/pages/instructor/InstructorInsights";
import {
  updateDemoInstructorData,
} from "@/data/demoPlatformStore";
import type { DemoInstructorAnnouncementItem } from "@/data/demoInstructorData";
import {
  createInstructorAnnouncement,
  fetchInstructorAnnouncements,
  fetchInstructorCourses,
  fetchInstructorDashboard,
  fetchInstructorQuestions,
  fetchInstructorStudentsAndReviews,
  isInstructorDemoMode,
  replyInstructorQuestion,
  type InstructorCourseRecord,
  type InstructorDashboardPayload,
  type InstructorQuestionItem,
  type InstructorReviewItem,
  type InstructorStudentEnrollmentItem,
} from "@/lib/instructors-api";

export function InstructorPerformancePage() {
  const [data, setData] = useState<InstructorDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchInstructorDashboard()
      .then(setData)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load performance.")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Instructor Analytics"
        title="Course Performance"
        description="Track real learner enrollments, revenue, and ratings across every authored course."
      />
      <InstructorSecondaryNavigation section="performance" />
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base font-bold text-[#171717]">
            Course-Level Metrics
          </CardTitle>
          <BarChart3 className="h-4 w-4 text-[#6D28D9]" />
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-xs text-[#64748B]">Loading performance data...</p>
          ) : !data?.course_performance.length ? (
            <p className="rounded-lg border border-dashed border-[#E2E8F0] p-6 text-center text-xs text-[#64748B]">
              No courses available yet. Create and publish a course to view performance analytics.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs uppercase text-[#64748B]">
                    <th className="py-2 pr-4">Course</th>
                    <th className="py-2 pr-4">Category</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 pr-4 text-right">Enrollments</th>
                    <th className="py-2 pr-4 text-right">Revenue</th>
                    <th className="py-2 text-right">Avg Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {data.course_performance.map((row) => (
                    <tr key={row.id}>
                      <td className="py-3 pr-4 font-semibold text-[#171717]">{row.title}</td>
                      <td className="py-3 pr-4 text-xs text-[#64748B]">{row.category}</td>
                      <td className="py-3 pr-4">
                        <CourseStatusBadge status={row.status} />
                      </td>
                      <td className="py-3 pr-4 text-right font-medium">{row.enrollments}</td>
                      <td className="py-3 pr-4 text-right font-medium">
                        ${row.revenue.toFixed(2)}
                      </td>
                      <td className="py-3 text-right text-xs text-[#475569]">
                        {row.average_rating !== null ? `${row.average_rating.toFixed(1)} / 5` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function InstructorStudentsPage() {
  const [students, setStudents] = useState<InstructorStudentEnrollmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [now] = useState(() => new Date());

  useEffect(() => {
    fetchInstructorStudentsAndReviews()
      .then((res) => setStudents(res.students ?? []))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load students.")
      )
      .finally(() => setLoading(false));
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.learner_name.toLowerCase().includes(q) ||
        s.learner_email.toLowerCase().includes(q) ||
        s.course_title.toLowerCase().includes(q)
    );
  }, [students, search]);
  const activeEnrollments = students.filter((student) => student.status !== "cancelled");
  const uniqueLearners = new Set(
    activeEnrollments.map((student) => student.learner_email)
  ).size;
  const activeLearners = new Set(
    activeEnrollments
      .filter((student) => student.status === "active")
      .map((student) => student.learner_email)
  ).size;
  const thirtyDaysAgo = now.getTime() - 30 * 24 * 60 * 60 * 1000;
  const newStudents = new Set(
    activeEnrollments
      .filter((student) => Date.parse(student.created_at) >= thirtyDaysAgo)
      .map((student) => student.learner_email)
  ).size;
  const completedEnrollments = activeEnrollments.filter(
    (student) => student.status === "completed"
  ).length;
  const enrollmentMonths = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now);
    date.setDate(1);
    date.setMonth(date.getMonth() - (5 - index));
    const monthStudents = activeEnrollments.filter((student) => {
      const enrolledAt = new Date(student.created_at);
      return enrolledAt.getFullYear() === date.getFullYear() && enrolledAt.getMonth() === date.getMonth();
    }).length;
    return {
      label: date.toLocaleDateString(undefined, { month: "short" }),
      count: monthStudents,
    };
  });
  const maxMonthEnrollments = Math.max(1, ...enrollmentMonths.map((month) => month.count));
  const studentKpis = [
    { label: "Total Students", value: uniqueLearners, icon: Users, detail: "Unique enrolled learners" },
    { label: "New Students", value: newStudents, icon: UserPlus, detail: "Enrolled in the last 30 days" },
    { label: "Active Students", value: activeLearners, icon: CheckCircle2, detail: "Learners with active enrollments" },
    { label: "Course Completions", value: completedEnrollments, icon: GraduationCap, detail: "Completed enrollment records" },
  ];
  const courseStats = [...new Set(activeEnrollments.map((student) => student.course))].map(
    (courseId) => {
      const courseStudents = activeEnrollments.filter(
        (student) => student.course === courseId
      );
      return {
        course: courseStudents[0]?.course_title ?? "Course",
        enrollments: courseStudents.length,
        averageProgress: courseStudents.length
          ? courseStudents.reduce((sum, student) => sum + student.progress_pct, 0) /
            courseStudents.length
          : 0,
      };
    }
  );

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audience"
        title="Enrolled Students"
        description="View enrolled learners, course completion percentages, and active enrollment records."
      />
      <InstructorSecondaryNavigation section="performance" />
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <InstructorKpiGrid items={studentKpis} loading={loading} />
      <div className="grid gap-4 xl:grid-cols-2">
        <InstructorPanel title="Enrollment trend" description="Recorded enrollments by month.">
          <div className="flex h-48 items-end gap-3 border-b border-[#E2E8F0] px-2">
            {enrollmentMonths.map((month) => (
              <div key={month.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                <span className="text-[11px] font-semibold tabular-nums text-[#64748B]">{month.count}</span>
                <div className="flex h-[72%] w-full items-end rounded-t bg-[#F5F3FF]">
                  <div className="w-full rounded-t bg-gradient-to-t from-[#6D28D9] to-[#A78BFA] transition-[height] duration-300" style={{ height: `${month.count ? Math.max(8, (month.count / maxMonthEnrollments) * 100) : 0}%` }} title={`${month.label}: ${month.count} enrollments`} />
                </div>
                <span className="text-[10px] text-[#64748B]">{month.label}</span>
              </div>
            ))}
          </div>
        </InstructorPanel>
        <InstructorPanel title="Course-wise student statistics" description="Enrollment count and average learner progress.">
          {courseStats.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#64748B]">Course enrollment statistics will appear once learners enroll.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[480px] text-left text-xs">
                <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]"><tr><th className="px-3 py-3 font-semibold">Course</th><th className="px-3 py-3 text-right font-semibold">Enrollments</th><th className="px-3 py-3 text-right font-semibold">Average progress</th></tr></thead>
                <tbody className="divide-y divide-[#F1F5F9]">{courseStats.map((row) => <tr key={row.course} className="hover:bg-[#FAF9FC]"><td className="px-3 py-3 font-medium">{row.course}</td><td className="px-3 py-3 text-right tabular-nums">{row.enrollments}</td><td className="px-3 py-3 text-right tabular-nums">{row.averageProgress.toFixed(0)}%</td></tr>)}</tbody>
              </table>
            </div>
          )}
        </InstructorPanel>
      </div>
      <div className="relative max-w-sm">
        <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search student or course..."
          className="bg-white pl-9"
        />
      </div>
      <Card>
        <CardContent className="p-4">
          {loading ? (
            <p className="text-xs text-[#64748B]">Loading students...</p>
          ) : filtered.length === 0 ? (
            <div className="py-8 text-center">
              <Users className="mx-auto h-8 w-8 text-[#94A3B8]" />
              <p className="mt-2 text-sm font-semibold text-[#171717]">
                No enrolled students yet
              </p>
              <p className="text-xs text-[#64748B]">
                Students enrolled in your approved courses will appear here automatically.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs uppercase text-[#64748B]">
                    <th className="py-2 pr-4">Learner</th>
                    <th className="py-2 pr-4">Course</th>
                    <th className="py-2 pr-4">Progress</th>
                    <th className="py-2 pr-4">Status</th>
                    <th className="py-2 text-right">Paid</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filtered.map((row) => (
                    <tr key={row.id}>
                      <td className="py-3 pr-4">
                        <p className="font-medium text-[#171717]">{row.learner_name}</p>
                        <p className="text-xs text-[#64748B]">{row.learner_email}</p>
                      </td>
                      <td className="py-3 pr-4 text-xs text-[#334155]">{row.course_title}</td>
                      <td className="py-3 pr-4 text-xs font-semibold">{row.progress_pct}%</td>
                      <td className="py-3 pr-4">
                        <Badge variant="outline" className="capitalize">
                          {row.status}
                        </Badge>
                      </td>
                      <td className="py-3 text-right font-medium">
                        ${Number(row.amount_paid).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ReviewRatingDonut({
  distribution,
  total,
  average,
}: {
  distribution: Array<{ rating: number; count: number }>;
  total: number;
  average: number;
}) {
  const radius = 37;
  const circumference = 2 * Math.PI * radius;
  const colors = ["#6D28D9", "#8B5CF6", "#A78BFA", "#F59E0B", "#FBBF24"];
  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:justify-center">
      <div className="relative size-36 shrink-0">
        <svg viewBox="0 0 100 100" className="size-full -rotate-90" role="img" aria-label="Course rating distribution donut chart">
          <circle cx="50" cy="50" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="13" />
          {total > 0 && distribution.map(({ rating, count }, index) => {
            const segment = (count / total) * circumference;
            const currentOffset = distribution
              .slice(0, index)
              .reduce((sum, item) => sum + (item.count / total) * circumference, 0);
            return (
              <circle
                key={rating}
                cx="50"
                cy="50"
                r={radius}
                fill="none"
                stroke={colors[index]}
                strokeWidth="13"
                strokeDasharray={`${segment} ${circumference - segment}`}
                strokeDashoffset={-currentOffset}
              >
                <title>{`${rating} stars: ${count} reviews`}</title>
              </circle>
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xl font-bold tabular-nums text-[#171717]">{total ? average.toFixed(1) : "—"}</span>
          <span className="text-[10px] text-[#64748B]">average rating</span>
        </div>
      </div>
      <div className="grid w-full grid-cols-2 gap-x-4 gap-y-2 sm:w-auto sm:grid-cols-1">
        {distribution.map(({ rating, count }, index) => (
          <div key={rating} className="flex items-center gap-2 text-xs">
            <span className="size-2 shrink-0 rounded-full" style={{ backgroundColor: colors[index] }} />
            <span className="text-[#64748B]">{rating} stars</span>
            <span className="ml-auto font-semibold tabular-nums text-[#334155]">{count}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function InstructorReviewsPage() {
  const [reviews, setReviews] = useState<InstructorReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchInstructorStudentsAndReviews()
      .then((res) => setReviews(res.reviews ?? []))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load reviews.")
      )
      .finally(() => setLoading(false));
  }, []);

  const averageRating = reviews.length
    ? reviews.reduce((sum, review) => sum + review.rating, 0) / reviews.length
    : 0;
  const distribution = [5, 4, 3, 2, 1].map((rating) => ({
    rating,
    count: reviews.filter((review) => review.rating === rating).length,
  }));
  const courseRatings = [...new Set(reviews.map((review) => review.course))].map(
    (courseId) => {
      const courseReviews = reviews.filter((review) => review.course === courseId);
      return {
        course: courseReviews[0]?.course_title ?? "Course",
        count: courseReviews.length,
        average: courseReviews.reduce((sum, review) => sum + review.rating, 0) /
          courseReviews.length,
      };
    }
  );
  const reviewKpis = [
    { label: "Average Rating", value: reviews.length ? `${averageRating.toFixed(1)} / 5` : "—", icon: Star, detail: "Calculated from available reviews" },
    { label: "Total Reviews", value: reviews.length, icon: MessageSquare, detail: "Learner-submitted ratings" },
    { label: "Five-star Reviews", value: reviews.filter((review) => review.rating === 5).length, icon: Star, detail: "Highest rating received" },
    { label: "Pending Responses", value: "Not tracked", icon: MessageSquare, detail: "Review response status is not available" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Feedback"
        title="Course Reviews"
        description="Read verified learner ratings and written feedback for your published courses."
      />
      <InstructorSecondaryNavigation section="performance" />
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <InstructorKpiGrid items={reviewKpis} loading={loading} />
      <div className="grid gap-4 xl:grid-cols-2">
        <InstructorPanel title="Rating distribution" description="Share of submitted reviews at each star rating.">
          {reviews.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#64748B]">Rating distribution will appear when reviews are available.</p>
          ) : (
            <ReviewRatingDonut distribution={distribution} total={reviews.length} average={averageRating} />
          )}
        </InstructorPanel>
        <InstructorPanel title="Course-wise ratings" description="Average rating and review count by course.">
          {courseRatings.length === 0 ? (
            <p className="py-8 text-center text-sm text-[#64748B]">Course rating breakdowns will appear once reviews are submitted.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-xs">
                <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]"><tr><th className="px-3 py-3 font-semibold">Course</th><th className="px-3 py-3 text-right font-semibold">Reviews</th><th className="px-3 py-3 text-right font-semibold">Average</th></tr></thead>
                <tbody className="divide-y divide-[#F1F5F9]">{courseRatings.map((row) => <tr key={row.course} className="hover:bg-[#FAF9FC]"><td className="px-3 py-3 font-medium">{row.course}</td><td className="px-3 py-3 text-right tabular-nums">{row.count}</td><td className="px-3 py-3 text-right"><span className="inline-flex items-center gap-1"><Star className="size-3 fill-amber-400 text-amber-500" />{row.average.toFixed(1)}</span></td></tr>)}</tbody>
              </table>
            </div>
          )}
        </InstructorPanel>
      </div>
      <InstructorPanel title="Recent reviews" description="Recent learner ratings and written feedback.">
        {loading ? (
          <p className="py-6 text-center text-xs text-[#64748B]">Loading reviews...</p>
        ) : reviews.length === 0 ? (
          <p className="py-8 text-center text-sm text-[#64748B]">Verified reviews submitted by enrolled learners will appear here.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]"><tr><th className="px-3 py-3 font-semibold">Student</th><th className="px-3 py-3 font-semibold">Course</th><th className="px-3 py-3 text-right font-semibold">Rating</th><th className="px-3 py-3 font-semibold">Review</th><th className="px-3 py-3 text-right font-semibold">Date</th></tr></thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {[...reviews].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((review) => (
                  <tr key={review.id} className="align-top transition-colors hover:bg-[#FAF9FC]">
                    <td className="whitespace-nowrap px-3 py-3 font-semibold text-[#334155]">{review.reviewer_name}</td>
                    <td className="max-w-56 px-3 py-3 text-[#6D28D9]">{review.course_title}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right"><span className="inline-flex items-center gap-1 text-amber-700"><Star className="size-3 fill-amber-400 text-amber-500" />{review.rating.toFixed(1)}</span></td>
                    <td className="max-w-[360px] px-3 py-3 text-[#475569]">{review.comment || "No written feedback."}</td>
                    <td className="whitespace-nowrap px-3 py-3 text-right text-[#64748B]">{new Date(review.created_at).toLocaleDateString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </InstructorPanel>
    </div>
  );
}

export function InstructorQuestionsPage() {
  const [questions, setQuestions] = useState<InstructorQuestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "open" | "answered">("all");
  const [now] = useState(() => Date.now());

  async function load() {
    try {
      const res = await fetchInstructorQuestions();
      setQuestions(res.results ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Q&A.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const courseOptions = [...new Set(questions.map((question) => question.course_title))];
  const filteredQuestions = useMemo(() => {
    const query = search.trim().toLowerCase();
    return questions.filter((question) => {
      if (courseFilter !== "all" && question.course_title !== courseFilter) return false;
      if (statusFilter !== "all" && question.status !== statusFilter) return false;
      return (
        !query ||
        question.student_name.toLowerCase().includes(query) ||
        question.question_text.toLowerCase().includes(query) ||
        question.course_title.toLowerCase().includes(query)
      );
    });
  }, [courseFilter, questions, search, statusFilter]);
  const recentQuestions = questions.filter((question) => {
    const createdAt = Date.parse(question.created_at);
    return Number.isFinite(createdAt) && createdAt >= now - 7 * 24 * 60 * 60 * 1000;
  }).length;
  const questionKpis = [
    { label: "Total Questions", value: questions.length, icon: MessageSquare, detail: "Across your instructor courses" },
    { label: "Unanswered", value: questions.filter((question) => question.status === "open").length, icon: AlertCircle, detail: "Awaiting an instructor reply" },
    { label: "Answered", value: questions.filter((question) => question.status === "answered").length, icon: CheckCircle2, detail: "Responses recorded" },
    { label: "New Questions", value: recentQuestions, icon: Search, detail: "Created in the last 7 days" },
  ];

  async function handleReply(questionId: string) {
    const reply = (replyDrafts[questionId] ?? "").trim();
    if (!reply) return;
    setSavingId(questionId);
    setError(null);
    try {
      const updated = await replyInstructorQuestion(questionId, reply);
      setQuestions((prev) => prev.map((q) => (q.id === updated.id ? updated : q)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reply.");
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communication"
        title="Q&A / Course Questions"
        description="Respond to student questions across your courses to improve completion and clarity."
      />
      <InstructorSecondaryNavigation section="communication" />
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      <InstructorKpiGrid items={questionKpis} loading={loading} />
      <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px_160px]">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search questions or students..."
            aria-label="Search questions"
            className="bg-white pl-9"
          />
        </div>
        <select
          value={courseFilter}
          onChange={(event) => setCourseFilter(event.target.value)}
          aria-label="Filter questions by course"
          className="h-9 rounded-md border border-[#E2E8F0] bg-white px-3 text-sm"
        >
          <option value="all">All courses</option>
          {courseOptions.map((course) => <option key={course} value={course}>{course}</option>)}
        </select>
        <select
          value={statusFilter}
          onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
          aria-label="Filter questions by answer status"
          className="h-9 rounded-md border border-[#E2E8F0] bg-white px-3 text-sm"
        >
          <option value="all">All questions</option>
          <option value="open">Unanswered</option>
          <option value="answered">Answered</option>
        </select>
      </div>
      <InstructorPanel
        title="Student questions"
        description="Search, filter, and reply to learner questions."
      >
        {loading ? (
          <p className="py-6 text-center text-xs text-[#64748B]">Loading Q&A...</p>
        ) : filteredQuestions.length === 0 ? (
          <p className="rounded-lg border border-dashed border-[#E2E8F0] p-8 text-center text-sm text-[#64748B]">
            {questions.length ? "No questions match these filters." : "Learner questions will appear here."}
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]">
                <tr>
                  <th className="px-3 py-3 font-semibold">Student / course</th>
                  <th className="px-3 py-3 font-semibold">Question and reply</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Date</th>
                  <th className="px-3 py-3 font-semibold">Reply</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F1F5F9]">
                {filteredQuestions.map((q) => (
                  <tr key={q.id} className="align-top transition-colors hover:bg-[#FAF9FC]">
                    <td className="px-3 py-3">
                      <p className="font-semibold text-[#334155]">{q.student_name}</p>
                      <p className="mt-1 max-w-48 text-[#6D28D9]">{q.course_title}</p>
                    </td>
                    <td className="max-w-[360px] px-3 py-3 text-[#334155]">
                      <p>{q.question_text}</p>
                      {q.instructor_reply && (
                        <p className="mt-2 rounded-md bg-[#F5F3FF] p-2 text-[#5B21B6]">
                          <strong>Reply:</strong> {q.instructor_reply}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-3">
                      <Badge variant={q.status === "answered" ? "success" : "warning"}>
                        {q.status === "answered" ? "Answered" : "Unanswered"}
                      </Badge>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3 text-[#64748B]">
                      {new Date(q.created_at).toLocaleDateString()}
                    </td>
                    <td className="min-w-60 px-3 py-3">
                      <div className="flex gap-2">
                        <Input
                          value={replyDrafts[q.id] ?? q.instructor_reply ?? ""}
                          onChange={(event) =>
                            setReplyDrafts((prev) => ({ ...prev, [q.id]: event.target.value }))
                          }
                          placeholder="Write a reply..."
                          aria-label={`Reply to ${q.student_name}`}
                          className="h-8"
                        />
                        <Button
                          type="button"
                          size="sm"
                          disabled={savingId === q.id}
                          onClick={() => handleReply(q.id)}
                          className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                        >
                          <Send className="size-3.5" />
                          <span className="sr-only">Send reply</span>
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </InstructorPanel>
    </div>
  );
}

export function InstructorAnnouncementsPage() {
  const [courses, setCourses] = useState<InstructorCourseRecord[]>([]);
  const [announcements, setAnnouncements] = useState<DemoInstructorAnnouncementItem[]>([]);
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [announcementSearch, setAnnouncementSearch] = useState("");
  const [announcementStatus, setAnnouncementStatus] = useState<"all" | "published" | "archived">("all");
  const demoMode = isInstructorDemoMode();
  const publishedCount = announcements.filter((item) => (item.status ?? "published") === "published").length;
  const filteredAnnouncements = announcements.filter((item) => {
    const query = announcementSearch.trim().toLowerCase();
    const status = item.status ?? "published";
    return (
      (announcementStatus === "all" || status === announcementStatus) &&
      (!query || item.title.toLowerCase().includes(query) || item.course_title.toLowerCase().includes(query))
    );
  });
  const announcementKpis = [
    { label: "Total Announcements", value: announcements.length, icon: Megaphone, detail: "Published and archived records" },
    { label: "Published", value: publishedCount, icon: CheckCircle2, detail: "Visible to enrolled learners" },
    { label: "Drafts", value: 0, icon: FileEdit, detail: "Draft status is not in use" },
    { label: "Scheduled", value: 0, icon: CalendarDays, detail: "Scheduling is not configured" },
  ];

  useEffect(() => {
    Promise.all([fetchInstructorCourses(), fetchInstructorAnnouncements()])
      .then(([cRes, aRes]) => {
        setCourses(cRes.results ?? []);
        setCourseId(cRes.results?.[0]?.id ?? "");
        setAnnouncements(aRes.results ?? []);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load announcements.")
      )
      .finally(() => setLoading(false));
  }, []);

  async function handlePublish(e: FormEvent) {
    e.preventDefault();
    if (!courseId || !title.trim() || !body.trim()) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      if (editingId && demoMode) {
        const existing = announcements.find((item) => item.id === editingId);
        const updated: DemoInstructorAnnouncementItem = {
          id: editingId,
          course: courseId,
          course_title: courses.find((course) => course.id === courseId)?.title ?? "",
          title: title.trim(),
          body: body.trim(),
          created_at: existing?.created_at ?? new Date().toISOString(),
          status: "published",
        };
        updateDemoInstructorData((current) => ({
          ...current,
          announcements: current.announcements.map((item) =>
            item.id === editingId ? updated : item
          ),
        }));
        setAnnouncements((prev) => prev.map((item) => item.id === editingId ? updated : item));
        setFeedback("Announcement updated in the local demo.");
      } else {
        const created = await createInstructorAnnouncement({
          course: courseId,
          title: title.trim(),
          body: body.trim(),
        });
        const announcement: DemoInstructorAnnouncementItem = {
          ...created,
          status: "published",
        };
        setAnnouncements((prev) => [announcement, ...prev]);
        setFeedback("Announcement posted to enrolled course students.");
      }
      setEditingId(null);
      setTitle("");
      setBody("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post announcement.");
    } finally {
      setSaving(false);
    }
  }

  function editAnnouncement(item: DemoInstructorAnnouncementItem) {
    setEditingId(item.id);
    setCourseId(item.course);
    setTitle(item.title);
    setBody(item.body);
    setFeedback(null);
  }

  function toggleAnnouncementArchive(item: DemoInstructorAnnouncementItem) {
    if (!demoMode) return;
    const status = item.status === "archived" ? "published" : "archived";
    updateDemoInstructorData((current) => ({
      ...current,
      announcements: current.announcements.map((announcement) =>
        announcement.id === item.id ? { ...announcement, status } : announcement
      ),
    }));
    setAnnouncements((current) =>
      current.map((announcement) =>
        announcement.id === item.id ? { ...announcement, status } : announcement
      )
    );
    setFeedback(status === "archived" ? "Announcement archived." : "Announcement restored.");
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communication"
        title="Course Announcements"
        description="Broadcast curriculum updates, exam reminders, and new resource notices to enrolled learners."
      />
      <InstructorSecondaryNavigation section="communication" />
      {error && (
        <div role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {feedback && (
        <div role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}
      <InstructorKpiGrid items={announcementKpis} loading={loading} />

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-[#171717]">
              {editingId ? "Edit Announcement" : "Post Announcement"}
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handlePublish} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#171717]">Course</label>
                <select
                  value={courseId}
                  onChange={(e) => setCourseId(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-2.5 text-sm"
                  disabled={courses.length === 0}
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#171717]">Headline</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="New downloadable project files added"
                  required
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#171717]">Message</label>
                <textarea
                  rows={4}
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  placeholder="Share course update details..."
                  className="w-full rounded-md border border-[#E2E8F0] bg-white p-2.5 text-sm"
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={saving || courses.length === 0}
                className="w-full bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
              >
                <Megaphone className="mr-1.5 h-4 w-4" />
                {saving
                  ? editingId ? "Saving..." : "Publishing..."
                  : editingId ? "Save Changes" : "Publish Announcement"}
              </Button>
              {editingId && (
                <Button
                  type="button"
                  variant="outline"
                  className="w-full"
                  onClick={() => {
                    setEditingId(null);
                    setTitle("");
                    setBody("");
                  }}
                >
                  Cancel editing
                </Button>
              )}
            </form>
          </CardContent>
        </Card>

        <InstructorPanel
          title="Announcement history"
          description="Search published updates and manage their archive status."
        >
          <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px]">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#94A3B8]" />
              <Input value={announcementSearch} onChange={(event) => setAnnouncementSearch(event.target.value)} placeholder="Search title or course..." aria-label="Search announcements" className="pl-9" />
            </div>
            <select value={announcementStatus} onChange={(event) => setAnnouncementStatus(event.target.value as typeof announcementStatus)} aria-label="Filter announcements by status" className="h-9 rounded-md border border-[#E2E8F0] bg-white px-3 text-xs">
              <option value="all">All statuses</option>
              <option value="published">Published</option>
              <option value="archived">Archived</option>
            </select>
          </div>
          {loading ? (
            <p className="py-6 text-center text-xs text-[#64748B]">Loading announcements...</p>
          ) : filteredAnnouncements.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[#E2E8F0] p-8 text-center text-sm text-[#64748B]">
              {announcements.length ? "No announcements match these filters." : "No announcements have been published yet."}
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] text-left text-xs">
                <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]">
                  <tr><th className="px-3 py-3 font-semibold">Announcement</th><th className="px-3 py-3 font-semibold">Course</th><th className="px-3 py-3 font-semibold">Status</th><th className="px-3 py-3 font-semibold">Published</th><th className="px-3 py-3 text-right font-semibold">Actions</th></tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredAnnouncements.map((item) => (
                    <tr key={item.id} className="transition-colors hover:bg-[#FAF9FC]">
                      <td className="max-w-[360px] px-3 py-3">
                        <p className="font-semibold text-[#334155]">{item.title}</p>
                        <p className="mt-1 line-clamp-2 text-[#64748B]">{item.body}</p>
                      </td>
                      <td className="max-w-52 truncate px-3 py-3 text-[#64748B]">{item.course_title}</td>
                      <td className="px-3 py-3"><Badge variant={item.status === "archived" ? "secondary" : "success"}>{item.status ?? "published"}</Badge></td>
                      <td className="whitespace-nowrap px-3 py-3 text-[#64748B]">{new Date(item.created_at).toLocaleDateString()}</td>
                      <td className="px-3 py-3">
                        {demoMode && <div className="flex justify-end gap-1">
                          <Button type="button" size="sm" variant="outline" onClick={() => editAnnouncement(item)}><Pencil className="mr-1 size-3.5" />Edit</Button>
                          <Button type="button" size="sm" variant="outline" onClick={() => toggleAnnouncementArchive(item)}><Archive className="mr-1 size-3.5" />{item.status === "archived" ? "Restore" : "Archive"}</Button>
                        </div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </InstructorPanel>
      </div>
    </div>
  );
}
