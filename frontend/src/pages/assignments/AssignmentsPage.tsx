import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  ClipboardList,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar } from "@/components/shared/FilterToolbar";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { Select } from "@/components/ui/select";
import { TableSkeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import {
  createAdminAssignment,
  deleteAdminAssignment,
  fetchAdminAssignments,
  updateAdminAssignment,
  type AdminAssignmentRecord,
} from "@/lib/admin-evaluations-api";
import { fetchCourses, type CourseRecord } from "@/lib/courses-api";
import { formatCount, formatShortDate } from "@/lib/formatters";

const PAGE_SIZE = 8;

export function AssignmentsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [assignments, setAssignments] = useState<AdminAssignmentRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [courses, setCourses] = useState<CourseRecord[]>([]);

  const [selectedAssignment, setSelectedAssignment] =
    useState<AdminAssignmentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] =
    useState<AdminAssignmentRecord | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editingTarget, setEditingTarget] =
    useState<AdminAssignmentRecord | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formCourseId, setFormCourseId] = useState("");
  const [formMaxMarks, setFormMaxMarks] = useState("100");
  const [formDueDays, setFormDueDays] = useState("7");
  const [formDescription, setFormDescription] = useState("");
  const [formInstructions, setFormInstructions] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [asgnRes, coursesRes] = await Promise.all([
        fetchAdminAssignments({
          search: searchInput,
          course: courseFilter,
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
      setAssignments(asgnRes.results ?? []);
      setTotalCount(asgnRes.count ?? 0);
      setCourses(coursesRes.results ?? []);
    } catch (err) {
      setAssignments([]);
      setTotalCount(0);
      setError(
        err instanceof Error ? err.message : "Failed to load assignments."
      );
    } finally {
      setLoading(false);
    }
  }, [searchInput, courseFilter, page]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const kpis: KpiMetricItem[] = [
    {
      id: "total-assignments",
      label: "Total Assignments",
      value: loading ? "—" : (formatCount(totalCount) ?? "0"),
      caption: "Persisted coursework tasks",
      icon: ClipboardList,
      isAvailable: !error,
      loading,
      tone: "brand",
    },
  ];

  const openCreateModal = () => {
    setEditingTarget(null);
    setFormTitle("");
    setFormCourseId(courses[0]?.id ?? "");
    setFormMaxMarks("100");
    setFormDueDays("7");
    setFormDescription("");
    setFormInstructions("");
    setFormError(null);
    setFormOpen(true);
  };

  const openEditModal = (item: AdminAssignmentRecord) => {
    setEditingTarget(item);
    setFormTitle(item.title);
    setFormCourseId(item.course_id);
    setFormMaxMarks(String(item.max_marks));
    setFormDueDays(String(item.due_days));
    setFormDescription(item.description);
    setFormInstructions(item.instructions);
    setFormError(null);
    setFormOpen(true);
  };

  const handleSave = async () => {
    if (!formTitle.trim() || !formInstructions.trim()) {
      setFormError("Title and instructions are required.");
      return;
    }
    if (!editingTarget && !formCourseId) {
      setFormError("Please select a course.");
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      if (editingTarget) {
        await updateAdminAssignment(editingTarget.id, {
          title: formTitle.trim(),
          description: formDescription.trim(),
          instructions: formInstructions.trim(),
          max_marks: Math.max(1, Number.parseInt(formMaxMarks, 10) || 100),
          due_days: Math.max(1, Number.parseInt(formDueDays, 10) || 7),
        });
      } else {
        await createAdminAssignment({
          course_id: formCourseId,
          title: formTitle.trim(),
          description: formDescription.trim(),
          instructions: formInstructions.trim(),
          max_marks: Math.max(1, Number.parseInt(formMaxMarks, 10) || 100),
          due_days: Math.max(1, Number.parseInt(formDueDays, 10) || 7),
        });
      }
      setFormOpen(false);
      await loadData();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Failed to save assignment."
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteAdminAssignment(deleteTarget.id);
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete assignment."
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Coursework"
        title="Assignments"
        description="Manage practical coursework deliverables, grading rubrics, and due windows across PostgreSQL courses."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadData()}
              disabled={loading}
            >
              <RefreshCw
                className={loading ? "animate-spin text-[#6D28D9]" : "text-[#6D28D9]"}
              />
              <span>Refresh</span>
            </Button>
            <Button size="sm" onClick={openCreateModal}>
              <Plus />
              <span>Create Assignment</span>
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
            onClick={() => void loadData()}
          >
            Retry
          </Button>
        </div>
      )}

      <KpiCardGrid items={kpis} columns={3} ariaLabel="Assignments summary" />

      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder="Search assignment title or course..."
        searchAriaLabel="Search assignments"
        clearAriaLabel="Clear assignment search"
        extraControls={
          <div className="w-full sm:w-52">
            <Select
              aria-label="Filter assignments by course"
              value={courseFilter}
              onChange={(e) => {
                setCourseFilter(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">All courses</option>
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </Select>
          </div>
        }
      />

      <SlideOverDrawer
        open={Boolean(selectedAssignment)}
        onClose={() => setSelectedAssignment(null)}
        title={selectedAssignment?.title ?? "Assignment Detail"}
        subtitle={selectedAssignment?.course_title}
      >
        {selectedAssignment && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Instructions</p>
              <p className="mt-1 whitespace-pre-line text-[#171717]">
                {selectedAssignment.instructions}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Max Marks</p>
                <p className="mt-1 font-bold">{selectedAssignment.max_marks}</p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                <p className="text-xs text-[#64748B]">Due Window</p>
                <p className="mt-1 font-bold">
                  {selectedAssignment.due_days} days
                </p>
              </div>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingTarget ? "Edit Assignment" : "Create Assignment"}
      >
        <div className="space-y-3 text-sm">
          {formError && (
            <p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700">
              {formError}
            </p>
          )}
          {!editingTarget && (
            <div>
              <label className="text-xs font-semibold">Course *</label>
              <Select
                value={formCourseId}
                onChange={(e) => setFormCourseId(e.target.value)}
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title}
                  </option>
                ))}
              </Select>
            </div>
          )}
          <div>
            <label className="text-xs font-semibold">Title *</label>
            <Input
              value={formTitle}
              onChange={(e) => setFormTitle(e.target.value)}
              placeholder="System Design Lab"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-xs font-semibold">Max Marks</label>
              <Input
                type="number"
                min="1"
                value={formMaxMarks}
                onChange={(e) => setFormMaxMarks(e.target.value)}
              />
            </div>
            <div>
              <label className="text-xs font-semibold">Due Days</label>
              <Input
                type="number"
                min="1"
                value={formDueDays}
                onChange={(e) => setFormDueDays(e.target.value)}
              />
            </div>
          </div>
          <div>
            <label className="text-xs font-semibold">Description</label>
            <Input
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
            />
          </div>
          <div>
            <label className="text-xs font-semibold">Instructions *</label>
            <Textarea
              rows={3}
              value={formInstructions}
              onChange={(e) => setFormInstructions(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
            >
              Cancel
            </Button>
            <Button
              type="button"
              disabled={saving}
              onClick={() => void handleSave()}
            >
              {saving ? "Saving..." : "Save Assignment"}
            </Button>
          </div>
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Assignment"
        description={`Delete "${deleteTarget?.title}"?`}
        confirmLabel="Delete"
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />

      <DataTableShell
        title="Course Assignments"
        description={`${totalCount} assignments`}
        page={page}
        totalPages={totalPages}
        totalCount={totalCount}
        itemLabelSingular="assignment"
        itemLabelPlural="assignments"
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
                <th className="px-5 py-3">Assignment</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Marks</th>
                <th className="px-4 py-3">Window</th>
                <th className="px-4 py-3">Created</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#E2E8F0] bg-white">
              {assignments.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-xs text-[#64748B]">
                    No assignments found.
                  </td>
                </tr>
              ) : (
                assignments.map((item) => (
                  <tr key={item.id} className="hover:bg-[#F8FAFC]">
                    <td className="px-5 py-3.5 font-semibold text-[#171717]">
                      {item.title}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {item.course_title}
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <Badge variant="outline">{item.max_marks} pts</Badge>
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {item.due_days} days
                    </td>
                    <td className="px-4 py-3.5 text-xs text-[#64748B]">
                      {formatShortDate(item.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setSelectedAssignment(item)}
                        >
                          <Eye className="text-[#6D28D9]" />
                          <span>View</span>
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => openEditModal(item)}
                        >
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setDeleteTarget(item)}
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
