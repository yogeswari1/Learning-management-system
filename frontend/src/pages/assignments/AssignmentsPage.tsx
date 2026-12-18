import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Eye,
  FileEdit,
  Plus,
  Trash2,
} from "lucide-react";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar, type FilterTabOption } from "@/components/shared/FilterToolbar";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/useAuth";
import {
  createDemoAssignment,
  deleteDemoAssignment,
  gradeDemoSubmission,
  updateDemoAssignment,
  useDemoPlatformStore,
  type DemoAssignment,
  type DemoAssignmentStatus,
  type DemoAssignmentSubmission,
} from "@/data/demoPlatformStore";
import { formatCount, formatShortDate } from "@/lib/formatters";

type StatusTab = "all" | DemoAssignmentStatus;

const PAGE_SIZE = 8;

const STATUS_TABS: readonly FilterTabOption<StatusTab>[] = [
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
  { value: "closed", label: "Closed" },
];

const ASSIGNMENT_STATUS_META: Record<
  DemoAssignmentStatus,
  { label: string; variant: "success" | "secondary" | "warning" }
> = {
  published: { label: "Published", variant: "success" },
  draft: { label: "Draft", variant: "secondary" },
  closed: { label: "Closed", variant: "warning" },
};

interface AssignmentFormState {
  title: string;
  courseId: string;
  dueDate: string;
  maxMarks: string;
  status: DemoAssignmentStatus;
  description: string;
  instructions: string;
}

function buildEmptyForm(defaultCourseId = ""): AssignmentFormState {
  return {
    title: "",
    courseId: defaultCourseId,
    dueDate: "2027-01-15",
    maxMarks: "100",
    status: "published",
    description: "",
    instructions: "",
  };
}

