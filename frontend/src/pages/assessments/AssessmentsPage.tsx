import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  FileCheck2,
  FileEdit,
  RefreshCw,
} from "lucide-react";

import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar } from "@/components/shared/FilterToolbar";
import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { TableSkeleton } from "@/components/ui/skeleton";
import {
  fetchAdminAssessments,
  type AdminAssessmentRecord,
  type PaginatedAdminAssessmentsResponse,
} from "@/lib/admin-evaluations-api";
import { formatCount, formatShortDate } from "@/lib/formatters";

type AssessmentStatusFilter = "all" | "published" | "draft";

const STATUS_TABS: readonly { value: AssessmentStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
];

const EMPTY_ASSESSMENTS: PaginatedAdminAssessmentsResponse = {
  count: 0,
  next: null,
  previous: null,
  summary: { total: 0, published: 0, draft: 0 },
  results: [],
};

export function AssessmentsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<AssessmentStatusFilter>("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageData, setPageData] =
    useState<PaginatedAdminAssessmentsResponse>(EMPTY_ASSESSMENTS);
  const [selectedAssessment, setSelectedAssessment] =
    useState<AdminAssessmentRecord | null>(null);

  const loadAssessments = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchAdminAssessments(
          { search: searchInput, status: statusFilter, page, pageSize: 8 },
          signal
        );
        if (!signal?.aborted) {
          setPageData(res);
        }
      } catch (err) {
        if (!signal?.aborted) {
          setPageData(EMPTY_ASSESSMENTS);
          setError(
            err instanceof Error ? err.message : "Failed to load assessments."
          );
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [searchInput, statusFilter, page]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAssessments(controller.signal);
    return () => controller.abort();
  }, [loadAssessments]);

  const totalPages = Math.max(1, Math.ceil(pageData.count / 8));
  const hasActiveFilters =
    Boolean(searchInput.trim()) || statusFilter !== "all";

  const assessmentKpis: KpiMetricItem[] = [
    {
      id: "total-assessments",
      label: "Total Assessments",
      value: loading ? "—" : (formatCount(pageData.summary.total) ?? "0"),
      caption: "Quizzes & exams",
      icon: FileCheck2,
      isAvailable: !error,
      loading,
      tone: "brand",
    },
    {
      id: "published-assessments",
      label: "Published",
      value: loading ? "—" : (formatCount(pageData.summary.published) ?? "0"),
      caption: "Active evaluations",
      icon: CheckCircle2,
      isAvailable: !error,
      loading,
      tone: "success",
    },
    {
      id: "draft-assessments",
      label: "Draft",
      value: loading ? "—" : (formatCount(pageData.summary.draft) ?? "0"),
      caption: "Unpublished quizzes",
      icon: FileEdit,
      isAvailable: !error,
      loading,
      tone: "warning",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Evaluations"
        title="Assessments"
        description="Review course quizzes, passing thresholds, time limits, and question counts across PostgreSQL courses."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadAssessments()}
            disabled={loading}
          >
            <RefreshCw
              className={loading ? "animate-spin text-[#6D28D9]" : "text-[#6D28D9]"}
            />
            <span>Refresh</span>
          </Button>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => void loadAssessments()}
          >
            Retry
          </Button>
        </div>
      )}

      <KpiCardGrid
        items={assessmentKpis}
        columns={3}
        ariaLabel="Assessments summary metrics"
        showInlineBadges={false}
      />

      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder="Search assessment title or course..."
        searchAriaLabel="Search assessments"
        clearAriaLabel="Clear assessment search"
        tabs={STATUS_TABS}
        activeTab={statusFilter}
        onTabChange={(next) => {
          setStatusFilter(next);
          setPage(1);
        }}
        tabsAriaLabel="Assessment status filter"
      />

      <SlideOverDrawer
        open={Boolean(selectedAssessment)}
        onClose={() => setSelectedAssessment(null)}
        title={selectedAssessment?.title ?? "Assessment Detail"}
        subtitle={selectedAssessment?.course_title}
      >
        {selectedAssessment && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Description</p>
              <p className="mt-1 text-[#171717]">
                {selectedAssessment.description || "No description provided."}
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Passing Score</p>
                <p className="mt-1 font-bold text-[#171717]">
                  {selectedAssessment.passing_score_pct}%
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Time Limit</p>
                <p className="mt-1 font-bold text-[#171717]">
                  {selectedAssessment.time_limit_minutes}m
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Questions</p>
                <p className="mt-1 font-bold text-[#171717]">
                  {selectedAssessment.questions_count}
                </p>
              </div>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <DataTableShell
        title="Course Assessments"
        description={`${pageData.count} ${
          pageData.count === 1 ? "assessment" : "assessments"
        } matching filters`}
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
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={5} />
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
              <tr>
                <th className="px-5 py-3">Assessment</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Pass %</th>
                <th className="px-4 py-3">Questions</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-white">
              {pageData.results.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-14 text-center">
                    <div className="mx-auto flex max-w-md flex-col items-center space-y-2">
                      <FileCheck2 className="size-8 text-[#94A3B8]" />
                      <h2 className="text-sm font-semibold text-[#171717]">
                        {hasActiveFilters
                          ? "No assessments match your filters"
                          : "No assessments created yet"}
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        Assessments created by instructors will appear here.
                      </p>
                    </div>
                  </td>
                </tr>
              ) : (
                pageData.results.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3.5 font-semibold text-[#171717]">
                      {item.title}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {item.course_title}
                    </td>
                    <td className="px-4 py-3.5 text-xs font-medium">
                      {item.passing_score_pct}%
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {item.questions_count}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={item.is_published ? "success" : "warning"}
                      >
                        {item.is_published ? "Published" : "Draft"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {formatShortDate(item.created_at)}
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
                ))
              )}
            </tbody>
          </table>
        )}
      </DataTableShell>
    </div>
  );
}
