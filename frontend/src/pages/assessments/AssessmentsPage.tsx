import { useState } from "react";
import {
  Award,
  CheckCircle2,
  Eye,
  FileCheck2,
  FileEdit,
  Plus,
  RefreshCw,
} from "lucide-react";

import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar } from "@/components/shared/FilterToolbar";
import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import {
  SampleDataBadge,
  SampleDataNotice,
} from "@/components/ui/sample-data-badge";
import { Select } from "@/components/ui/select";
import type {
  SampleAssessmentRecord,
  SampleAssessmentStatus,
} from "@/data/sampleData/operations";
import {
  querySampleAssessments,
  querySampleCourses,
} from "@/data/sampleData/sampleDataService";
import { formatCount, formatShortDate } from "@/lib/formatters";

type AssessmentStatusFilter = "all" | SampleAssessmentStatus;

const STATUS_TABS: readonly { value: AssessmentStatusFilter; label: string }[] =
  [
    { value: "all", label: "All" },
    { value: "published", label: "Published" },
    { value: "draft", label: "Draft" },
    { value: "archived", label: "Archived" },
  ];

const STATUS_BADGE: Record<
  SampleAssessmentStatus,
  { label: string; variant: "success" | "warning" | "secondary" }
> = {
  published: { label: "Published", variant: "success" },
  draft: { label: "Draft", variant: "warning" },
  archived: { label: "Archived", variant: "secondary" },
};

