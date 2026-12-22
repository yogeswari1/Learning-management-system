import { useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCheck,
  ClipboardList,
  Clock,
  Eye,
  Upload,
} from "lucide-react";

import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar, type FilterTabOption } from "@/components/shared/FilterToolbar";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/useAuth";
import {
  submitDemoAssignmentWork,
  useDemoPlatformStore,
  type DemoAssignment,
  type DemoAssignmentSubmission,
} from "@/data/demoPlatformStore";
import { formatCount, formatShortDate } from "@/lib/formatters";

type LearnerAssignmentTab = "all" | "pending" | "submitted" | "graded";

const STATUS_TABS: readonly FilterTabOption<LearnerAssignmentTab>[] = [
  { value: "all", label: "All" },
  { value: "pending", label: "Pending" },
  { value: "submitted", label: "Submitted" },
  { value: "graded", label: "Graded" },
];

const PAGE_SIZE = 8;

interface MergedLearnerAssignment {
  assignment: DemoAssignment;
  submission: DemoAssignmentSubmission | null;
  learnerStatus: "pending" | "submitted" | "graded";
}

/** Learner Portal Assignments Workspace matching Super Admin assignment patterns and syncing with demoPlatformStore. */
export function LearnerAssignmentsPage() {
  const { user } = useAuth();
  const { assignments, submissions } = useDemoPlatformStore();

  const learnerEmail = user?.email ?? "demo.learner@hrxlms.com";
  const learnerName = user?.full_name ?? "HRX Demo Learner";

  const [searchInput, setSearchInput] = useState("");
  const [statusTab, setStatusTab] = useState<LearnerAssignmentTab>("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [submitTarget, setSubmitTarget] = useState<DemoAssignment | null>(null);
  const [submissionText, setSubmissionText] = useState("");

  const [submitError, setSubmitError] = useState("");
const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [viewTarget, setViewTarget] = useState<MergedLearnerAssignment | null>(
    null
  );

  const visibleAssignments = useMemo(
    () => assignments.filter((a) => a.status !== "draft"),
    [assignments]
  );

  const mergedRows = useMemo<MergedLearnerAssignment[]>(() => {
    return visibleAssignments.map((assignment) => {
      const submission =
        submissions.find(
          (s) =>
            s.assignmentId === assignment.id &&
            s.learnerEmail.toLowerCase() === learnerEmail.toLowerCase()
        ) ?? null;

      let learnerStatus: "pending" | "submitted" | "graded" = "pending";
      if (submission?.status === "graded") {
        learnerStatus = "graded";
      } else if (submission) {
        learnerStatus = "submitted";
      }

      return { assignment, submission, learnerStatus };
    });
  }, [learnerEmail, submissions, visibleAssignments]);

  const courseOptions = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of mergedRows) {
      map.set(row.assignment.courseId, row.assignment.courseTitle);
    }
    return Array.from(map.entries()).map(([id, title]) => ({ id, title }));
  }, [mergedRows]);

  const filteredRows = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return mergedRows.filter((row) => {
      if (statusTab !== "all" && row.learnerStatus !== statusTab) return false;
      if (
        courseFilter !== "all" &&
        row.assignment.courseId !== courseFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        row.assignment.title.toLowerCase().includes(q) ||
        row.assignment.courseTitle.toLowerCase().includes(q)
      );
    });
  }, [courseFilter, mergedRows, searchInput, statusTab]);

  const totalPages = Math.max(1, Math.ceil(filteredRows.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedRows = filteredRows.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const pendingCount = mergedRows.filter(
    (r) => r.learnerStatus === "pending"
  ).length;
  const submittedCount = mergedRows.filter(
    (r) => r.learnerStatus === "submitted"
  ).length;
  const gradedCount = mergedRows.filter(
    (r) => r.learnerStatus === "graded"
  ).length;

  const kpis: KpiMetricItem[] = [
    {
      id: "lr-asg-total",
      label: "My Assignments",
      value: formatCount(mergedRows.length) ?? "--",
      caption: "Assigned course deliverables",
      icon: ClipboardList,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "lr-asg-pending",
      label: "Pending",
      value: formatCount(pendingCount) ?? "--",
      caption: "Awaiting your submission",
      icon: Clock,
      isAvailable: true,
      tone: "warning",
    },
    {
      id: "lr-asg-submitted",
      label: "Submitted",
      value: formatCount(submittedCount) ?? "--",
      caption: "In Super Admin review",
      icon: CheckCircle2,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "lr-asg-graded",
      label: "Graded",
      value: formatCount(gradedCount) ?? "--",
      caption: "Marks & feedback ready",
      icon: ClipboardCheck,
      isAvailable: true,
      tone: "success",
    },
  ];

  const openSubmitModal = (row: MergedLearnerAssignment) => {
    setSubmitTarget(row.assignment);
    setSubmissionText(row.submission?.submissionText ?? "");

    setSubmitError("");
    setSelectedFile(null);
  };

  const handleSubmitWork = (e: React.FormEvent) => {
    e.preventDefault();
    if (!submitTarget) return;
    const confirmed = window.confirm(
  "Are you sure you want to submit this assignment? You cannot edit it after submission."
);

if (!confirmed) return;
    if (!submissionText.trim()) {
      setSubmitError("Please summarize your completed work before submitting.");
      return;
    }
    submitDemoAssignmentWork({
      assignmentId: submitTarget.id,
      learnerEmail,
      learnerName,
      submissionText: submissionText.trim(),
      attachmentName: selectedFile?.name ?? "",
    });
    setSubmitTarget(null);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learner Portal · Coursework"
        title="Assignments"
        description="Track pending deliverables, upload coursework submissions, and review evaluator marks and feedback."
      />

      <KpiCardGrid
        items={kpis}
        ariaLabel="Learner assignments summary"
        showInlineBadges={false}
      />

      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder="Search assignment title or course..."
        searchAriaLabel="Search learner assignments"
        clearAriaLabel="Clear learner assignment search"
        tabs={STATUS_TABS}
        activeTab={statusTab}
        onTabChange={(next) => {
          setStatusTab(next);
          setPage(1);
        }}
        tabsAriaLabel="Learner assignment status filter"
        extraControls={
          <div className="w-full sm:w-64">
            <Select
              aria-label="Filter learner assignments by course"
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
        title="My Assignments"
        description={`${filteredRows.length} assignments matching active filters`}
        page={currentPage}
        totalPages={totalPages}
        totalCount={filteredRows.length}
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
              <th className="px-4 py-3">Marks</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="block space-y-3 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
            {pagedRows.length === 0 ? (
              <tr className="block lg:table-row">
                <td
                  colSpan={6}
                  className="block px-5 py-12 text-center text-sm text-[#64748B] lg:table-cell"
                >
                  No assignments match your selected filter.
                </td>
              </tr>
            ) : (
              pagedRows.map((row) => {
                const { assignment, submission, learnerStatus } = row;
                return (
                  <tr
                    key={assignment.id}
                    className="block rounded-xl border border-[#E2E8F0] bg-white p-4 shadow-2xs lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none lg:hover:bg-[#F8FAFC]/80"
                  >
                    <td className="block pb-2 lg:table-cell lg:px-5 lg:py-3.5">
                      <div className="flex items-start justify-between gap-2 lg:block">
                        <div className="min-w-0">
                          <p className="font-semibold text-[#171717]">
                            {assignment.title}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-xs text-[#64748B]">
                            {assignment.description}
                          </p>
                        </div>
                        <Badge
                          variant={
                            learnerStatus === "graded"
                              ? "success"
                              : learnerStatus === "submitted"
                                ? "brand"
                                : "warning"
                          }
                          className="shrink-0 lg:hidden"
                        >
                          {learnerStatus === "graded"
                            ? "Graded"
                            : learnerStatus === "submitted"
                              ? "Submitted"
                              : "Pending"}
                        </Badge>
                      </div>
                    </td>
                    <td className="block py-1 text-xs font-medium text-[#171717] lg:table-cell lg:px-4 lg:py-3.5">
                      <span className="mr-1.5 text-[#64748B] lg:hidden">
                        Course:
                      </span>
                      {assignment.courseTitle}
                    </td>
                    <td className="block py-1 text-xs text-[#64748B] tabular-nums lg:table-cell lg:px-4 lg:py-3.5">
                      <span className="mr-1.5 lg:hidden">Due:</span>
                      {formatShortDate(assignment.dueDate)}
                    </td>
                    <td className="block py-1 text-xs font-semibold text-[#171717] tabular-nums lg:table-cell lg:px-4 lg:py-3.5">
                      <span className="mr-1.5 font-normal text-[#64748B] lg:hidden">
                        Marks:
                      </span>
                      {submission?.status === "graded" &&
                      submission.marks !== null
                        ? `${submission.marks} / ${assignment.maxMarks}`
                        : `Max ${assignment.maxMarks} pts`}
                    </td>
                    <td className="hidden lg:table-cell lg:px-4 lg:py-3.5">
                      <Badge
                        variant={
                          learnerStatus === "graded"
                            ? "success"
                            : learnerStatus === "submitted"
                              ? "brand"
                              : "warning"
                        }
                      >
                        {learnerStatus === "graded"
                          ? "Graded"
                          : learnerStatus === "submitted"
                            ? "Submitted"
                            : "Pending"}
                      </Badge>
                    </td>
                    <td className="block pt-3 lg:table-cell lg:px-5 lg:py-3.5">
                      <div className="flex flex-wrap items-center justify-end gap-1.5 border-t border-[#E2E8F0] pt-3 lg:flex-nowrap lg:border-0 lg:pt-0">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setViewTarget(row)}
                        >
                          <Eye className="size-3.5" />
                          <span>Details</span>
                        </Button>
                        {learnerStatus === "pending" && (
                          <Button
                            type="button"
                            size="xs"
                            onClick={() => openSubmitModal(row)}
                          >
                            <Upload className="size-3.5" />
                            <span>Submit Work</span>
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </DataTableShell>

      {/* Submit Work Modal */}
      <Modal
        open={Boolean(submitTarget)}
        onClose={() => setSubmitTarget(null)}
        title={submitTarget ? `Submit: ${submitTarget.title}` : "Submit Work"}
        subtitle={submitTarget?.courseTitle}
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSubmitTarget(null)}
            >
              Cancel
            </Button>
            <Button type="submit" form="learner-submit-form" size="sm">
              Submit Assignment
            </Button>
          </>
        }
      >
        {submitTarget && (
          <form
            id="learner-submit-form"
            onSubmit={handleSubmitWork}
            className="space-y-4"
          >
            <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs text-[#64748B]">
              <p className="font-semibold text-[#171717]">Instructions</p>
              <p className="mt-1 leading-relaxed">{submitTarget.instructions}</p>
            </div>

            {submitError && (
              <p className="text-xs font-medium text-[#DC2626]">{submitError}</p>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="lr-sub-notes"
                className="text-xs font-semibold text-[#171717]"
              >
                Submission Notes / Summary *
              </label>
              <Textarea
                id="lr-sub-notes"
                rows={4}
                value={submissionText}
                onChange={(e) => setSubmissionText(e.target.value)}
                placeholder="Describe your implementation, test results, and key design choices..."
              />
            </div>
                   <div className="space-y-2">
  <label
    htmlFor="lr-sub-file"
    className="text-xs font-semibold text-[#171717]"
  >
    Attach Assignment File (Optional)
  </label>

  <Input
    id="lr-sub-file"
    type="file"
    accept=".pdf,.doc,.docx,.zip"
    onChange={(e) => {
      const file = e.target.files?.[0] ?? null;

      if (!file) {
        setSelectedFile(null);
        return;
      }
        const allowedExtensions = ["pdf", "doc", "docx", "zip"];
const fileExtension = file.name.split(".").pop()?.toLowerCase();

if (!fileExtension || !allowedExtensions.includes(fileExtension)) {
  setSubmitError("Only PDF, DOC, DOCX, and ZIP files are allowed.");
  e.target.value = "";
  setSelectedFile(null);
  return;
}
      if (file.size > 10 * 1024 * 1024) {
        setSubmitError("File size must be less than 10 MB.");
        e.target.value = "";
        setSelectedFile(null);
        return;
      }

      setSubmitError("");
      setSelectedFile(file);
      
    }}
  />

  <p className="text-xs text-[#64748B]">
    Accepted formats: PDF, DOC, DOCX, ZIP. Maximum size: 10 MB.
  </p>

  {selectedFile && (
    <p className="text-xs font-medium text-[#475569]">
      Selected file: {selectedFile.name}
    </p>
  )}
</div>
          
          </form>
        )}
      </Modal>

      {/* View Submission & Evaluation Feedback Modal */}
      <Modal
        open={Boolean(viewTarget)}
        onClose={() => setViewTarget(null)}
        title={viewTarget?.assignment.title ?? "Assignment Details"}
        subtitle={viewTarget?.assignment.courseTitle}
        footer={
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setViewTarget(null)}
          >
            Close
          </Button>
        }
      >
        {viewTarget && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
              <p className="font-semibold text-[#171717]">Assignment Brief</p>
              <p className="mt-1 text-[#64748B]">
                {viewTarget.assignment.description}
              </p>
              <p className="mt-2 font-semibold text-[#171717]">Instructions</p>
              <p className="mt-1 text-[#64748B]">
                {viewTarget.assignment.instructions}
              </p>
            </div>

            {viewTarget.submission ? (
              <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-white p-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#171717]">
                    Your Submission ({viewTarget.submission.submittedAt})
                  </span>
                  <Badge
                    variant={
                      viewTarget.submission.status === "graded"
                        ? "success"
                        : "brand"
                    }
                  >
                    {viewTarget.submission.status === "graded"
                      ? `Graded: ${viewTarget.submission.marks}/${viewTarget.assignment.maxMarks}`
                      : "Pending Review"}
                  </Badge>
                </div>
                <p className="leading-relaxed text-[#171717]">
                  {viewTarget.submission.submissionText}
                </p>
                <p className="text-[#64748B]">
                  Attachment: {viewTarget.submission.attachmentName}
                </p>
                {viewTarget.submission.feedback && (
                  <div className="rounded-lg border border-green-200 bg-green-50 p-3 text-[#171717]">
                    <p className="font-bold text-[#16A34A]">
                      Evaluator Feedback
                    </p>
                    <p className="mt-1 leading-relaxed">
                      {viewTarget.submission.feedback}
                    </p>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between rounded-xl border border-dashed border-[#CBD5E1] bg-white p-4 text-xs">
                <span className="text-[#64748B]">
                  You have not uploaded a submission yet.
                </span>
                <Button
                  type="button"
                  size="xs"
                  onClick={() => {
                    const target = viewTarget;
                    setViewTarget(null);
                    openSubmitModal(target);
                  }}
                >
                  Submit Work
                </Button>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
