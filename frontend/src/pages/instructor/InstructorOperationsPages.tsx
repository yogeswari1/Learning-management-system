import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  DollarSign,
  PlusCircle,
  Save,
  User,
  Wallet,
  Wrench,
} from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/useAuth";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import {
  createInstructorAssessment,
  createInstructorAssignment,
  fetchInstructorAssessments,
  fetchInstructorAssignments,
  fetchInstructorCourses,
  fetchInstructorDashboard,
  fetchInstructorProfile,
  isInstructorDemoMode,
  updateInstructorProfile,
  type InstructorAssessmentItem,
  type InstructorAssignmentItem,
  type InstructorCourseRecord,
  type InstructorDashboardPayload,
  type InstructorProfileRecord,
} from "@/lib/instructors-api";

export function InstructorAssignmentsPage() {
  const [courses, setCourses] = useState<InstructorCourseRecord[]>([]);
  const [assignments, setAssignments] = useState<InstructorAssignmentItem[]>([]);
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [maxMarks, setMaxMarks] = useState("100");
  const [dueDays, setDueDays] = useState("7");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchInstructorCourses(), fetchInstructorAssignments()])
      .then(([cRes, aRes]) => {
        setCourses(cRes.results ?? []);
        setCourseId(cRes.results?.[0]?.id ?? "");
        setAssignments(aRes.results ?? []);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load assignments.")
      )
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!courseId || !title.trim() || !instructions.trim()) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const created = await createInstructorAssignment({
        course: courseId,
        title: title.trim(),
        instructions: instructions.trim(),
        max_marks: Math.max(1, Number.parseInt(maxMarks, 10) || 100),
        due_days: Math.max(1, Number.parseInt(dueDays, 10) || 7),
      });
      setAssignments((prev) => [created, ...prev]);
      setTitle("");
      setInstructions("");
      setFeedback("Assignment attached to course.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create assignment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Coursework"
        title="Course Assignments"
        description="Design practical project deliverables with clear rubrics and due timelines."
      />
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}
      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-[#171717]">New Assignment</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-3">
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
                <label className="text-xs font-semibold text-[#171717]">Title *</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Architecture Case Study"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#171717]">Max Marks</label>
                  <Input
                    type="number"
                    min="1"
                    value={maxMarks}
                    onChange={(e) => setMaxMarks(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#171717]">Due Days</label>
                  <Input
                    type="number"
                    min="1"
                    value={dueDays}
                    onChange={(e) => setDueDays(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#171717]">Instructions *</label>
                <textarea
                  rows={4}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Describe deliverables and evaluation criteria..."
                  className="w-full rounded-md border border-[#E2E8F0] bg-white p-2.5 text-sm"
                  required
                />
              </div>
              <Button
                type="submit"
                disabled={saving || courses.length === 0}
                className="w-full bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
              >
                <PlusCircle className="mr-1.5 h-4 w-4" />
                {saving ? "Saving..." : "Create Assignment"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-3 lg:col-span-2">
          {loading ? (
            <Card>
              <CardContent className="p-6 text-xs text-[#64748B]">Loading assignments...</CardContent>
            </Card>
          ) : assignments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <ClipboardList className="mx-auto h-8 w-8 text-[#94A3B8]" />
                <p className="mt-2 text-sm font-semibold text-[#171717]">No assignments yet</p>
                <p className="text-xs text-[#64748B]">
                  Add a project assignment on the left to attach it to one of your courses.
                </p>
              </CardContent>
            </Card>
          ) : (
            assignments.map((item) => (
              <Card key={item.id}>
                <CardContent className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#171717]">{item.title}</h3>
                    <div className="flex gap-1.5">
                      <Badge variant="outline">{item.max_marks} marks</Badge>
                      <Badge variant="secondary">{item.due_days}d window</Badge>
                    </div>
                  </div>
                  <p className="text-xs text-[#475569]">{item.instructions}</p>
                  {item.recent_submissions && item.recent_submissions.length > 0 && (
                    <div className="border-t border-[#E2E8F0] pt-2">
                      <p className="mb-1.5 text-[11px] font-semibold text-[#475569]">
                        Recent submissions · {item.submissions_count ?? item.recent_submissions.length} total
                      </p>
                      <div className="space-y-1.5">
                        {item.recent_submissions.map((submission) => (
                          <div
                            key={submission.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <span className="text-[#334155]">
                              {submission.learner_name}
                            </span>
                            <span className="flex items-center gap-2">
                              <Badge
                                variant={
                                  submission.status === "graded" ? "success" : "warning"
                                }
                              >
                                {submission.status === "graded"
                                  ? `${submission.marks ?? 0}/${item.max_marks}`
                                  : "Pending review"}
                              </Badge>
                              <span className="text-[#64748B]">
                                {new Date(submission.submitted_at).toLocaleDateString()}
                              </span>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function InstructorAssessmentsPage() {
  const [courses, setCourses] = useState<InstructorCourseRecord[]>([]);
  const [assessments, setAssessments] = useState<InstructorAssessmentItem[]>([]);
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [passingScore, setPassingScore] = useState("70");
  const [timeLimit, setTimeLimit] = useState("20");
  const [questionPrompt, setQuestionPrompt] = useState("");
  const [optionsText, setOptionsText] = useState("Option A\nOption B\nOption C");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([fetchInstructorCourses(), fetchInstructorAssessments()])
      .then(([cRes, aRes]) => {
        setCourses(cRes.results ?? []);
        setCourseId(cRes.results?.[0]?.id ?? "");
        setAssessments(aRes.results ?? []);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load assessments.")
      )
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    if (!courseId || !title.trim()) return;
    setSaving(true);
    setError(null);
    setFeedback(null);
    const options = optionsText
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    const questions = questionPrompt.trim()
      ? [{ prompt: questionPrompt.trim(), options, correct_index: 0 }]
      : [];
    try {
      const created = await createInstructorAssessment({
        course: courseId,
        title: title.trim(),
        description: description.trim(),
        passing_score_pct: Math.min(100, Math.max(1, Number.parseInt(passingScore, 10) || 70)),
        time_limit_minutes: Math.max(1, Number.parseInt(timeLimit, 10) || 20),
        questions,
      });
      setAssessments((prev) => [created, ...prev]);
      setTitle("");
      setDescription("");
      setQuestionPrompt("");
      setFeedback("Assessment saved to course.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create assessment.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Evaluations"
        title="Course Assessments & Quizzes"
        description="Build timed quizzes and checkpoint questions attached to your courses."
      />
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-3">
        <Card className="h-fit">
          <CardHeader className="pb-3">
            <CardTitle className="text-sm font-bold text-[#171717]">Create Assessment</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-3">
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
                <label className="text-xs font-semibold text-[#171717]">Quiz Title *</label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Module 1 Checkpoint Quiz"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#171717]">Pass %</label>
                  <Input
                    type="number"
                    min="1"
                    max="100"
                    value={passingScore}
                    onChange={(e) => setPassingScore(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-semibold text-[#171717]">Minutes</label>
                  <Input
                    type="number"
                    min="1"
                    value={timeLimit}
                    onChange={(e) => setTimeLimit(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#171717]">Question Prompt</label>
                <Input
                  value={questionPrompt}
                  onChange={(e) => setQuestionPrompt(e.target.value)}
                  placeholder="Optional starter question..."
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-semibold text-[#171717]">
                  Answer Options (first line is correct)
                </label>
                <textarea
                  rows={3}
                  value={optionsText}
                  onChange={(e) => setOptionsText(e.target.value)}
                  className="w-full rounded-md border border-[#E2E8F0] bg-white p-2 text-xs"
                />
              </div>
              <Button
                type="submit"
                disabled={saving || courses.length === 0}
                className="w-full bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
              >
                <ClipboardCheck className="mr-1.5 h-4 w-4" />
                {saving ? "Saving..." : "Create Assessment"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <div className="space-y-3 lg:col-span-2">
          {loading ? (
            <Card>
              <CardContent className="p-6 text-xs text-[#64748B]">Loading assessments...</CardContent>
            </Card>
          ) : assessments.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center">
                <ClipboardCheck className="mx-auto h-8 w-8 text-[#94A3B8]" />
                <p className="mt-2 text-sm font-semibold text-[#171717]">No assessments yet</p>
                <p className="text-xs text-[#64748B]">
                  Create a quiz on the left to test learner comprehension.
                </p>
              </CardContent>
            </Card>
          ) : (
            assessments.map((item) => (
              <Card key={item.id}>
                <CardContent className="space-y-1.5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-[#171717]">{item.title}</h3>
                    <div className="flex gap-1.5">
                      <Badge variant="outline">Pass {item.passing_score_pct}%</Badge>
                      <Badge variant="secondary">{item.time_limit_minutes}m</Badge>
                      <Badge variant="brand">{item.questions.length} Qs</Badge>
                      {item.attempt_count !== undefined && (
                        <Badge variant="outline">{item.attempt_count} attempts</Badge>
                      )}
                      {item.average_score_pct !== undefined && (
                        <Badge variant="success">Avg {item.average_score_pct}%</Badge>
                      )}
                    </div>
                  </div>
                  {item.description && (
                    <p className="text-xs text-[#64748B]">{item.description}</p>
                  )}
                  {item.recent_results && item.recent_results.length > 0 && (
                    <div className="border-t border-[#E2E8F0] pt-2">
                      <p className="mb-1.5 text-[11px] font-semibold text-[#475569]">
                        Recent assessment results
                      </p>
                      <div className="space-y-1.5">
                        {item.recent_results.map((result) => (
                          <div
                            key={result.id}
                            className="flex flex-wrap items-center justify-between gap-2 text-xs"
                          >
                            <span className="text-[#334155]">{result.learner_name}</span>
                            <span className="flex items-center gap-2">
                              <Badge
                                variant={
                                  result.status === "passed" ? "success" : "warning"
                                }
                              >
                                {result.score_pct}% · {result.status.replace("_", " ")}
                              </Badge>
                              <span className="text-[#64748B]">
                                {new Date(result.submitted_at).toLocaleDateString()}
                              </span>
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

export function InstructorRevenuePage() {
  const [data, setData] = useState<InstructorDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchInstructorDashboard()
      .then(setData)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load revenue ledger.")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Earnings"
        title="Revenue Overview"
        description={
          data?.demo_mode
            ? "Local demo transactions and monthly earnings for Alex Morgan."
            : "Course revenue totaled from recorded course enrollment payments."
        }
      />
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {data?.monthly_revenue && data.monthly_revenue.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold text-[#171717]">
              Monthly Revenue
            </CardTitle>
            <p className="text-xs text-[#64748B]">
              Revenue and enrollments aggregated from the same transaction records
            </p>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-6">
              {data.monthly_revenue.map((month) => {
                const maxRevenue = Math.max(
                  1,
                  ...data.monthly_revenue!.map((item) => item.revenue)
                );
                return (
                  <div
                    key={month.month}
                    className="flex min-w-0 flex-col items-center gap-2"
                  >
                    <span className="text-xs font-semibold text-[#334155]">
                      ${month.revenue.toFixed(2)}
                    </span>
                    <div className="flex h-24 w-full items-end rounded-t bg-[#F5F3FF]">
                      <div
                        className="w-full rounded-t bg-[#6D28D9]"
                        style={{
                          height: `${Math.max(8, (month.revenue / maxRevenue) * 100)}%`,
                        }}
                        title={`${month.enrollments} enrollments`}
                      />
                    </div>
                    <span className="text-[11px] text-[#64748B]">
                      {month.month} · {month.enrollments} enrollments
                    </span>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div>
            <CardTitle className="text-base font-bold text-[#171717]">
              Recorded Earnings Summary
            </CardTitle>
            <p className="text-xs text-[#64748B]">
              Total accrued tuition: ${Number(data?.kpis.total_revenue ?? 0).toFixed(2)}
            </p>
          </div>
          <DollarSign className="h-5 w-5 text-[#16A34A]" />
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-xs text-[#64748B]">Loading revenue records...</p>
          ) : !data?.course_performance.length ? (
            <p className="rounded-lg border border-dashed border-[#E2E8F0] p-6 text-center text-xs text-[#64748B]">
              No revenue transactions recorded yet. Revenue reflects real completed enrollments only.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E8F0] text-xs uppercase text-[#64748B]">
                    <th className="py-2 pr-4">Course</th>
                    <th className="py-2 pr-4 text-right">Price</th>
                    <th className="py-2 pr-4 text-right">Enrollments</th>
                    <th className="py-2 text-right">Gross Revenue</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {data.course_performance.map((row) => (
                    <tr key={row.id}>
                      <td className="py-3 pr-4 font-medium text-[#171717]">{row.title}</td>
                      <td className="py-3 pr-4 text-right text-xs text-[#64748B]">
                        ${row.price.toFixed(2)}
                      </td>
                      <td className="py-3 pr-4 text-right">{row.enrollments}</td>
                      <td className="py-3 text-right font-bold text-[#16A34A]">
                        ${row.revenue.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
      {data?.revenue_transactions && data.revenue_transactions.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold text-[#171717]">
              Recent Revenue Transactions
            </CardTitle>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-xs uppercase text-[#64748B]">
                  <th className="py-2 pr-4">Learner</th>
                  <th className="py-2 pr-4">Course</th>
                  <th className="py-2 pr-4">Date</th>
                  <th className="py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {data.revenue_transactions.map((transaction) => (
                  <tr key={transaction.id}>
                    <td className="py-2.5 pr-4">
                      <p className="font-medium text-[#171717]">
                        {transaction.learner_name}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {transaction.learner_email}
                      </p>
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#334155]">
                      {transaction.course_title}
                    </td>
                    <td className="py-2.5 pr-4 text-xs text-[#64748B]">
                      {new Date(transaction.created_at).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 text-right font-semibold text-[#16A34A]">
                      {transaction.currency} {transaction.amount.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function InstructorPayoutSettingsPage() {
  const [profile, setProfile] = useState<InstructorProfileRecord | null>(null);
  const [method, setMethod] = useState<"bank_transfer" | "paypal" | "stripe_connect">(
    "bank_transfer"
  );
  const [accountLabel, setAccountLabel] = useState("");
  const [currency, setCurrency] = useState("USD");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    fetchInstructorProfile()
      .then((res) => {
        setProfile(res);
        setMethod(res.payout_method);
        setAccountLabel(res.payout_account_label);
        setCurrency(res.payout_currency || "USD");
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load payout settings.")
      )
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      const updated = await updateInstructorProfile({
        payout_method: method,
        payout_account_label: accountLabel.trim(),
        payout_currency: currency.trim().toUpperCase() || "USD",
      });
      setProfile(updated);
      setFeedback("Payout settings saved.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save payout settings.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Disbursements"
        title="Payout Settings"
        description="Configure your preferred payout channel and settlement currency."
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

      <Card className="max-w-xl">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <CardTitle className="text-base font-bold text-[#171717]">
            Settlement Preferences
          </CardTitle>
          <Wallet className="h-4 w-4 text-[#6D28D9]" />
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-xs text-[#64748B]">Loading settings...</p>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">
                  Payout Method
                </label>
                <select
                  value={method}
                  onChange={(e) =>
                    setMethod(
                      e.target.value as "bank_transfer" | "paypal" | "stripe_connect"
                    )
                  }
                  className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm"
                >
                  <option value="bank_transfer">Direct Bank Transfer (ACH / Wire)</option>
                  <option value="stripe_connect">Stripe Connect</option>
                  <option value="paypal">PayPal Payouts</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">
                  Account Reference / Descriptor
                </label>
                <Input
                  value={accountLabel}
                  onChange={(e) => setAccountLabel(e.target.value)}
                  placeholder="e.g., Primary Checking ending •••• 4821"
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">Currency</label>
                <Input
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value)}
                  maxLength={8}
                />
              </div>
              <Button
                type="submit"
                disabled={saving || !profile}
                className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
              >
                <Save className="mr-1.5 h-4 w-4" />
                {saving ? "Saving..." : "Save Payout Settings"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function InstructorProfilePage() {
  const { user, refreshUserProfile } = useAuth();
  const { instructorDemo } = useDemoPlatformStore();
  const demoProfile = isInstructorDemoMode() ? instructorDemo.profile : null;
  const [headline, setHeadline] = useState("");
  const [expertise, setExpertise] = useState("");
  const [experience, setExperience] = useState("");
  const [teachingExp, setTeachingExp] = useState("");
  const [biography, setBiography] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [status, setStatus] = useState("active");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    fetchInstructorProfile()
      .then((res) => {
        setHeadline(res.headline);
        setExpertise(res.area_of_expertise);
        setExperience(res.professional_experience);
        setTeachingExp(res.teaching_experience);
        setBiography(res.biography);
        setPortfolioUrl(res.portfolio_url);
        setStatus(res.status);
      })
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load profile.")
      )
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setFeedback(null);
    try {
      await updateInstructorProfile({
        headline: headline.trim(),
        area_of_expertise: expertise.trim(),
        professional_experience: experience.trim(),
        teaching_experience: teachingExp.trim(),
        biography: biography.trim(),
        portfolio_url: portfolioUrl.trim(),
      });
      await refreshUserProfile();
      setFeedback("Instructor profile updated.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Public Instructor Bio"
        title="Instructor Profile"
        description="Maintain the public instructor bio, expertise, and portfolio shown alongside your courses."
      />
      {error && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}
      {feedback && (
        <div role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
          {feedback}
        </div>
      )}

      <Card className="max-w-2xl">
        <CardHeader className="flex flex-row items-center justify-between pb-3">
          <div className="flex items-center gap-2">
            {demoProfile?.profile_image_url ? (
              <img
                src={demoProfile.profile_image_url}
                alt="Alex Morgan profile"
                className="size-10 rounded-full border border-[#DDD6FE] object-cover"
              />
            ) : (
              <User className="h-4 w-4 text-[#6D28D9]" />
            )}
            <CardTitle className="text-base font-bold text-[#171717]">
              {demoProfile?.full_name || user?.full_name || user?.email || "Instructor Profile"}
            </CardTitle>
          </div>
          <Badge variant={status === "active" ? "success" : "destructive"} className="capitalize">
            {status}
          </Badge>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-xs text-[#64748B]">Loading instructor profile...</p>
          ) : (
            <form onSubmit={handleSave} className="space-y-4">
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">Headline</label>
                <Input
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder="Principal Systems Architect & Educator"
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#171717]">
                    Area of Expertise
                  </label>
                  <Input
                    value={expertise}
                    onChange={(e) => setExpertise(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-semibold text-[#171717]">
                    Professional Experience
                  </label>
                  <Input
                    value={experience}
                    onChange={(e) => setExperience(e.target.value)}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">
                  Teaching Background
                </label>
                <Input
                  value={teachingExp}
                  onChange={(e) => setTeachingExp(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">
                  Portfolio / Website URL
                </label>
                <Input
                  value={portfolioUrl}
                  onChange={(e) => setPortfolioUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">Biography</label>
                <textarea
                  rows={4}
                  value={biography}
                  onChange={(e) => setBiography(e.target.value)}
                  className="w-full rounded-md border border-[#E2E8F0] bg-white p-3 text-sm"
                />
              </div>
              <Button
                type="submit"
                disabled={saving}
                className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
              >
                <Save className="mr-1.5 h-4 w-4" />
                {saving ? "Saving..." : "Save Profile"}
              </Button>
            </form>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function InstructorToolsPage() {
  const resources = [
    {
      title: "Course Quality & Review Checklist",
      detail:
        "Ensure clear learning outcomes, at least one structured section, and verified video/resource links before submitting for Super Admin approval.",
      cta: "Review My Courses",
      to: "/instructor/courses",
    },
    {
      title: "Curriculum & Resource Builder",
      detail:
        "Organize video lectures, articles, downloadable PDFs, and starter repositories per module.",
      cta: "Open Curriculum Builder",
      to: "/instructor/curriculum",
    },
    {
      title: "Assessments & Assignments Setup",
      detail:
        "Pair lessons with timed multiple-choice checkpoints and project rubrics for deeper learner mastery.",
      cta: "Manage Assessments",
      to: "/instructor/assessments",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Resources"
        title="Teaching Tools & Quality Standards"
        description="Official authoring guidelines and shortcuts to prepare high-impact enterprise courses."
      />
      <div className="grid gap-4 md:grid-cols-3">
        {resources.map((item) => (
          <Card key={item.title}>
            <CardContent className="flex h-full flex-col justify-between gap-4 p-5">
              <div className="space-y-2">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#6D28D9]">
                  <Wrench className="h-4 w-4" />
                </div>
                <h2 className="text-sm font-bold text-[#171717]">{item.title}</h2>
                <p className="text-xs leading-relaxed text-[#64748B]">{item.detail}</p>
              </div>
              <Link
                to={item.to}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                {item.cta}
              </Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
