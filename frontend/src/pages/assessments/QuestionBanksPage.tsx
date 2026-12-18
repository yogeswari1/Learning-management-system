import { useMemo, useState } from "react";
import {
  CheckCircle2,
  Database,
  Eye,
  FileQuestion,
  Layers,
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
import { useAuth } from "@/context/useAuth";
import {
  addQuestionToBank,
  createDemoQuestionBank,
  deleteDemoQuestionBank,
  useDemoPlatformStore,
  type DemoQuestionBank,
} from "@/data/demoPlatformStore";
import { formatCount, formatShortDate } from "@/lib/formatters";

type BankStatusTab = "all" | "active" | "draft";

const STATUS_TABS: readonly FilterTabOption<BankStatusTab>[] = [
  { value: "all", label: "All" },
  { value: "active", label: "Active" },
  { value: "draft", label: "Draft" },
];

const PAGE_SIZE = 8;

/** Super Admin Question Banks management page linked to centralized demoPlatformStore. */
export function QuestionBanksPage() {
  const { user } = useAuth();
  const { questionBanks, courses: storeCourses } = useDemoPlatformStore();

  const [searchInput, setSearchInput] = useState("");
  const [statusTab, setStatusTab] = useState<BankStatusTab>("all");
  const [page, setPage] = useState(1);

  const [createOpen, setCreateOpen] = useState(false);
  const [bankName, setBankName] = useState("");
  const [bankCourseId, setBankCourseId] = useState(
    storeCourses[0]?.id ?? ""
  );
  const [bankStatus, setBankStatus] = useState<"active" | "draft">("active");
  const [bankError, setBankError] = useState("");

  const [inspectedBankId, setInspectedBankId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DemoQuestionBank | null>(
    null
  );

  const [prompt, setPrompt] = useState("");
  const [difficulty, setDifficulty] = useState<
    "Beginner" | "Intermediate" | "Advanced"
  >("Intermediate");
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");
  const [optC, setOptC] = useState("");
  const [optD, setOptD] = useState("");
  const [correctIndex, setCorrectIndex] = useState("0");
  const [questionError, setQuestionError] = useState("");

  const filteredBanks = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return questionBanks.filter((bank) => {
      if (statusTab !== "all" && bank.status !== statusTab) return false;
      if (!q) return true;
      return (
        bank.name.toLowerCase().includes(q) ||
        bank.courseTitle.toLowerCase().includes(q) ||
        bank.category.toLowerCase().includes(q)
      );
    });
  }, [questionBanks, searchInput, statusTab]);

  const totalPages = Math.max(1, Math.ceil(filteredBanks.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedBanks = filteredBanks.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const totalQuestions = questionBanks.reduce(
    (sum, bank) => sum + bank.questions.length,
    0
  );
  const activeCount = questionBanks.filter((b) => b.status === "active").length;
  const draftCount = questionBanks.filter((b) => b.status === "draft").length;

  const kpis: KpiMetricItem[] = [
    {
      id: "qb-total",
      label: "Question Banks",
      value: formatCount(questionBanks.length) ?? "--",
      caption: "Reusable assessment pools",
      icon: Database,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "qb-questions",
      label: "Total Questions",
      value: formatCount(totalQuestions) ?? "--",
      caption: "Multiple-choice items",
      icon: FileQuestion,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "qb-active",
      label: "Active Banks",
      value: formatCount(activeCount) ?? "--",
      caption: "Ready for quizzes",
      icon: CheckCircle2,
      isAvailable: true,
      tone: "success",
    },
    {
      id: "qb-draft",
      label: "Draft Banks",
      value: formatCount(draftCount) ?? "--",
      caption: "In authoring queue",
      icon: Layers,
      isAvailable: true,
      tone: "warning",
    },
  ];

  const inspectedBank = useMemo(
    () => questionBanks.find((b) => b.id === inspectedBankId) ?? null,
    [inspectedBankId, questionBanks]
  );

  const handleCreateBank = (e: React.FormEvent) => {
    e.preventDefault();
    if (!bankName.trim()) {
      setBankError("Question bank name is required.");
      return;
    }
    const course =
      storeCourses.find((c) => c.id === bankCourseId) ?? storeCourses[0];
    if (!course) {
      setBankError("Select a course first.");
      return;
    }
    createDemoQuestionBank({
      name: bankName.trim(),
      courseId: course.id,
      courseTitle: course.title,
      category: course.category,
      status: bankStatus,
      actorEmail: user?.email,
    });
    setBankName("");
    setBankError("");
    setCreateOpen(false);
  };

  const handleAddQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectedBank) return;
    if (!prompt.trim() || !optA.trim() || !optB.trim()) {
      setQuestionError("Enter a question prompt and at least two answer options.");
      return;
    }
    const options = [
      optA.trim(),
      optB.trim(),
      optC.trim() || "None of the above",
      optD.trim() || "All of the above",
    ];
    addQuestionToBank(
      inspectedBank.id,
      {
        prompt: prompt.trim(),
        difficulty,
        options,
        correctIndex: Number(correctIndex) || 0,
      },
      user?.email
    );
    setPrompt("");
    setOptA("");
    setOptB("");
    setOptC("");
    setOptD("");
    setCorrectIndex("0");
    setQuestionError("");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Assessment Authoring"
        title="Question Banks"
        description="Organize reusable multiple-choice question repositories mapped to platform courses."
        actions={
          <Button
            type="button"
            size="sm"
            onClick={() => {
              setBankError("");
              setCreateOpen(true);
            }}
          >
            <Plus className="size-4" />
            <span>Create Question Bank</span>
          </Button>
        }
      />

      <KpiCardGrid
        items={kpis}
        ariaLabel="Question banks summary metrics"
        showInlineBadges={false}
      />

      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder="Search bank name, course, or category..."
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

      <DataTableShell
        title="Question Bank Repository"
        description={`${filteredBanks.length} banks matching active filters`}
        page={currentPage}
        totalPages={totalPages}
        totalCount={filteredBanks.length}
        itemLabelSingular="bank"
        itemLabelPlural="banks"
        hasPrevious={currentPage > 1}
        hasNext={currentPage < totalPages}
        onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setPage((p) => Math.min(totalPages, p + 1))}
      >
        <table className="block w-full text-left text-sm lg:table">
          <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:table-header-group">
            <tr>
              <th className="px-5 py-3">Bank Name</th>
              <th className="px-4 py-3">Course</th>
              <th className="px-4 py-3">Category</th>
              <th className="px-4 py-3">Questions</th>
              <th className="px-4 py-3">Updated</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="block space-y-3 bg-[#F8FAFC]/60 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
            {pagedBanks.map((bank) => (
              <tr
                key={bank.id}
                className="block rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs hover:bg-[#F8FAFC]/80 lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none"
              >
                <td className="block pb-1.5 font-semibold text-[#171717] lg:table-cell lg:px-5 lg:py-3.5">
                  {bank.name}
                </td>
                <td className="flex items-center justify-between gap-2 py-1 text-xs text-[#171717] lg:table-cell lg:px-4 lg:py-3.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                    Course
                  </span>
                  <span className="truncate">{bank.courseTitle}</span>
                </td>
                <td className="flex items-center justify-between gap-2 py-1 text-xs text-[#64748B] lg:table-cell lg:px-4 lg:py-3.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                    Category
                  </span>
                  <span>{bank.category}</span>
                </td>
                <td className="flex items-center justify-between gap-2 py-1 text-xs font-semibold text-[#171717] tabular-nums lg:table-cell lg:px-4 lg:py-3.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                    Questions
                  </span>
                  <span>{bank.questions.length}</span>
                </td>
                <td className="flex items-center justify-between gap-2 py-1 text-xs text-[#64748B] tabular-nums lg:table-cell lg:px-4 lg:py-3.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                    Updated
                  </span>
                  <span>{formatShortDate(bank.updatedAt)}</span>
                </td>
                <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                    Status
                  </span>
                  <Badge
                    variant={bank.status === "active" ? "success" : "secondary"}
                  >
                    {bank.status === "active" ? "Active" : "Draft"}
                  </Badge>
                </td>
                <td className="block border-t border-[#E2E8F0] pt-2.5 lg:table-cell lg:border-0 lg:px-5 lg:py-3.5">
                  <div className="flex items-center justify-end gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => setInspectedBankId(bank.id)}
                    >
                      <Eye className="size-3.5 text-[#6D28D9]" />
                      <span>Manage Items</span>
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      aria-label={`Delete ${bank.name}`}
                      onClick={() => setDeleteTarget(bank)}
                    >
                      <Trash2 className="size-3.5 text-[#DC2626]" />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableShell>

      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Question Bank"
        subtitle="Link a new reusable item pool to a course."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" form="create-qb-form" size="sm">
              Create Bank
            </Button>
          </>
        }
      >
        <form id="create-qb-form" onSubmit={handleCreateBank} className="space-y-4">
          {bankError && (
            <p className="text-xs font-medium text-[#DC2626]">{bankError}</p>
          )}
          <div className="space-y-1.5">
            <label
              htmlFor="qb-name"
              className="text-xs font-semibold text-[#171717]"
            >
              Bank Name *
            </label>
            <Input
              id="qb-name"
              value={bankName}
              onChange={(e) => setBankName(e.target.value)}
              placeholder="e.g. Kubernetes Ingress & RBAC Pool"
            />
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="qb-course"
              className="text-xs font-semibold text-[#171717]"
            >
              Course
            </label>
            <Select
              id="qb-course"
              value={bankCourseId}
              onChange={(e) => setBankCourseId(e.target.value)}
            >
              {storeCourses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </div>
          <div className="space-y-1.5">
            <label
              htmlFor="qb-status"
              className="text-xs font-semibold text-[#171717]"
            >
              Status
            </label>
            <Select
              id="qb-status"
              value={bankStatus}
              onChange={(e) =>
                setBankStatus(e.target.value as "active" | "draft")
              }
            >
              <option value="active">Active</option>
              <option value="draft">Draft</option>
            </Select>
          </div>
        </form>
      </Modal>

      <SlideOverDrawer
        open={Boolean(inspectedBank)}
        onClose={() => setInspectedBankId(null)}
        title={inspectedBank?.name ?? "Question Bank"}
        subtitle={inspectedBank?.courseTitle}
      >
        {inspectedBank && (
          <div className="space-y-5 text-sm">
            <form
              onSubmit={handleAddQuestion}
              className="space-y-3 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/50 p-4"
            >
              <p className="text-xs font-bold text-[#171717]">
                Add Question to Bank
              </p>
              {questionError && (
                <p className="text-xs text-[#DC2626]">{questionError}</p>
              )}
              <Input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Question prompt..."
                aria-label="Question prompt"
              />
              <div className="grid grid-cols-2 gap-2">
                <Input
                  value={optA}
                  onChange={(e) => setOptA(e.target.value)}
                  placeholder="Option A"
                />
                <Input
                  value={optB}
                  onChange={(e) => setOptB(e.target.value)}
                  placeholder="Option B"
                />
                <Input
                  value={optC}
                  onChange={(e) => setOptC(e.target.value)}
                  placeholder="Option C"
                />
                <Input
                  value={optD}
                  onChange={(e) => setOptD(e.target.value)}
                  placeholder="Option D"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Select
                  aria-label="Correct option"
                  value={correctIndex}
                  onChange={(e) => setCorrectIndex(e.target.value)}
                >
                  <option value="0">Correct: Option A</option>
                  <option value="1">Correct: Option B</option>
                  <option value="2">Correct: Option C</option>
                  <option value="3">Correct: Option D</option>
                </Select>
                <Select
                  aria-label="Question difficulty"
                  value={difficulty}
                  onChange={(e) =>
                    setDifficulty(
                      e.target.value as "Beginner" | "Intermediate" | "Advanced"
                    )
                  }
                >
                  <option value="Beginner">Beginner</option>
                  <option value="Intermediate">Intermediate</option>
                  <option value="Advanced">Advanced</option>
                </Select>
              </div>
              <Button type="submit" size="sm" className="w-full">
                Add Question
              </Button>
            </form>

            <div className="space-y-2.5">
              {inspectedBank.questions.length === 0 ? (
                <p className="text-center text-xs text-[#64748B]">
                  No questions added yet.
                </p>
              ) : (
                inspectedBank.questions.map((q, idx) => (
                  <div
                    key={q.id}
                    className="space-y-2 rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <p className="font-semibold text-[#171717]">
                        {idx + 1}. {q.prompt}
                      </p>
                      <Badge variant="outline">{q.difficulty}</Badge>
                    </div>
                    <ul className="space-y-1 text-[11px] text-[#64748B]">
                      {q.options.map((opt, optIdx) => (
                        <li
                          key={optIdx}
                          className={
                            optIdx === q.correctIndex
                              ? "font-semibold text-[#16A34A]"
                              : ""
                          }
                        >
                          {String.fromCharCode(65 + optIdx)}. {opt}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))
              )}
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            deleteDemoQuestionBank(deleteTarget.id, user?.email);
          }
          setDeleteTarget(null);
        }}
        title="Delete Question Bank"
        description={
          deleteTarget
            ? `Delete "${deleteTarget.name}" and all ${deleteTarget.questions.length} demo items?`
            : "Delete question bank?"
        }
        confirmLabel="Delete Bank"
        tone="destructive"
      />
    </div>
  );
}
