import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  Send,
  Trash2,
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
  createBusinessAssignment,
  deleteBusinessAssignment,
  fetchBusinessAssignments,
  fetchBusinessCourses,
  fetchOrganizationMembers,
  fetchTeams,
  gradeBusinessAssignmentSubmission,
  submitBusinessAssignment,
  type BusinessCourseSummary,
  type BusinessEmployeeAssignmentRecord,
  type BusinessEmployeeAssignmentSubmissionRecord,
  type OrganizationMemberRecord,
  type TeamRecord,
  type WorkspaceContextResponse,
} from "@/lib/business-api";

export function BusinessAssignmentsPage() {
  const ctx = useOutletContext<WorkspaceContextResponse>();

  const [assignments, setAssignments] = useState<BusinessEmployeeAssignmentRecord[]>([]);
  const [courses, setCourses] = useState<BusinessCourseSummary[]>([]);
  const [members, setMembers] = useState<OrganizationMemberRecord[]>([]);
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Filters
  const [search, setSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [employeeFilter, setEmployeeFilter] = useState("all");
  const [teamFilter, setTeamFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Create Assignment
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newCourse, setNewCourse] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newInstructions, setNewInstructions] = useState("");
  const [newMaxMarks, setNewMaxMarks] = useState("100");
  const [newDueDate, setNewDueDate] = useState("");
  const [targetType, setTargetType] = useState<"employee" | "team">("employee");
  const [assigneeUser, setAssigneeUser] = useState("");
  const [assigneeTeam, setAssigneeTeam] = useState("");
  const [creating, setCreating] = useState(false);

  // Grade Submission
  const [gradingSubmission, setGradingSubmission] =
    useState<BusinessEmployeeAssignmentSubmissionRecord | null>(null);
  const [gradeScore, setGradeScore] = useState("");
  const [gradeFeedback, setGradeFeedback] = useState("");
  const [grading, setGrading] = useState(false);

  // Employee Submit Work
  const [submitTarget, setSubmitTarget] =
    useState<BusinessEmployeeAssignmentRecord | null>(null);
  const [submissionText, setSubmissionText] = useState("");
  const [attachmentUrl, setAttachmentUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [assignList, courseList] = await Promise.all([
        fetchBusinessAssignments({
          search,
          course: courseFilter,
          employee: employeeFilter,
          team: teamFilter,
          status: statusFilter,
        }),
        fetchBusinessCourses(),
      ]);
      setAssignments(assignList);
      setCourses(courseList);

      if (ctx.can_manage) {
        const [mList, tList] = await Promise.all([
          fetchOrganizationMembers(),
          fetchTeams(),
        ]);
        setMembers(mList);
        setTeams(tList);
      }
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to load organization assignments."
      );
    } finally {
      setLoading(false);
    }
  }, [courseFilter, ctx.can_manage, employeeFilter, search, statusFilter, teamFilter]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const kpis = useMemo(() => {
    const total = assignments.length;
    const pending = assignments.filter((a) => a.overall_status === "pending").length;
    const submitted = assignments.filter((a) => a.overall_status === "submitted").length;
    const overdue = assignments.filter((a) => a.overall_status === "overdue").length;
    const graded = assignments.filter((a) => a.overall_status === "graded").length;
    return { total, pending, submitted, overdue, graded };
  }, [assignments]);

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    setCreating(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await createBusinessAssignment({
        course: newCourse,
        assignee_user: targetType === "employee" ? assigneeUser || null : null,
        assignee_team: targetType === "team" ? assigneeTeam || null : null,
        title: newTitle.trim(),
        description: newDescription.trim(),
        instructions: newInstructions.trim(),
        max_marks: Number(newMaxMarks) || 100,
        due_date: newDueDate || null,
      });
      setFeedback(`Assignment "${newTitle.trim()}" created and distributed.`);
      setShowCreateForm(false);
      setNewTitle("");
      setNewDescription("");
      setNewInstructions("");
      setNewDueDate("");
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to create assignment.");
    } finally {
      setCreating(false);
    }
  };

  const handleGrade = async (e: FormEvent) => {
    e.preventDefault();
    if (!gradingSubmission) return;
    setGrading(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await gradeBusinessAssignmentSubmission(gradingSubmission.id, {
        score: Number(gradeScore),
        feedback: gradeFeedback.trim(),
      });
      setFeedback(
        `Graded ${gradingSubmission.employee_name || gradingSubmission.employee_email}'s submission.`
      );
      setGradingSubmission(null);
      setGradeScore("");
      setGradeFeedback("");
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to grade submission.");
    } finally {
      setGrading(false);
    }
  };

  const handleEmployeeSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!submitTarget) return;
    setSubmitting(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await submitBusinessAssignment(submitTarget.id, {
        submission_text: submissionText.trim(),
        attachment_url: attachmentUrl.trim(),
      });
      setFeedback(`Submitted "${submitTarget.title}" successfully.`);
      setSubmitTarget(null);
      setSubmissionText("");
      setAttachmentUrl("");
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to submit assignment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX Business · Employee Learning"
        title="Organization Assignments"
        description={
          ctx.can_manage
            ? "Distribute coursework assignments to employees or teams, inspect submissions, and track grading across your organization."
            : "View your assigned coursework tasks, deadlines, and feedback."
        }
        actions={
          ctx.can_manage ? (
            <Button
              type="button"
              size="sm"
              onClick={() => setShowCreateForm((v) => !v)}
            >
              <Plus className="size-4" />
              <span>{showCreateForm ? "Close Form" : "Create Assignment"}</span>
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

      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <Card className="border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Total Assignments</p>
          <p className="mt-1 text-2xl font-bold text-[#171717]">{kpis.total}</p>
        </Card>
        <Card className="border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Pending</p>
          <p className="mt-1 text-2xl font-bold text-amber-600">{kpis.pending}</p>
        </Card>
        <Card className="border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Submitted</p>
          <p className="mt-1 text-2xl font-bold text-[#6D28D9]">{kpis.submitted}</p>
        </Card>
        <Card className="border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Overdue</p>
          <p className="mt-1 text-2xl font-bold text-red-600">{kpis.overdue}</p>
        </Card>
        <Card className="border-[#E2E8F0] bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Graded</p>
          <p className="mt-1 text-2xl font-bold text-[#16A34A]">{kpis.graded}</p>
        </Card>
      </div>

      {/* Create Assignment Form */}
      {showCreateForm && ctx.can_manage && (
        <Card className="border-[#6D28D9] bg-white">
          <CardHeader>
            <CardTitle className="text-base">Create & Distribute Assignment</CardTitle>
            <CardDescription>
              Assign coursework to an individual employee or an entire team.
            </CardDescription>
          </CardHeader>
          <form onSubmit={(e) => void handleCreate(e)}>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="ba-title">Assignment Title</Label>
                  <Input
                    id="ba-title"
                    required
                    value={newTitle}
                    onChange={(e) => setNewTitle(e.target.value)}
                    placeholder="e.g., Build REST API Service"
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ba-course">Course</Label>
                  <Select
                    id="ba-course"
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
                <div className="space-y-1">
                  <Label htmlFor="ba-marks">Max Marks</Label>
                  <Input
                    id="ba-marks"
                    type="number"
                    min={1}
                    max={1000}
                    value={newMaxMarks}
                    onChange={(e) => setNewMaxMarks(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="ba-target-type">Assign To</Label>
                  <Select
                    id="ba-target-type"
                    value={targetType}
                    onChange={(e) =>
                      setTargetType(e.target.value as "employee" | "team")
                    }
                  >
                    <option value="employee">Individual Employee</option>
                    <option value="team">Entire Team</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ba-target">
                    {targetType === "employee" ? "Employee" : "Team"}
                  </Label>
                  {targetType === "employee" ? (
                    <Select
                      id="ba-target"
                      required
                      value={assigneeUser}
                      onChange={(e) => setAssigneeUser(e.target.value)}
                    >
                      <option value="">Select employee...</option>
                      {members.map((m) => (
                        <option key={m.user} value={m.user}>
                          {m.full_name || m.email}
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Select
                      id="ba-target"
                      required
                      value={assigneeTeam}
                      onChange={(e) => setAssigneeTeam(e.target.value)}
                    >
                      <option value="">Select team...</option>
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.member_count} members)
                        </option>
                      ))}
                    </Select>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ba-due">Due Date</Label>
                  <Input
                    id="ba-due"
                    type="date"
                    value={newDueDate}
                    onChange={(e) => setNewDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label htmlFor="ba-desc">Description</Label>
                  <Textarea
                    id="ba-desc"
                    rows={2}
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Brief overview of the assignment..."
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="ba-inst">Instructions</Label>
                  <Textarea
                    id="ba-inst"
                    rows={2}
                    value={newInstructions}
                    onChange={(e) => setNewInstructions(e.target.value)}
                    placeholder="Step-by-step deliverables..."
                  />
                </div>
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
                    <Send className="size-3.5" />
                  )}
                  <span>Distribute Assignment</span>
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      {/* Filter Toolbar */}
      <Card className="border-[#E2E8F0] bg-white">
        <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <div className="relative lg:col-span-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search assignments..."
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
          {ctx.can_manage && (
            <Select
              aria-label="Filter by team"
              value={teamFilter}
              onChange={(e) => setTeamFilter(e.target.value)}
            >
              <option value="all">All Teams</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          )}
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
          >
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="submitted">Submitted</option>
            <option value="overdue">Overdue</option>
            <option value="graded">Graded</option>
          </Select>
        </CardContent>
      </Card>

      {/* Grade Submission Panel */}
      {gradingSubmission && ctx.can_manage && (
        <Card className="border-[#6D28D9] bg-white">
          <CardHeader>
            <CardTitle className="text-base">
              Review & Grade: {gradingSubmission.assignment_title}
            </CardTitle>
            <CardDescription>
              Submitted by{" "}
              {gradingSubmission.employee_name || gradingSubmission.employee_email}
            </CardDescription>
          </CardHeader>
          <form onSubmit={(e) => void handleGrade(e)}>
            <CardContent className="space-y-4">
              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs">
                <p className="font-semibold text-[#171717]">Submitted Work</p>
                <p className="mt-1 whitespace-pre-line text-[#475569]">
                  {gradingSubmission.submission_text || "No text provided."}
                </p>
                {gradingSubmission.attachment_url && (
                  <a
                    href={gradingSubmission.attachment_url}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-2 inline-flex items-center gap-1 font-medium text-[#6D28D9] hover:underline"
                  >
                    <ExternalLink className="size-3.5" />
                    <span>View Attachment</span>
                  </a>
                )}
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="grade-score">
                    Score (out of {gradingSubmission.max_marks})
                  </Label>
                  <Input
                    id="grade-score"
                    type="number"
                    required
                    min={0}
                    max={gradingSubmission.max_marks}
                    value={gradeScore}
                    onChange={(e) => setGradeScore(e.target.value)}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="grade-feedback">Feedback</Label>
                  <Input
                    id="grade-feedback"
                    value={gradeFeedback}
                    onChange={(e) => setGradeFeedback(e.target.value)}
                    placeholder="Constructive feedback for the employee..."
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setGradingSubmission(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={grading}>
                  {grading ? <Loader2 className="animate-spin" /> : <CheckCircle2 className="size-3.5" />}
                  <span>Save Grade</span>
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      {/* Employee Submit Work Panel */}
      {submitTarget && (
        <Card className="border-[#6D28D9] bg-white">
          <CardHeader>
            <CardTitle className="text-base">Submit: {submitTarget.title}</CardTitle>
            <CardDescription>{submitTarget.course_title}</CardDescription>
          </CardHeader>
          <form onSubmit={(e) => void handleEmployeeSubmit(e)}>
            <CardContent className="space-y-4">
              <div className="space-y-1">
                <Label htmlFor="emp-sub-text">Submission Summary / Answer</Label>
                <Textarea
                  id="emp-sub-text"
                  rows={3}
                  required
                  value={submissionText}
                  onChange={(e) => setSubmissionText(e.target.value)}
                  placeholder="Describe your completed work..."
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="emp-sub-url">Attachment URL (Optional)</Label>
                <Input
                  id="emp-sub-url"
                  type="url"
                  value={attachmentUrl}
                  onChange={(e) => setAttachmentUrl(e.target.value)}
                  placeholder="https://github.com/..."
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSubmitTarget(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={submitting}>
                  {submitting ? <Loader2 className="animate-spin" /> : <Send className="size-3.5" />}
                  <span>Submit Work</span>
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      {/* Assignments List */}
      {loading ? (
        <PanelSkeleton cards={3} label="Loading organization assignments..." />
      ) : assignments.length === 0 ? (
        <Card className="border-[#E2E8F0] bg-white p-8 text-center text-xs text-[#64748B]">
          No assignments found matching your filters.
        </Card>
      ) : (
        <div className="space-y-4">
          {assignments.map((item) => (
            <Card key={item.id} className="border-[#E2E8F0] bg-white">
              <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="brand">{item.course_title}</Badge>
                    <Badge
                      variant={
                        item.overall_status === "graded"
                          ? "success"
                          : item.overall_status === "overdue"
                            ? "error"
                            : item.overall_status === "submitted"
                              ? "brand"
                              : "warning"
                      }
                      className="capitalize"
                    >
                      {item.overall_status}
                    </Badge>
                    {item.due_date && (
                      <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                        {item.is_overdue ? (
                          <AlertTriangle className="size-3.5 text-red-600" />
                        ) : (
                          <Clock className="size-3.5" />
                        )}
                        Due: {item.due_date}
                      </span>
                    )}
                  </div>
                  <CardTitle className="text-base">{item.title}</CardTitle>
                  <CardDescription className="text-xs">
                    Assigned to:{" "}
                    <strong>
                      {item.assignee_email
                        ? item.assignee_name || item.assignee_email
                        : `Team: ${item.team_name}`}
                    </strong>{" "}
                    · Max Marks: {item.max_marks}
                  </CardDescription>
                </div>

                <div className="flex items-center gap-2">
                  {!ctx.can_manage && (
                    <Button
                      type="button"
                      size="xs"
                      onClick={() => setSubmitTarget(item)}
                    >
                      <ClipboardList className="size-3.5" />
                      <span>Submit Work</span>
                    </Button>
                  )}
                  {ctx.can_manage && (
                    <Button
                      type="button"
                      size="xs"
                      variant="ghost"
                      onClick={() => void deleteBusinessAssignment(item.id).then(loadData)}
                    >
                      <Trash2 className="size-3.5 text-red-600" />
                    </Button>
                  )}
                </div>
              </CardHeader>

              <CardContent className="space-y-3">
                {item.description && (
                  <p className="text-xs text-[#475569]">{item.description}</p>
                )}
                {item.submissions.length > 0 && (
                  <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                    <p className="text-xs font-semibold text-[#171717]">
                      Employee Submissions ({item.submissions.length})
                    </p>
                    {item.submissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="flex flex-col justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs sm:flex-row sm:items-center"
                      >
                        <div className="space-y-0.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-[#171717]">
                              {sub.employee_name || sub.employee_email}
                            </span>
                            <Badge
                              variant={
                                sub.status === "graded"
                                  ? "success"
                                  : sub.status === "submitted"
                                    ? "brand"
                                    : "warning"
                              }
                            >
                              {sub.status}
                            </Badge>
                            {sub.score !== null && (
                              <span className="font-bold text-[#16A34A]">
                                {sub.score} / {sub.max_marks}
                              </span>
                            )}
                          </div>
                          {sub.feedback && (
                            <p className="text-[#64748B]">Feedback: {sub.feedback}</p>
                          )}
                        </div>
                        {ctx.can_manage && (
                          <Button
                            type="button"
                            size="xs"
                            variant="outline"
                            onClick={() => {
                              setGradingSubmission(sub);
                              setGradeScore(sub.score !== null ? String(sub.score) : "");
                              setGradeFeedback(sub.feedback || "");
                            }}
                          >
                            {sub.status === "graded" ? "Update Grade" : "Review & Grade"}
                          </Button>
                        )}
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