/** Super Admin Assignments Management & Submission Evaluation Page. */
export function AssignmentsPage() {
  const { user } = useAuth();
  const { assignments, submissions, courses: storeCourses } =
    useDemoPlatformStore();

  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusTab>("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] =
    useState<DemoAssignment | null>(null);
  const [formState, setFormState] = useState<AssignmentFormState>(() =>
    buildEmptyForm(storeCourses[0]?.id ?? "")
  );
  const [formError, setFormError] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<DemoAssignment | null>(null);
  const [inspectedAssignmentId, setInspectedAssignmentId] = useState<
    string | null
  >(null);

  const [activeSubmission, setActiveSubmission] =
    useState<DemoAssignmentSubmission | null>(null);
  const [gradeMarks, setGradeMarks] = useState("");
  const [gradeFeedback, setGradeFeedback] = useState("");
  const [gradeError, setGradeError] = useState("");

  const courseOptions = useMemo(
    () =>
      storeCourses.map((c) => ({
        id: c.id,
        title: c.title,
      })),
    [storeCourses]
  );

  const filteredAssignments = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return assignments.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (courseFilter !== "all" && item.courseId !== courseFilter) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.courseTitle.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [assignments, courseFilter, searchInput, statusFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredAssignments.length / PAGE_SIZE)
  );
  const currentPage = Math.min(page, totalPages);
  const pagedAssignments = filteredAssignments.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const publishedCount = assignments.filter(
    (a) => a.status === "published"
  ).length;
  const pendingSubmissions = submissions.filter(
    (s) => s.status === "pending_review"
  ).length;
  const gradedSubmissions = submissions.filter(
    (s) => s.status === "graded"
  ).length;

  const kpis: KpiMetricItem[] = [
    {
      id: "asg-total",
      label: "Total Assignments",
      value: formatCount(assignments.length) ?? "--",
      caption: "Across published & draft courses",
      icon: ClipboardList,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "asg-published",
      label: "Published",
      value: formatCount(publishedCount) ?? "--",
      caption: "Visible to enrolled learners",
      icon: CheckCircle2,
      isAvailable: true,
      tone: "success",
    },
    {
      id: "asg-pending",
      label: "Pending Review",
      value: formatCount(pendingSubmissions) ?? "--",
      caption: "Awaiting marks & feedback",
      icon: Clock,
      isAvailable: true,
      tone: "warning",
    },
    {
      id: "asg-graded",
      label: "Evaluated",
      value: formatCount(gradedSubmissions) ?? "--",
      caption: "Completed evaluations",
      icon: ClipboardCheck,
      isAvailable: true,
      tone: "brand",
    },
  ];

  const inspectedAssignment = useMemo(
    () => assignments.find((a) => a.id === inspectedAssignmentId) ?? null,
    [assignments, inspectedAssignmentId]
  );

  const inspectedSubmissions = useMemo(
    () =>
      inspectedAssignment
        ? submissions.filter((s) => s.assignmentId === inspectedAssignment.id)
        : [],
    [inspectedAssignment, submissions]
  );

  const openCreateModal = () => {
    setEditingAssignment(null);
    setFormState(buildEmptyForm(storeCourses[0]?.id ?? ""));
    setFormError("");
    setFormOpen(true);
  };

  const openEditModal = (assignment: DemoAssignment) => {
    setEditingAssignment(assignment);
    setFormState({
      title: assignment.title,
      courseId: assignment.courseId,
      dueDate: assignment.dueDate,
      maxMarks: String(assignment.maxMarks),
      status: assignment.status,
      description: assignment.description,
      instructions: assignment.instructions,
    });
    setFormError("");
    setFormOpen(true);
  };

  const handleSaveForm = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = formState.title.trim();
    const numericMarks = Number(formState.maxMarks);
    if (!trimmedTitle) {
      setFormError("Assignment title is required.");
      return;
    }
    if (!Number.isFinite(numericMarks) || numericMarks <= 0) {
      setFormError("Max marks must be greater than zero.");
      return;
    }
    const chosenCourse =
      courseOptions.find((c) => c.id === formState.courseId) ?? courseOptions[0];
    if (!chosenCourse) {
      setFormError("Select a course for this assignment.");
      return;
    }

    if (editingAssignment) {
      updateDemoAssignment(
        editingAssignment.id,
        {
          title: trimmedTitle,
          courseId: chosenCourse.id,
          courseTitle: chosenCourse.title,
          dueDate: formState.dueDate || "2027-01-15",
          maxMarks: Math.round(numericMarks),
          status: formState.status,
          description: formState.description.trim(),
          instructions: formState.instructions.trim(),
        },
        user?.email
      );
    } else {
      createDemoAssignment({
        title: trimmedTitle,
        courseId: chosenCourse.id,
        courseTitle: chosenCourse.title,
        dueDate: formState.dueDate || "2027-01-15",
        maxMarks: Math.round(numericMarks),
        status: formState.status,
        description:
          formState.description.trim() ||
          "Complete the structured practical deliverable and submit your summary.",
        instructions:
          formState.instructions.trim() ||
          "Attach supporting documentation or repository notes.",
        actorEmail: user?.email,
      });
    }

    setFormOpen(false);
    setEditingAssignment(null);
  };

  const openEvaluationForm = (submission: DemoAssignmentSubmission) => {
    setActiveSubmission(submission);
    setGradeMarks(
      submission.marks !== null ? String(submission.marks) : "85"
    );
    setGradeFeedback(submission.feedback || "");
    setGradeError("");
  };

  const handleSaveEvaluation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSubmission || !inspectedAssignment) return;
    const numeric = Number(gradeMarks);
    if (
      !Number.isFinite(numeric) ||
      numeric < 0 ||
      numeric > inspectedAssignment.maxMarks
    ) {
      setGradeError(
        `Enter marks between 0 and ${inspectedAssignment.maxMarks}.`
      );
      return;
    }
    gradeDemoSubmission({
      submissionId: activeSubmission.id,
      marks: Math.round(numeric),
      feedback: gradeFeedback.trim(),
      actorEmail: user?.email,
    });
    setActiveSubmission(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Assessments & Coursework"
        title="Assignments"
        description="Create course assignments, manage submission deadlines, and evaluate learner deliverables with marks and feedback."
        actions={
          <Button type="button" size="sm" onClick={openCreateModal}>
            <Plus className="size-4" />
            <span>Create Assignment</span>
          </Button>
        }
      />

      <KpiCardGrid
        items={kpis}
        ariaLabel="Assignments summary metrics"
        showInlineBadges={false}
      />

      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder="Search assignment title or course..."
        searchAriaLabel="Search assignments"
        clearAriaLabel="Clear assignment search"
        tabs={STATUS_TABS}
        activeTab={statusFilter}
        onTabChange={(next) => {
          setStatusFilter(next);
          setPage(1);
        }}
        tabsAriaLabel="Assignment status filter"
        extraControls={
          <div className="w-full sm:w-64">
            <Select
              aria-label="Filter assignments by course"
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Courses</option>
              {courseOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      <DataTableShell
        title="Assignment Directory"
        description={`${filteredAssignments.length} assignments matching active filters`}
        page={currentPage}
        totalPages={totalPages}
        totalCount={filteredAssignments.length}
        itemLabelSingular="assignment"
        itemLabelPlural="assignments"
        hasPrevious={currentPage > 1}
        hasNext={currentPage < totalPages}
        onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setPage((p) => Math.min(totalPages, p + 1))}
      >
        <table className="w-full text-left text-sm">
          <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:table-header-group">
            <tr>
              <th className="px-5 py-3">Assignment Title</th>
              <th className="px-4 py-3">Course</th>
              <th className="px-4 py-3">Due Date</th>
              <th className="px-4 py-3">Max Marks</th>
              <th className="px-4 py-3">Submissions</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="block space-y-3 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
            {pagedAssignments.length === 0 ? (
              <tr className="block lg:table-row">
                <td
                  colSpan={7}
                  className="block px-5 py-12 text-center text-sm text-[#64748B] lg:table-cell"
                >
                  No assignments match your current filters.
                </td>
              </tr>
            ) : (
              pagedAssignments.map((item) => {
                const statusMeta = ASSIGNMENT_STATUS_META[item.status];
                const itemSubs = submissions.filter(
                  (s) => s.assignmentId === item.id
                );
                const pendingCount = itemSubs.filter(
                  (s) => s.status === "pending_review"
                ).length;

                return (
                  <tr
                    key={item.id}
                    className="block rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-2xs lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none lg:hover:bg-[#F8FAFC]/80"
                  >
                    <td className="block pb-2 lg:table-cell lg:px-5 lg:py-3.5">
                      <div className="flex items-start justify-between gap-2 lg:block">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#171717]">
                            {item.title}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-xs text-[#64748B]">
                            {item.description}
                          </p>
                        </div>
                        <Badge
                          variant={statusMeta.variant}
                          className="shrink-0 lg:hidden"
                        >
                          {statusMeta.label}
                        </Badge>
                      </div>
                    </td>
                    <td className="block py-1 text-xs font-medium text-[#171717] lg:table-cell lg:px-4 lg:py-3.5">
                      <span className="mr-1.5 text-[#64748B] lg:hidden">
                        Course:
                      </span>
                      {item.courseTitle}
                    </td>
                    <td className="block py-1 text-xs text-[#64748B] tabular-nums lg:table-cell lg:px-4 lg:py-3.5">
                      <span className="mr-1.5 lg:hidden">Due:</span>
                      {formatShortDate(item.dueDate)}
                    </td>
                    <td className="block py-1 text-xs font-semibold text-[#171717] tabular-nums lg:table-cell lg:px-4 lg:py-3.5">
                      <span className="mr-1.5 font-normal text-[#64748B] lg:hidden">
                        Max Marks:
                      </span>
                      {item.maxMarks} pts
                    </td>
                    <td className="block py-1 text-xs lg:table-cell lg:px-4 lg:py-3.5">
                      <span className="mr-1.5 text-[#64748B] lg:hidden">
                        Submissions:
                      </span>
                      <span className="font-semibold text-[#171717] tabular-nums">
                        {itemSubs.length} total
                      </span>
                      {pendingCount > 0 && (
                        <span className="ml-1.5 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-700">
                          {pendingCount} pending
                        </span>
                      )}
                    </td>
                    <td className="hidden lg:table-cell lg:px-4 lg:py-3.5">
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>
                    </td>
                    <td className="block pt-3 lg:table-cell lg:px-5 lg:py-3.5">
                      <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-[#E2E8F0] pt-3 lg:flex-nowrap lg:border-0 lg:pt-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => {
                            setInspectedAssignmentId(item.id);
                            setActiveSubmission(null);
                          }}
                        >
                          <Eye className="size-3.5" />
                          <span>Submissions</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          aria-label={`Edit ${item.title}`}
                          onClick={() => openEditModal(item)}
                        >
                          <FileEdit className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          aria-label={`Delete ${item.title}`}
                          onClick={() => setDeleteTarget(item)}
                        >
                          <Trash2 className="size-3.5 text-[#DC2626]" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </DataTableShell>

      {/* Create / Edit Assignment Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingAssignment ? "Edit Assignment" : "Create Assignment"}
        subtitle="Configure coursework deliverable requirements and grading scale."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" form="assignment-form" size="sm">
              {editingAssignment ? "Save Changes" : "Create Assignment"}
            </Button>
          </>
        }
      >
        <form id="assignment-form" onSubmit={handleSaveForm} className="space-y-4">
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-[#DC2626]">
              {formError}
            </div>
          )}

          <div className="space-y-1.5">
            <label
              htmlFor="asg-title"
              className="text-xs font-semibold text-[#171717]"
            >
              Assignment Title *
            </label>
            <Input
              id="asg-title"
              value={formState.title}
              onChange={(e) =>
                setFormState((s) => ({ ...s, title: e.target.value }))
              }
              placeholder="e.g. REST API Pagination & Filtering Lab"
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="asg-course"
                className="text-xs font-semibold text-[#171717]"
              >
                Course *
              </label>
              <Select
                id="asg-course"
                value={formState.courseId}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, courseId: e.target.value }))
                }
              >
                {courseOptions.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="asg-status"
                className="text-xs font-semibold text-[#171717]"
              >
                Status
              </label>
              <Select
                id="asg-status"
                value={formState.status}
                onChange={(e) =>
                  setFormState((s) => ({
                    ...s,
                    status: e.target.value as DemoAssignmentStatus,
                  }))
                }
              >
                <option value="published">Published</option>
                <option value="draft">Draft</option>
                <option value="closed">Closed</option>
              </Select>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="asg-due"
                className="text-xs font-semibold text-[#171717]"
              >
                Due Date
              </label>
              <Input
                id="asg-due"
                type="date"
                value={formState.dueDate}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, dueDate: e.target.value }))
                }
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="asg-marks"
                className="text-xs font-semibold text-[#171717]"
              >
                Max Marks
              </label>
              <Input
                id="asg-marks"
                type="number"
                min={1}
                max={1000}
                value={formState.maxMarks}
                onChange={(e) =>
                  setFormState((s) => ({ ...s, maxMarks: e.target.value }))
                }
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="asg-desc"
              className="text-xs font-semibold text-[#171717]"
            >
              Description
            </label>
            <Textarea
              id="asg-desc"
              rows={2}
              value={formState.description}
              onChange={(e) =>
                setFormState((s) => ({ ...s, description: e.target.value }))
              }
              placeholder="Summarize the expected deliverable..."
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="asg-inst"
              className="text-xs font-semibold text-[#171717]"
            >
              Submission Instructions
            </label>
            <Textarea
              id="asg-inst"
              rows={2}
              value={formState.instructions}
              onChange={(e) =>
                setFormState((s) => ({ ...s, instructions: e.target.value }))
              }
              placeholder="Specify file formats, evaluation criteria, or checklist items..."
            />
          </div>
        </form>
      </Modal>

      {/* Submissions & Evaluation Drawer */}
      <SlideOverDrawer
        open={Boolean(inspectedAssignment)}
        onClose={() => {
          setInspectedAssignmentId(null);
          setActiveSubmission(null);
        }}
        title={
          inspectedAssignment
            ? `Submissions · ${inspectedAssignment.title}`
            : "Submissions"
        }
        subtitle={
          inspectedAssignment
            ? `${inspectedAssignment.courseTitle} · Max ${inspectedAssignment.maxMarks} pts`
            : undefined
        }
      >
        {inspectedAssignment && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs text-[#64748B]">
              <p className="font-semibold text-[#171717]">Instructions</p>
              <p className="mt-1 leading-relaxed">
                {inspectedAssignment.instructions}
              </p>
            </div>

            {activeSubmission && (
              <form
                onSubmit={handleSaveEvaluation}
                className="space-y-3 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/60 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-[#171717]">
                    Evaluate: {activeSubmission.learnerName}
                  </p>
                  <Button
                    type="button"
                    variant="ghost"
                    size="xs"
                    onClick={() => setActiveSubmission(null)}
                  >
                    Close
                  </Button>
                </div>

                {gradeError && (
                  <p className="text-xs font-medium text-[#DC2626]">
                    {gradeError}
                  </p>
                )}

                <div className="space-y-1">
                  <label
                    htmlFor="eval-marks"
                    className="text-xs font-semibold text-[#171717]"
                  >
                    Marks (out of {inspectedAssignment.maxMarks})
                  </label>
                  <Input
                    id="eval-marks"
                    type="number"
                    min={0}
                    max={inspectedAssignment.maxMarks}
                    value={gradeMarks}
                    onChange={(e) => setGradeMarks(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="eval-feedback"
                    className="text-xs font-semibold text-[#171717]"
                  >
                    Feedback
                  </label>
                  <Textarea
                    id="eval-feedback"
                    rows={3}
                    value={gradeFeedback}
                    onChange={(e) => setGradeFeedback(e.target.value)}
                    placeholder="Provide constructive review comments..."
                  />
                </div>

                <Button type="submit" size="sm" className="w-full">
                  Save Evaluation
                </Button>
              </form>
            )}

            {inspectedSubmissions.length === 0 ? (
              <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-white p-6 text-center text-xs text-[#64748B]">
                No learner submissions recorded for this assignment yet.
              </div>
            ) : (
              <div className="space-y-3">
                {inspectedSubmissions.map((sub) => (
                  <div
                    key={sub.id}
                    className="space-y-2.5 rounded-xl border border-[#E2E8F0] bg-white p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-[#171717]">
                          {sub.learnerName}
                        </p>
                        <p className="text-[11px] text-[#64748B]">
                          {sub.learnerEmail} · {sub.submittedAt}
                        </p>
                      </div>
                      <Badge
                        variant={
                          sub.status === "graded" ? "success" : "warning"
                        }
                      >
                        {sub.status === "graded"
                          ? `Graded: ${sub.marks}/${inspectedAssignment.maxMarks}`
                          : "Pending Review"}
                      </Badge>
                    </div>

                    <p className="text-xs leading-relaxed text-[#171717]">
                      {sub.submissionText}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-2.5 text-xs">
                      <span className="font-medium text-[#64748B]">
                        Attachment: {sub.attachmentName}
                      </span>
                      <Button
                        type="button"
                        size="xs"
                        variant={sub.status === "graded" ? "outline" : "default"}
                        onClick={() => openEvaluationForm(sub)}
                      >
                        {sub.status === "graded" ? "Update Grade" : "Evaluate"}
                      </Button>
                    </div>

                    {sub.feedback && (
                      <div className="rounded-lg bg-[#F8FAFC] p-2.5 text-[11px] text-[#64748B]">
                        <span className="font-semibold text-[#171717]">
                          Feedback:{" "}
                        </span>
                        {sub.feedback}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </SlideOverDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteDemoAssignment(deleteTarget.id, user?.email);
          }
          setDeleteTarget(null);
        }}
        title="Delete Assignment"
        description={
          deleteTarget
            ? `Remove "${deleteTarget.title}" and its associated demo submissions?`
            : "Remove assignment?"
        }
        confirmLabel="Delete Assignment"
        tone="destructive"
      />
    </div>
  );
}