export function AssessmentsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [statusFilter, setStatusFilter] =
    useState<AssessmentStatusFilter>("all");
  const [page, setPage] = useState(1);
  const [selectedAssessment, setSelectedAssessment] =
    useState<SampleAssessmentRecord | null>(null);

  const courseOptions = querySampleCourses({ page: 1, pageSize: 100 }).results;
  const pageData = querySampleAssessments({
    search: searchInput,
    courseId: courseFilter,
    status: statusFilter,
    page,
    pageSize: 8,
  });

  const totalPages = Math.max(1, Math.ceil(pageData.count / 8));
  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    courseFilter !== "all" ||
    statusFilter !== "all";

  const assessmentKpis: KpiMetricItem[] = [
    {
      id: "total-assessments",
      label: "Total Assessments",
      value: formatCount(pageData.summary.total) ?? "--",
      caption: "Quizzes & exams",
      icon: FileCheck2,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "published-assessments",
      label: "Published",
      value: formatCount(pageData.summary.published) ?? "--",
      caption: "Active evaluations",
      icon: CheckCircle2,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "draft-assessments",
      label: "Draft",
      value: formatCount(pageData.summary.draft) ?? "--",
      caption: "Question banks in progress",
      icon: FileEdit,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "avg-pass-rate",
      label: "Average Score",
      value: `${pageData.summary.avgPassRate}%`,
      caption: "Across graded attempts",
      icon: Award,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
  ];

  const handleClearFilters = () => {
    setSearchInput("");
    setCourseFilter("all");
    setStatusFilter("all");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Evaluation & Grading"
        title="Assessments"
        description="Configure course quizzes, question banks, passing score thresholds, time limits, and learner attempt policies."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setPage(1)}>
              <RefreshCw className="text-[#6D28D9]" />
              <span>Refresh</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled
              title="Backend assessments API pending"
            >
              <Plus />
              <span>Create Assessment</span>
            </Button>
          </>
        }
      />

      <KpiCardGrid
        items={assessmentKpis}
        ariaLabel="Assessments summary metrics"
        showInlineBadges={false}
      />

      <SampleDataNotice
        endpoint="/api/v1/assessments/"
        summaryText="Displaying sample quizzes, exams, question counts, and attempt averages in frontend memory only — never written to Django or PostgreSQL."
      />

      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder="Search assessments or courses..."
        searchAriaLabel="Search assessments"
        clearAriaLabel="Clear assessment search"
        tabs={STATUS_TABS}
        activeTab={statusFilter}
        onTabChange={(next) => {
          setStatusFilter(next);
          setPage(1);
        }}
        tabsAriaLabel="Assessment status filter"
        extraControls={
          <div className="w-full sm:w-56">
            <Select
              aria-label="Filter assessments by course"
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All Courses</option>
              {courseOptions.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      <SlideOverDrawer
        open={Boolean(selectedAssessment)}
        onClose={() => setSelectedAssessment(null)}
        title={selectedAssessment?.title ?? "Assessment Detail"}
        subtitle={
          selectedAssessment
            ? `${selectedAssessment.course_title} · ${selectedAssessment.assessment_type}`
            : undefined
        }
        headerBadge={<SampleDataBadge />}
      >
        {selectedAssessment && (
          <div className="space-y-4 text-sm">
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs text-[#64748B]">Questions</p>
                <p className="mt-1 font-bold tabular-nums text-[#171717]">
                  {selectedAssessment.questions_count}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs text-[#64748B]">Passing Score</p>
                <p className="mt-1 font-bold tabular-nums text-[#171717]">
                  {selectedAssessment.passing_score_percent}%
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs text-[#64748B]">Attempts</p>
                <p className="mt-1 font-bold tabular-nums text-[#171717]">
                  {selectedAssessment.attempts_count}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs text-[#64748B]">Average Score</p>
                <p className="mt-1 font-bold tabular-nums text-[#171717]">
                  {selectedAssessment.avg_score_percent !== null
                    ? `${selectedAssessment.avg_score_percent}%`
                    : "--"}
                </p>
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Time Limit</p>
              <p className="mt-1 font-medium text-[#171717]">
                {selectedAssessment.time_limit_minutes
                  ? `${selectedAssessment.time_limit_minutes} minutes`
                  : "Untimed"}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Status &amp; Last Updated</p>
              <div className="mt-1.5 flex items-center justify-between gap-2">
                <Badge variant={STATUS_BADGE[selectedAssessment.status].variant}>
                  {STATUS_BADGE[selectedAssessment.status].label}
                </Badge>
                <span className="text-xs tabular-nums text-[#64748B]">
                  {formatShortDate(selectedAssessment.updated_at)}
                </span>
              </div>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <DataTableShell
        title="Assessment Catalog"
        description={`${pageData.count} ${
          pageData.count === 1 ? "assessment" : "assessments"
        } matching filters`}
        headerBadge={<SampleDataBadge />}
        page={page}
        totalPages={totalPages}
        totalCount={pageData.count}
        itemLabelSingular="assessment"
        itemLabelPlural="assessments"
        hasPrevious={Boolean(pageData.previous) && page > 1}
        hasNext={Boolean(pageData.next)}
        onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setPage((p) => p + 1)}
      >
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
            <tr>
              <th className="px-5 py-3">Assessment</th>
              <th className="px-4 py-3">Course</th>
              <th className="px-4 py-3">Questions</th>
              <th className="px-4 py-3">Pass / Time</th>
              <th className="px-4 py-3">Attempts</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] bg-white">
            {pageData.results.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-5 py-14 text-center">
                  <div className="mx-auto flex max-w-md flex-col items-center space-y-2.5">
                    <div className="flex size-11 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
                      <FileCheck2 className="size-5" />
                    </div>
                    <h2 className="text-sm font-semibold text-[#171717]">
                      No sample assessments match your filters
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      Adjust your search query, course selection, or status
                      filter.
                    </p>
                    {hasActiveFilters && (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={handleClearFilters}
                      >
                        Clear Filters
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              pageData.results.map((item) => {
                const statusMeta = STATUS_BADGE[item.status];
                return (
                  <tr
                    key={item.id}
                    className="transition-colors hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-[#171717]">
                        {item.title}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {item.assessment_type}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#171717]">
                      {item.course_title}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-[#171717]">
                      {item.questions_count}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-[#64748B]">
                      {item.passing_score_percent}% ·{" "}
                      {item.time_limit_minutes
                        ? `${item.time_limit_minutes}m`
                        : "Untimed"}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-[#171717]">
                      {item.attempts_count}
                      {item.avg_score_percent !== null && (
                        <span className="ml-1.5 text-xs text-[#64748B]">
                          ({item.avg_score_percent}% avg)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-[#64748B]">
                      {formatShortDate(item.updated_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setSelectedAssessment(item)}
                      >
                        <Eye className="text-[#6D28D9]" />
                        <span>View</span>
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </DataTableShell>
    </div>
  );
}
