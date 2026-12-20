import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Database,
  Eye,
  Plus,
  RefreshCw,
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
import { TableSkeleton } from "@/components/ui/skeleton";
import {
  createAdminQuestionBank,
  deleteAdminQuestionBank,
  fetchAdminQuestionBanks,
  updateAdminQuestionBank,
  type AdminAssessmentRecord,
} from "@/lib/admin-evaluations-api";
import { fetchCourses, type CourseRecord } from "@/lib/courses-api";
import { formatCount, formatShortDate } from "@/lib/formatters";

type BankStatusTab = "all" | "published" | "draft";

const STATUS_TABS: readonly FilterTabOption<BankStatusTab>[] = [
  { value: "all", label: "All" },
  { value: "published", label: "Published" },
  { value: "draft", label: "Draft" },
];

const PAGE_SIZE = 8;

export function QuestionBanksPage() {
  const [searchInput, setSearchInput] = useState("");
  const [statusTab, setStatusTab] = useState<BankStatusTab>("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [banks, setBanks] = useState<AdminAssessmentRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [courses, setCourses] = useState<CourseRecord[]>([]);

  const [createOpen, setCreateOpen] = useState(false);
  const [bankTitle, setBankTitle] = useState("");
  const [bankCourseId, setBankCourseId] = useState("");
  const [bankError, setBankError] = useState("");
  const [saving, setSaving] = useState(false);

  const [inspectedBank, setInspectedBank] =
    useState<AdminAssessmentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<AdminAssessmentRecord | null>(null);

  const [qPrompt, setQPrompt] = useState("");
  const [qOptA, setQOptA] = useState("");
  const [qOptB, setQOptB] = useState("");

  const loadBanks = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, coursesRes] = await Promise.all([
        fetchAdminQuestionBanks({
          search: searchInput,
          status: statusTab,
          page,
          pageSize: PAGE_SIZE,
        }),
        fetchCourses({ page: 1, pageSize: 100 }).catch(() => ({
          count: 0,
          next: null,
          previous: null,
          results: [] as CourseRecord[],
        })),
      ]);
      setBanks(res.results ?? []);
      setTotalCount(res.count ?? 0);
      setCourses(coursesRes.results ?? []);
    } catch (err) {
      setBanks([]);
      setTotalCount(0);
      setError(
        err instanceof Error ? err.message : "Failed to load question banks."
      );
    } finally {
      setLoading(false);
    }
  }, [searchInput, statusTab, page]);

  useEffect(() => {
    void loadBanks();
  }, [loadBanks]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const kpis: KpiMetricItem[] = [
    {
      id: "total-banks",
      label: "Question Banks",
      value: loading ? "—" : (formatCount(totalCount) ?? "0"),
      caption: "Backed by PostgreSQL assessments",
      icon: Database,
      isAvailable: !error,
      loading,
      tone: "brand",
    },
  ];

  const handleCreateBank = async () => {
    if (!bankTitle.trim() || !bankCourseId) {
      setBankError("Bank title and course are required.");
      return;
    }
    setSaving(true);
    setBankError("");
    try {
      await createAdminQuestionBank({
        course_id: bankCourseId,
        title: bankTitle.trim(),
        is_published: true,
        questions: [],
      });
      setCreateOpen(false);
      setBankTitle("");
      await loadBanks();
    } catch (err) {
      setBankError(
        err instanceof Error ? err.message : "Failed to create question bank."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleAddQuestion = async () => {
    if (!inspectedBank || !qPrompt.trim() || !qOptA.trim() || !qOptB.trim()) {
      return;
    }
    const nextQuestions = [
      ...(inspectedBank.questions ?? []),
      {
        prompt: qPrompt.trim(),
        options: [qOptA.trim(), qOptB.trim()],
        correct_index: 0,
      },
    ];
    try {
      const updated = await updateAdminQuestionBank(inspectedBank.id, {
        questions: nextQuestions,
      });
      setInspectedBank(updated);
      setQPrompt("");
      setQOptA("");
      setQOptB("");
      await loadBanks();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to add question."
      );
    }
  };

  const handleDeleteBank = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAdminQuestionBank(deleteTarget.id);
      setDeleteTarget(null);
      await loadBanks();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete question bank."
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Evaluations"
        title="Question Banks"
        description="Manage reusable assessment question pools persisted in PostgreSQL."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadBanks()}
              disabled={loading}
            >
              <RefreshCw
                className={loading ? "animate-spin text-[#6D28D9]" : "text-[#6D28D9]"}
              />
              <span>Refresh</span>
            </Button>
            <Button
              size="sm"
              onClick={() => {
                setBankCourseId(courses[0]?.id ?? "");
                setBankError("");
                setCreateOpen(true);
              }}
            >
              <Plus />
              <span>Create Question Bank</span>
            </Button>
          </div>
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
            onClick={() => void loadBanks()}
          >
            Retry
          </Button>
        </div>
      )}

      <KpiCardGrid items={kpis} columns={3} ariaLabel="Question banks summary" />

      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder="Search question bank or course..."
        searchAriaLabel="Search question banks"
        clearAriaLabel="Clear question bank search"
        tabs={STATUS_TABS}
        activeTab={statusTab}
        onTabChange={(next) => {
          setStatusTab(next);
          setPage(1);
        }}
        tabsAriaLabel="Question bank status filter"
      />

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Question Bank"
      >
        <div className="space-y-3 text-sm">
          {bankError && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">
              {bankError}
            </p>
          )}
          <div>
            <label className="text-xs font-semibold">Course *</label>
            <Select
              value={bankCourseId}
              onChange={(e) => setBankCourseId(e.target.value)}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label className="text-xs font-semibold">Bank Title *</label>
            <Input
              value={bankTitle}
              onChange={(e) => setBankTitle(e.target.value)}
              placeholder="Core Architecture Pool"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => void handleCreateBank()}
            >
              {saving ? "Creating..." : "Create"}
            </Button>
          </div>
        </div>
      </Modal>

      <SlideOverDrawer
        open={Boolean(inspectedBank)}
        onClose={() => setInspectedBank(null)}
        title={inspectedBank?.title ?? "Question Bank"}
        subtitle={inspectedBank?.course_title}
      >
        {inspectedBank && (
          <div className="space-y-4 text-sm">
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[#64748B]">
                Questions ({inspectedBank.questions_count})
              </p>
              {(inspectedBank.questions ?? []).length === 0 ? (
                <p className="text-xs text-[#64748B]">No questions yet.</p>
              ) : (
                <ul className="space-y-2">
                  {(inspectedBank.questions ?? []).map((q, idx) => (
                    <li
                      key={idx}
                      className="rounded-lg border border-[#E2E8F0] p-3 text-xs"
                    >
                      <p className="font-semibold text-[#171717]">{q.prompt}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="space-y-2 border-t border-[#E2E8F0] pt-4">
              <p className="text-xs font-semibold">Add Question</p>
              <Input
                value={qPrompt}
                onChange={(e) => setQPrompt(e.target.value)}
                placeholder="Question prompt..."
              />
              <Input
                value={qOptA}
                onChange={(e) => setQOptA(e.target.value)}
                placeholder="Correct option..."
              />
              <Input
                value={qOptB}
                onChange={(e) => setQOptB(e.target.value)}
                placeholder="Distractor option..."
              />
              <Button
                type="button"
                size="sm"
                onClick={() => void handleAddQuestion()}
              >
                Add Question
              </Button>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Question Bank"
        description={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteBank()}
      />

      <DataTableShell
        title="Question Banks"
        description={`${totalCount} question banks`}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        itemLabelSingular="question bank"
        itemLabelPlural="question banks"
        hasPrevious={page > 1}
        hasNext={page < totalPages}
        onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setPage((p) => Math.min(totalPages, p + 1))}
      >
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={5} />
          </div>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
              <tr>
                <th className="px-5 py-3">Bank Title</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Questions</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-white">
              {banks.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-xs text-[#64748B]"
                  >
                    No question banks found.
                  </td>
                </tr>
              ) : (
                banks.map((bank) => (
                  <tr key={bank.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3.5 font-semibold text-[#171717]">
                      {bank.title}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {bank.course_title}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      {bank.questions_count}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge
                        variant={bank.is_published ? "success" : "warning"}
                      >
                        {bank.is_published ? "Published" : "Draft"}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {formatShortDate(bank.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setInspectedBank(bank)}
                        >
                          <Eye className="text-[#6D28D9]" />
                          <span>Inspect</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setDeleteTarget(bank)}
                        >
                          <Trash2 className="size-3.5 text-red-600" />
                        </Button>
                      </div>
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
