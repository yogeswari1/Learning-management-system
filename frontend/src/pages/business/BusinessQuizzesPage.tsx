import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Clock,
  FileCheck2,
  Loader2,
  Plus,
  Search,
  Trash2,
  XCircle,
} from "lucide-react";
import { useOutletContext } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { PanelSkeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  createBusinessQuiz,
  deleteBusinessQuiz,
  fetchBusinessCourses,
  fetchBusinessQuizzes,
  fetchOrganizationMembers,
  submitBusinessQuiz,
  type BusinessCourseSummary,
  type BusinessQuizRecord,
  type OrganizationMemberRecord,
  type WorkspaceContextResponse,
} from "@/lib/business-api";

export function BusinessQuizzesPage() {
  const ctx = useOutletContext<WorkspaceContextResponse>();

  const [quizzes, setQuizzes] = useState<BusinessQuizRecord[]>([]);
  const [courses, setCourses] = useState<BusinessCourseSummary[]>([]);
  const [members, setMembers] = useState<OrganizationMemberRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "completed" | "pending">(
    "all"
  );

  // Create Quiz Form (Org Admin only)
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCourse, setNewCourse] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newPassingScore, setNewPassingScore] = useState("70");
  const [newTimeLimit, setNewTimeLimit] = useState("20");
  const [creating, setCreating] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [quizList, courseList] = await Promise.all([
        fetchBusinessQuizzes({ search, course: courseFilter }),
        fetchBusinessCourses(),
      ]);
      setQuizzes(quizList);
      setCourses(courseList);

      if (ctx.can_manage) {
        const mList = await fetchOrganizationMembers();
        setMembers(mList);
      }
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load organization quizzes."
      );
    } finally {
      setLoading(false);
    }
  }, [courseFilter, ctx.can_manage, search]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const filteredQuizzes = useMemo(() => {
    return quizzes.filter((q) => {
      if (employeeFilter !== "all") {
        const hasEmployee = q.attempts.some((a) => a.employee === employeeFilter);
        if (!hasEmployee) return false;
      }
      if (statusFilter === "completed") {
        return q.completed_count > 0;
      }
      if (statusFilter === "pending") {
        return q.completed_count === 0;
      }
      return true;
    });
  }, [employeeFilter, quizzes, statusFilter]);

  const kpis = useMemo(() => {
    const totalQuizzes = quizzes.length;
    const allAttempts = quizzes.flatMap((q) => q.attempts);
    const completedAttempts = allAttempts.filter((a) => a.status === "completed");
    const passedAttempts = completedAttempts.filter((a) => a.passed);
    const avgScore =
      completedAttempts.length > 0
        ? Math.round(
            completedAttempts.reduce((acc, a) => acc + (a.score_pct ?? 0), 0) /
              completedAttempts.length
          )
        : 0;
    const passRate =
      completedAttempts.length > 0
        ? Math.round((passedAttempts.length / completedAttempts.length) * 100)
        : 0;
    return {
      totalQuizzes,
      totalAttempts: allAttempts.length,
      completedCount: completedAttempts.length,
      avgScore,
      passRate,
    };
  }, [quizzes]);

  const handleCreateQuiz = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await createBusinessQuiz({
        course: newCourse,
        title: newTitle.trim(),
        description: newDescription.trim(),
        passing_score_pct: Number(newPassingScore) || 70,
        time_limit_minutes: Number(newTimeLimit) || 20,
        is_published: true,
      });
      setFeedback(`Quiz "${newTitle.trim()}" created.`);
      setShowCreateForm(false);
      setNewTitle("");
      setNewDescription("");
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create quiz.");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX Business · Employee Learning"
        title="Organization Quizzes & Results"
        description="Monitor course quizzes, employee attempt completion, scores, and pass rates across your organization."
        actions={
          ctx.can_manage ? (
            <Button
              type="button"
              size="sm"
              onClick={() => setShowCreateForm((v) => !v)}
            >
              <Plus className="size-4" />
              <span>{showCreateForm ? "Close Form" : "Create Quiz"}</span>
            </Button>
          ) : undefined
        }
      />

      {feedback && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-[#16A34A]">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Published Quizzes</p>
          <p className="mt-1 text-2xl font-bold text-[#171717]">{kpis.totalQuizzes}</p>
        </Card>
        <Card className="border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Total Attempts</p>
          <p className="mt-1 text-2xl font-bold text-[#6D28D9]">{kpis.totalAttempts}</p>
        </Card>
        <Card className="border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Completed Attempts</p>
          <p className="mt-1 text-2xl font-bold text-[#16A34A]">{kpis.completedCount}</p>
        </Card>
        <Card className="border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Average Score</p>
          <p className="mt-1 text-2xl font-bold text-[#171717]">{kpis.avgScore}%</p>
        </Card>
        <Card className="border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Pass Rate</p>
          <p className="mt-1 text-2xl font-bold text-[#16A34A]">{kpis.passRate}%</p>
        </Card>
      </div>

      {/* Create Quiz Form */}
      {showCreateForm && ctx.can_manage && (
        <Card className="border-[#6D28D9] bg-white">
          <CardHeader>
            <CardTitle className="text-base">Create Organization Quiz</CardTitle>
            <CardDescription>
              Configure a course quiz for employee knowledge verification.
            </CardDescription>
          </CardHeader>
          <form onSubmit={(e) => void handleCreateQuiz(e)}>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="bq-title">Quiz Title</Label>
                  <Input
                    id="bq-title"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., Security & Compliance Check"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="bq-course">Course</Label>
                  <Select
                    id="bq-course"
                    required
                    value={newCourse}
                    onChange={(e) => setNewCourse(e.target.value)}
                  >
                    <option value="">Select course...</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <Label htmlFor="bq-pass">Pass %</Label>
                    <Input
                      id="bq-pass"
                      type="number"
                      min={1}
                      max={100}
                      value={newPassingScore}
                      onChange={(e) => setNewPassingScore(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="bq-time">Mins</Label>
                    <Input
                      id="bq-time"
                      type="number"
                      min={1}
                      max={180}
                      value={newTimeLimit}
                      onChange={(e) => setNewTimeLimit(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="bq-desc">Description</Label>
                <Textarea
                  id="bq-desc"
                  rows={2}
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="Quiz objectives and scope..."
                />
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowCreateForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={creating}>
                  {creating ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <FileCheck2 className="size-3.5" />
                  )}
                  <span>Save Quiz</span>
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      {/* Filter Toolbar */}
      <Card className="border-[#E2E8F0] bg-white">
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search quizzes..."
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by course"
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
          >
            <option value="all">All Courses</option>
            {courses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title}
              </option>
            ))}
          </Select>
          {ctx.can_manage && (
            <Select
              aria-label="Filter by employee"
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
            >
              <option value="all">All Employees</option>
              {members.map((m) => (
                <option key={m.user} value={m.user}>
                  {m.full_name || m.email}
                </option>
              ))}
            </Select>
          )}
          <Select
            aria-label="Filter by completion status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "all" | "completed" | "pending")
            }
          >
            <option value="all">All Statuses</option>
            <option value="completed">Has Completed Attempts</option>
            <option value="pending">Pending / No Completions</option>
          </Select>
        </CardContent>
      </Card>

      {/* Quizzes List */}
      {loading ? (
        <PanelSkeleton cards={3} label="Loading organization quizzes..." />
      ) : filteredQuizzes.length === 0 ? (
        <Card className="border-[#E2E8F0] bg-white p-8 text-center text-xs text-[#64748B]">
          No quizzes found matching your filters.
        </Card>
      ) : (
        <div className="space-y-4">
          {filteredQuizzes.map((quiz) => (
            <Card key={quiz.id} className="border-[#E2E8F0] bg-white">
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{quiz.course_title}</Badge>
                    <Badge variant={quiz.completed_count > 0 ? "success" : "warning"}>
                      {quiz.completed_count > 0 ? "Completed Attempts" : "Pending"}
                    </Badge>
                    <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                      <Clock className="size-3.5" />
                      {quiz.time_limit_minutes} mins · Pass {quiz.passing_score_pct}%
                    </span>
                  </div>
                  <CardTitle className="text-base">{quiz.title}</CardTitle>
                  {quiz.description && (
                    <CardDescription className="text-xs">
                      {quiz.description}
                    </CardDescription>
                  )}
                </div>

                <div className="flex items-center gap-3 text-xs">
                  <div className="rounded-lg bg-[#F8FAFC] px-3 py-1.5 text-right">
                    <p className="text-[#64748B]">Avg Score</p>
                    <p className="font-bold text-[#171717]">
                      {quiz.avg_score_pct !== null ? `${quiz.avg_score_pct}%` : "—"}
                    </p>
                  </div>
                  {!ctx.can_manage && (
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => {
                        void submitBusinessQuiz(quiz.id, { score_pct: 100 })
                          .then((att) => {
                            setFeedback(
                              `Submitted "${quiz.title}" (${att.score_pct}%).`
                            );
                            return loadData();
                          })
                          .catch((err) =>
                            setErrorMsg(
                              err instanceof Error
                                ? err.message
                                : "Failed to submit quiz."
                            )
                          );
                      }}
                    >
                      <FileCheck2 className="size-3.5" />
                      <span>Complete Quiz</span>
                    </Button>
                  )}
                  {ctx.can_manage && (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => void deleteBusinessQuiz(quiz.id).then(loadData)}
                    >
                      <Trash2 className="size-3.5 text-red-600" />
                    </Button>
                  )}
                </div>
              </CardHeader>

              <CardContent>
                {quiz.attempts.length === 0 ? (
                  <p className="text-xs text-[#64748B]">
                    No employee quiz attempts recorded yet.
                  </p>
                ) : (
                  <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                    <p className="text-xs font-semibold text-[#171717]">
                      Employee Attempts ({quiz.attempts.length})
                    </p>
                    {quiz.attempts.map((att) => (
                      <div
                        key={att.id}
                        className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-[#171717]">
                            {att.employee_name || att.employee_email}
                          </span>
                          <span className="ml-2 text-[#64748B]">{att.status}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          {att.score_pct !== null && (
                            <span className="font-bold text-[#171717]">
                              {att.score_pct}%
                            </span>
                          )}
                          {att.status === "completed" &&
                            (att.passed ? (
                              <Badge variant="success" className="gap-1">
                                <CheckCircle2 className="size-3" /> Passed
                              </Badge>
                            ) : (
                              <Badge variant="error" className="gap-1">
                                <XCircle className="size-3" /> Failed
                              </Badge>
                            ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
