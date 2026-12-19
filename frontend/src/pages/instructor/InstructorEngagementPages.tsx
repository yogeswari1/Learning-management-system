import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertCircle,
  BarChart3,
  CheckCircle2,
  Megaphone,
  MessageSquare,
  Search,
  Send,
  Star,
  Users,
} from "lucide-react";

import { CourseStatusBadge } from "@/components/courses/CourseStatusBadge";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  createInstructorAnnouncement,
  fetchInstructorAnnouncements,
  fetchInstructorCourses,
  fetchInstructorDashboard,
  fetchInstructorQuestions,
  fetchInstructorStudentsAndReviews,
  replyInstructorQuestion,
  type InstructorAnnouncementItem,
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

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Audience"
        title="Enrolled Students"
        description="View enrolled learners, course completion percentages, and active enrollment records."
      />
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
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

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Feedback"
        title="Course Reviews"
        description="Read verified learner ratings and written feedback for your published courses."
      />
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {loading ? (
        <Card>
          <CardContent className="p-6 text-xs text-[#64748B]">Loading reviews...</CardContent>
        </Card>
      ) : reviews.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <Star className="mx-auto h-8 w-8 text-[#94A3B8]" />
            <p className="mt-2 text-sm font-semibold text-[#171717]">No course reviews yet</p>
            <p className="text-xs text-[#64748B]">
              Verified reviews submitted by enrolled learners will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {reviews.map((rev) => (
            <Card key={rev.id}>
              <CardContent className="space-y-2 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#171717]">{rev.reviewer_name}</p>
                    <p className="text-xs text-[#6D28D9]">{rev.course_title}</p>
                  </div>
                  <Badge variant="warning" className="gap-1">
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    {rev.rating}.0 / 5
                  </Badge>
                </div>
                <p className="text-sm text-[#334155]">{rev.comment || "No comment."}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function InstructorQuestionsPage() {
  const [questions, setQuestions] = useState<InstructorQuestionItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  async function load() {
    setLoading(true);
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
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {loading ? (
        <Card>
          <CardContent className="p-6 text-xs text-[#64748B]">Loading Q&A...</CardContent>
        </Card>
      ) : questions.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <MessageSquare className="mx-auto h-8 w-8 text-[#94A3B8]" />
            <p className="mt-2 text-sm font-semibold text-[#171717]">No course questions yet</p>
            <p className="text-xs text-[#64748B]">
              Learner questions posted in your courses will appear here for reply.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {questions.map((q) => (
            <Card key={q.id}>
              <CardContent className="space-y-3 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#171717]">{q.student_name}</p>
                    <p className="text-xs text-[#6D28D9]">{q.course_title}</p>
                  </div>
                  <Badge variant={q.status === "answered" ? "success" : "warning"}>
                    {q.status === "answered" ? "Answered" : "Open"}
                  </Badge>
                </div>
                <p className="text-sm text-[#1E293B]">{q.question_text}</p>
                {q.instructor_reply && (
                  <div className="rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] p-3 text-xs text-[#334155]">
                    <strong>Your reply:</strong> {q.instructor_reply}
                  </div>
                )}
                <div className="flex gap-2">
                  <Input
                    value={replyDrafts[q.id] ?? q.instructor_reply ?? ""}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [q.id]: e.target.value }))
                    }
                    placeholder="Write an instructor response..."
                  />
                  <Button
                    type="button"
                    size="sm"
                    disabled={savingId === q.id}
                    onClick={() => handleReply(q.id)}
                    className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                  >
                    <Send className="mr-1.5 h-3.5 w-3.5" />
                    Reply
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function InstructorAnnouncementsPage() {
  const [courses, setCourses] = useState<InstructorCourseRecord[]>([]);
  const [announcements, setAnnouncements] = useState<InstructorAnnouncementItem[]>([]);
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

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
      const created = await createInstructorAnnouncement({
        course: courseId,
        title: title.trim(),
        body: body.trim(),
      });
      setAnnouncements((prev) => [created, ...prev]);
      setTitle("");
      setBody("");
      setFeedback("Announcement posted to enrolled course students.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not post announcement.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Communication"
        title="Course Announcements"
        description="Broadcast curriculum updates, exam reminders, and new resource notices to enrolled learners."
      />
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

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-[#171717]">
              Post Announcement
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
                {saving ? "Publishing..." : "Publish Announcement"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-3 lg:col-span-2">
          {loading ? (
            <Card>
              <CardContent className="p-6 text-xs text-[#64748B]">Loading announcements...</CardContent>
            </Card>
          ) : announcements.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-[#64748B]">
                No announcements published yet.
              </CardContent>
            </Card>
          ) : (
            announcements.map((item) => (
              <Card key={item.id}>
                <CardContent className="space-y-1.5 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#171717]">{item.title}</h3>
                    <Badge variant="outline">{item.course_title}</Badge>
                  </div>
                  <p className="text-sm text-[#334155]">{item.body}</p>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
