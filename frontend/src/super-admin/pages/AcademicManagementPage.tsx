import { useEffect, useState, type FormEvent } from "react";
import { Edit3, GraduationCap, Plus, RefreshCw, Search, Trash2 } from "lucide-react";

import { useAuth } from "@/context/useAuth";
import {
  SaBadge,
  SaButton,
  SaConfirmDialog,
  SaEmptyState,
  SaModal,
  SaNoticeBanner,
  SaPageHeader,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import {
  createLiveCategory,
  deleteLiveCategory,
  fetchCategories,
  updateLiveCategory,
  type SaLiveCategory,
} from "@/super-admin/services/superAdminApi";
import {
  pushSaToast,
  saActions,
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type {
  SaAcademicYear,
  SaBatch,
  SaDepartment,
  SaLearningProgram,
  SaSection,
  SaSubject,
} from "@/super-admin/types";

type AcademicTab =
  | "departments"
  | "categories"
  | "subjects"
  | "programs"
  | "batches"
  | "sections"
  | "years";

type EntityKind =
  | "department"
  | "category"
  | "subject"
  | "program"
  | "batch"
  | "section"
  | "year";

const TABS: readonly { id: AcademicTab; label: string; createLabel: string; kind: EntityKind }[] = [
  { id: "departments", label: "Departments", createLabel: "New Department", kind: "department" },
  { id: "categories", label: "Categories", createLabel: "New Category", kind: "category" },
  { id: "subjects", label: "Subjects", createLabel: "New Subject", kind: "subject" },
  { id: "programs", label: "Learning Programs", createLabel: "New Program", kind: "program" },
  { id: "batches", label: "Batches", createLabel: "New Batch", kind: "batch" },
  { id: "sections", label: "Sections", createLabel: "New Section", kind: "section" },
  { id: "years", label: "Academic Years", createLabel: "New Academic Year", kind: "year" },
];

export function AcademicManagementPage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";
  const canCreate = useSaPermission("academic", "create");
  const canEdit = useSaPermission("academic", "edit");

  const instructors = store.users.filter((u) => u.role === "instructor");

  const [tab, setTab] = useState<AcademicTab>("departments");
  const [search, setSearch] = useState("");
  const [modalKind, setModalKind] = useState<EntityKind | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ kind: EntityKind; id: string; name: string } | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [deptForm, setDeptForm] = useState({ name: "", code: "", organizationId: "", headName: "" });
  const [catForm, setCatForm] = useState({ name: "", slug: "", description: "", status: "active" as "active" | "inactive" });
  const [liveCategories, setLiveCategories] = useState<SaLiveCategory[]>([]);
  const [catLoading, setCatLoading] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);
  const [catSaving, setCatSaving] = useState(false);

  const loadCategories = async () => {
    setCatLoading(true);
    setCatError(null);
    const res = await fetchCategories();
    if (res.ok) {
      setLiveCategories(res.data ?? []);
    } else {
      setLiveCategories([]);
      setCatError(res.error ?? "Failed to load live categories.");
    }
    setCatLoading(false);
  };

  useEffect(() => {
    let active = true;
    void fetchCategories().then((res) => {
      if (!active) return;
      if (res.ok) {
        setLiveCategories(res.data ?? []);
        setCatError(null);
      } else {
        setLiveCategories([]);
        setCatError(res.error ?? "Failed to load live categories.");
      }
    });
    return () => {
      active = false;
    };
  }, []);
  const [subjectForm, setSubjectForm] = useState({ name: "", code: "", departmentId: "", programId: "", credits: 4 });
  const [programForm, setProgramForm] = useState<{ name: string; code: string; departmentId: string; durationMonths: number; status: SaLearningProgram["status"] }>({
    name: "",
    code: "",
    departmentId: "",
    durationMonths: 6,
    status: "active",
  });
  const [batchForm, setBatchForm] = useState<{ name: string; programId: string; academicYearId: string; status: SaBatch["status"] }>({
    name: "",
    programId: "",
    academicYearId: "",
    status: "upcoming",
  });
  const [sectionForm, setSectionForm] = useState({ name: "", batchId: "", instructorId: "", instructorName: "", enrolled: 0, capacity: 60 });
  const [yearForm, setYearForm] = useState<{ label: string; startDate: string; endDate: string; status: SaAcademicYear["status"] }>({
    label: "",
    startDate: "",
    endDate: "",
    status: "upcoming",
  });

  const q = search.trim().toLowerCase();
  const activeTabMeta = TABS.find((t) => t.id === tab) ?? TABS[0];

  const openCreate = (kind: EntityKind) => {
    setEditingId(null);
    setFormError(null);
    if (kind === "department") setDeptForm({ name: "", code: "", organizationId: store.organizations[0]?.id ?? "", headName: "" });
    if (kind === "category") setCatForm({ name: "", slug: "", description: "", status: "active" });
    if (kind === "subject") setSubjectForm({ name: "", code: "", departmentId: store.departments[0]?.id ?? "", programId: "", credits: 4 });
    if (kind === "program") setProgramForm({ name: "", code: "", departmentId: store.departments[0]?.id ?? "", durationMonths: 6, status: "active" });
    if (kind === "batch") setBatchForm({ name: "", programId: store.programs[0]?.id ?? "", academicYearId: store.academicYears.find((y) => y.isCurrent)?.id ?? store.academicYears[0]?.id ?? "", status: "upcoming" });
    if (kind === "section") setSectionForm({ name: "", batchId: store.batches[0]?.id ?? "", instructorId: instructors[0]?.id ?? "", instructorName: instructors[0]?.fullName ?? "", enrolled: 0, capacity: 60 });
    if (kind === "year") setYearForm({ label: "", startDate: "", endDate: "", status: "upcoming" });
    setModalKind(kind);
  };

  const openEditDept = (d: SaDepartment) => {
    setEditingId(d.id);
    setFormError(null);
    setDeptForm({ name: d.name, code: d.code, organizationId: d.organizationId, headName: d.headName });
    setModalKind("department");
  };
  const openEditCat = (c: SaLiveCategory) => {
    setEditingId(c.id);
    setFormError(null);
    setCatForm({ name: c.name, slug: c.slug, description: c.description, status: c.status });
    setModalKind("category");
  };
  const openEditSubject = (s: SaSubject) => {
    setEditingId(s.id);
    setFormError(null);
    const deptId = s.departmentId ?? store.departments.find((d) => d.name === s.departmentName)?.id ?? "";
    setSubjectForm({ name: s.name, code: s.code, departmentId: deptId, programId: s.programId ?? "", credits: s.credits });
    setModalKind("subject");
  };
  const openEditProgram = (p: SaLearningProgram) => {
    setEditingId(p.id);
    setFormError(null);
    const deptId = p.departmentId ?? store.departments.find((d) => d.name === p.departmentName)?.id ?? "";
    setProgramForm({ name: p.name, code: p.code, departmentId: deptId, durationMonths: p.durationMonths, status: p.status });
    setModalKind("program");
  };
  const openEditBatch = (b: SaBatch) => {
    setEditingId(b.id);
    setFormError(null);
    const progId = b.programId ?? store.programs.find((p) => p.name === b.programName)?.id ?? "";
    const yrId = b.academicYearId ?? store.academicYears.find((y) => y.label === b.academicYear)?.id ?? "";
    setBatchForm({ name: b.name, programId: progId, academicYearId: yrId, status: b.status });
    setModalKind("batch");
  };
  const openEditSection = (s: SaSection) => {
    setEditingId(s.id);
    setFormError(null);
    const batchId = s.batchId ?? store.batches.find((b) => b.name === s.batchName)?.id ?? "";
    const instId = s.instructorId ?? instructors.find((u) => u.fullName === s.instructorName)?.id ?? "";
    setSectionForm({ name: s.name, batchId, instructorId: instId, instructorName: s.instructorName, enrolled: s.enrolled, capacity: s.capacity });
    setModalKind("section");
  };
  const openEditYear = (y: SaAcademicYear) => {
    setEditingId(y.id);
    setFormError(null);
    setYearForm({ label: y.label, startDate: y.startDate, endDate: y.endDate, status: y.status });
    setModalKind("year");
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    let res: { ok: boolean; error?: string } = { ok: true };

    if (modalKind === "department") {
      if (!deptForm.name.trim()) return setFormError("Department name is required.");
      const org = store.organizations.find((o) => o.id === deptForm.organizationId) ?? store.organizations[0];
      if (!org) return setFormError("Select a valid organization.");
      if (editingId) {
        saActions.updateDepartment(editingId, {
          name: deptForm.name.trim(),
          code: deptForm.code.trim() || `DEPT-${deptForm.name.slice(0, 3).toUpperCase()}`,
          organizationId: org.id,
          organizationName: org.name,
          headName: deptForm.headName.trim() || "TBA",
        }, actor);
      } else {
        res = saActions.createDepartment({
          name: deptForm.name.trim(),
          code: deptForm.code.trim() || `DEPT-${deptForm.name.slice(0, 3).toUpperCase()}`,
          organizationId: org.id,
          organizationName: org.name,
          headName: deptForm.headName.trim() || "TBA",
          status: "active",
        }, actor);
      }
    } else if (modalKind === "category") {
      if (!catForm.name.trim()) return setFormError("Category name is required.");
      setCatSaving(true);
      const apiRes = editingId
        ? await updateLiveCategory(editingId, {
            name: catForm.name.trim(),
            slug: catForm.slug.trim() || undefined,
            description: catForm.description.trim(),
            status: catForm.status,
          })
        : await createLiveCategory({
            name: catForm.name.trim(),
            slug: catForm.slug.trim() || undefined,
            description: catForm.description.trim(),
            status: catForm.status,
          });
      setCatSaving(false);
      if (!apiRes.ok) return setFormError(apiRes.error ?? "Category request failed.");
      pushSaToast({
        type: "success",
        title: editingId ? "Category updated" : "Category created",
        message: apiRes.data?.name ?? catForm.name.trim(),
      });
      await loadCategories();
    } else if (modalKind === "subject") {
      res = editingId
        ? saActions.updateSubject(editingId, subjectForm, actor)
        : saActions.createSubject(subjectForm, actor);
    } else if (modalKind === "program") {
      res = editingId
        ? saActions.updateProgram(editingId, programForm, actor)
        : saActions.createProgram(programForm, actor);
    } else if (modalKind === "batch") {
      res = editingId
        ? saActions.updateBatch(editingId, batchForm, actor)
        : saActions.createBatch(batchForm, actor);
    } else if (modalKind === "section") {
      res = editingId
        ? saActions.updateSection(editingId, sectionForm, actor)
        : saActions.createSection(sectionForm, actor);
    } else if (modalKind === "year") {
      res = editingId
        ? saActions.updateAcademicYear(editingId, yearForm, actor)
        : saActions.createAcademicYear(yearForm, actor);
    }

    if (!res.ok) return setFormError(res.error ?? "Operation failed.");
    setEditingId(null);
    setModalKind(null);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    if (deleteTarget.kind === "category") {
      const apiRes = await deleteLiveCategory(deleteTarget.id);
      if (!apiRes.ok) {
        pushSaToast({ type: "error", title: "Delete failed", message: apiRes.error });
        setCatError(apiRes.error ?? "Failed to delete category.");
      } else {
        pushSaToast({ type: "info", title: "Category deleted", message: deleteTarget.name });
        await loadCategories();
      }
      setDeleteTarget(null);
      return;
    }
    let res: { ok: boolean; error?: string } = { ok: true };
    switch (deleteTarget.kind) {
      case "department": res = saActions.deleteDepartment(deleteTarget.id, actor); break;
      case "subject": res = saActions.deleteSubject(deleteTarget.id, actor); break;
      case "program": res = saActions.deleteProgram(deleteTarget.id, actor); break;
      case "batch": res = saActions.deleteBatch(deleteTarget.id, actor); break;
      case "section": res = saActions.deleteSection(deleteTarget.id, actor); break;
      case "year": res = saActions.deleteAcademicYear(deleteTarget.id, actor); break;
    }
    if (!res.ok) pushSaToast({ type: "error", title: "Delete blocked", message: res.error });
    setDeleteTarget(null);
  };

  const handleToggleLiveCategoryStatus = async (c: SaLiveCategory) => {
    const nextStatus = c.status === "active" ? "inactive" : "active";
    const apiRes = await updateLiveCategory(c.id, { status: nextStatus });
    if (!apiRes.ok) {
      setCatError(apiRes.error ?? "Failed to update category status.");
      pushSaToast({ type: "error", title: "Status update failed", message: apiRes.error });
      return;
    }
    pushSaToast({ type: "success", title: `Category ${nextStatus}`, message: c.name });
    await loadCategories();
  };

  const filteredDepts = store.departments.filter((d) => !q || d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q) || d.organizationName.toLowerCase().includes(q));
  const filteredCats = liveCategories.filter((c) => !q || c.name.toLowerCase().includes(q) || c.slug.toLowerCase().includes(q) || c.description.toLowerCase().includes(q));
  const filteredSubjects = store.subjects.filter((s) => !q || s.name.toLowerCase().includes(q) || s.code.toLowerCase().includes(q) || s.departmentName.toLowerCase().includes(q));
  const filteredPrograms = store.programs.filter((p) => !q || p.name.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || p.departmentName.toLowerCase().includes(q));
  const filteredBatches = store.batches.filter((b) => !q || b.name.toLowerCase().includes(q) || b.programName.toLowerCase().includes(q) || b.academicYear.toLowerCase().includes(q));
  const filteredSections = store.sections.filter((s) => !q || s.name.toLowerCase().includes(q) || s.batchName.toLowerCase().includes(q) || s.instructorName.toLowerCase().includes(q));
  const filteredYears = store.academicYears.filter((y) => !q || y.label.toLowerCase().includes(q) || y.status.toLowerCase().includes(q));

  const modalTitles: Record<EntityKind, string> = {
    department: editingId ? "Edit Department" : "Create Department",
    category: editingId ? "Edit Category" : "Create Category",
    subject: editingId ? "Edit Subject" : "Create Subject",
    program: editingId ? "Edit Learning Program" : "Create Learning Program",
    batch: editingId ? "Edit Batch" : "Create Batch",
    section: editingId ? "Edit Section" : "Create Section",
    year: editingId ? "Edit Academic Year" : "Create Academic Year",
  };

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Academic Management"
        description="Manage Institution → Departments → Programs → Academic Years → Batches → Sections and Subjects with ID-linked referential integrity."
        actions={
          <div className="flex items-center gap-2">
            {tab === "categories" && (
              <SaButton variant="outline" onClick={() => void loadCategories()} disabled={catLoading}>
                <RefreshCw className={`size-3.5 ${catLoading ? "animate-spin" : ""}`} /> Sync Categories
              </SaButton>
            )}
            {canCreate && (
              <SaButton onClick={() => openCreate(activeTabMeta.kind)}>
                <Plus className="size-3.5" /> {activeTabMeta.createLabel}
              </SaButton>
            )}
          </div>
        }
      />

      {tab === "categories" ? (
        catError ? (
          <SaNoticeBanner tone="warning" title="Live Categories API Unavailable">
            {catError}
          </SaNoticeBanner>
        ) : (
          <SaNoticeBanner tone="success" title="Live Backend Categories (/api/v1/categories/)">
            Categories are read from and written directly to PostgreSQL via <code>/api/v1/categories/</code> and refetched after every mutation. Other academic tabs remain prototype-only until backend endpoints exist.
          </SaNoticeBanner>
        )
      ) : (
        <SaNoticeBanner tone="info" title="Referential Integrity & Safe Persistence">
          Parent-child relationships use stable entity IDs (with backward-compatible display-name backfill for older localStorage records). Deleting records with active dependents is blocked until reassigned.
        </SaNoticeBanner>
      )}

      <div className="sa-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
          <input type="search" className="sa-input pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${tab}...`} />
        </div>
        <div className="flex flex-wrap items-center gap-3 text-xs">
          <span><strong>{store.departments.length}</strong> Depts</span>
          <span><strong>{store.programs.length}</strong> Programs</span>
          <span><strong>{store.batches.filter((b) => b.status === "active").length}</strong> Active Batches</span>
          <span><strong>{store.sections.length}</strong> Sections</span>
          <span className="font-bold text-indigo-700">Year: {store.academicYears.find((y) => y.isCurrent)?.label ?? "—"}</span>
        </div>
      </div>

      <div className="sa-nav-scroll flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`border-b-2 px-3.5 py-2.5 text-xs font-bold whitespace-nowrap cursor-pointer ${
              tab === t.id ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="sa-surface p-4">
        {tab === "departments" && (
          filteredDepts.length === 0 ? (
            <SaEmptyState icon={GraduationCap} title="No departments found" description="Try another search query or create a new department." />
          ) : (
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead><tr><th>Department</th><th>Organization</th><th>Head</th><th>Dependents</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {filteredDepts.map((d) => {
                    const cats = store.categories.filter((c) => c.departmentId === d.id || c.departmentName === d.name).length;
                    const progs = store.programs.filter((p) => p.departmentId === d.id || p.departmentName === d.name).length;
                    const subs = store.subjects.filter((s) => s.departmentId === d.id || s.departmentName === d.name).length;
                    return (
                      <tr key={d.id}>
                        <td><p className="font-semibold text-slate-900">{d.name}</p><p className="text-[11px] text-slate-500">{d.code}</p></td>
                        <td>{d.organizationName}</td>
                        <td>{d.headName}</td>
                        <td className="text-xs text-slate-600">{cats} cat · {progs} prg · {subs} sub</td>
                        <td><SaStatusBadge status={d.status} /></td>
                        <td className="text-right">
                          {canEdit && (
                            <div className="flex justify-end gap-1.5">
                              <SaButton size="sm" variant="outline" onClick={() => openEditDept(d)}><Edit3 className="size-3.5" /> Edit</SaButton>
                              <SaButton size="sm" variant="outline" onClick={() => saActions.updateDepartment(d.id, { status: d.status === "active" ? "inactive" : "active" }, actor)}>{d.status === "active" ? "Deactivate" : "Activate"}</SaButton>
                              <SaButton size="sm" variant="danger" aria-label={`Delete ${d.name}`} onClick={() => setDeleteTarget({ kind: "department", id: d.id, name: d.name })}><Trash2 className="size-3.5" /></SaButton>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === "categories" && (
          filteredCats.length === 0 ? (
            <SaEmptyState icon={GraduationCap} title={catLoading ? "Loading categories..." : "No live categories found"} description={catError ? "Resolve the API connection error and retry." : "Try another search query or create a new backend category."} />
          ) : (
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead><tr><th>Category</th><th>Description</th><th>Courses (Live)</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {filteredCats.map((c) => (
                    <tr key={c.id}>
                      <td><p className="font-semibold text-slate-900">{c.name}</p><p className="text-[11px] text-slate-500">/{c.slug}</p></td>
                      <td className="max-w-[260px] truncate text-xs text-slate-600">{c.description || "—"}</td>
                      <td className="font-semibold">{c.courseCount}</td>
                      <td><SaStatusBadge status={c.status} /></td>
                      <td className="text-right">
                        {canEdit && (
                          <div className="flex justify-end gap-1.5">
                            <SaButton size="sm" variant="outline" onClick={() => openEditCat(c)}><Edit3 className="size-3.5" /> Edit</SaButton>
                            <SaButton size="sm" variant="outline" onClick={() => void handleToggleLiveCategoryStatus(c)}>{c.status === "active" ? "Deactivate" : "Activate"}</SaButton>
                            <SaButton size="sm" variant="danger" aria-label={`Delete ${c.name}`} onClick={() => setDeleteTarget({ kind: "category", id: c.id, name: c.name })}><Trash2 className="size-3.5" /></SaButton>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === "subjects" && (
          filteredSubjects.length === 0 ? (
            <SaEmptyState icon={GraduationCap} title="No subjects found" description="Create a subject linked to a department and optional learning program." />
          ) : (
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead><tr><th>Subject</th><th>Code</th><th>Department</th><th>Program</th><th>Credits</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {filteredSubjects.map((s) => {
                    const prog = s.programId ? store.programs.find((p) => p.id === s.programId) : undefined;
                    return (
                      <tr key={s.id}>
                        <td className="font-semibold text-slate-900">{s.name}</td>
                        <td className="font-mono text-xs">{s.code}</td>
                        <td>{s.departmentName}</td>
                        <td className="text-xs text-slate-600">{prog?.name ?? "—"}</td>
                        <td>{s.credits}</td>
                        <td><SaStatusBadge status={s.status} /></td>
                        <td className="text-right">
                          {canEdit && (
                            <div className="flex justify-end gap-1.5">
                              <SaButton size="sm" variant="outline" onClick={() => openEditSubject(s)}><Edit3 className="size-3.5" /> Edit</SaButton>
                              <SaButton size="sm" variant="outline" onClick={() => saActions.toggleAcademicStatus("subject", s.id, actor)}>{s.status === "active" ? "Deactivate" : "Activate"}</SaButton>
                              <SaButton size="sm" variant="danger" aria-label={`Delete ${s.name}`} onClick={() => setDeleteTarget({ kind: "subject", id: s.id, name: s.name })}><Trash2 className="size-3.5" /></SaButton>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === "programs" && (
          filteredPrograms.length === 0 ? (
            <SaEmptyState icon={GraduationCap} title="No learning programs found" description="Create a program linked to an academic department." />
          ) : (
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead><tr><th>Program</th><th>Department</th><th>Duration</th><th>Batches</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {filteredPrograms.map((p) => {
                    const batchCount = store.batches.filter((b) => b.programId === p.id || b.programName === p.name).length;
                    return (
                      <tr key={p.id}>
                        <td><p className="font-semibold text-slate-900">{p.name}</p><p className="text-[11px] text-slate-500">{p.code}</p></td>
                        <td>{p.departmentName}</td>
                        <td>{p.durationMonths} months</td>
                        <td className="font-semibold">{batchCount}</td>
                        <td><SaStatusBadge status={p.status} /></td>
                        <td className="text-right">
                          {canEdit && (
                            <div className="flex justify-end gap-1.5">
                              <SaButton size="sm" variant="outline" onClick={() => openEditProgram(p)}><Edit3 className="size-3.5" /> Edit</SaButton>
                              <SaButton size="sm" variant="outline" onClick={() => saActions.toggleAcademicStatus("program", p.id, actor)}>{p.status === "active" ? "Deactivate" : "Activate"}</SaButton>
                              <SaButton size="sm" variant="danger" aria-label={`Delete ${p.name}`} onClick={() => setDeleteTarget({ kind: "program", id: p.id, name: p.name })}><Trash2 className="size-3.5" /></SaButton>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === "batches" && (
          filteredBatches.length === 0 ? (
            <SaEmptyState icon={GraduationCap} title="No batches found" description="Create a batch linked to a program and academic year." />
          ) : (
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead><tr><th>Batch</th><th>Program</th><th>Academic Year</th><th>Sections</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {filteredBatches.map((b) => {
                    const secCount = store.sections.filter((s) => s.batchId === b.id || s.batchName === b.name).length;
                    return (
                      <tr key={b.id}>
                        <td className="font-semibold text-slate-900">{b.name}</td>
                        <td>{b.programName}</td>
                        <td>{b.academicYear}</td>
                        <td className="font-semibold">{secCount}</td>
                        <td><SaStatusBadge status={b.status} /></td>
                        <td className="text-right">
                          {canEdit && (
                            <div className="flex justify-end gap-1.5">
                              <SaButton size="sm" variant="outline" onClick={() => openEditBatch(b)}><Edit3 className="size-3.5" /> Edit</SaButton>
                              <SaButton size="sm" variant="outline" onClick={() => saActions.toggleAcademicStatus("batch", b.id, actor)}>{b.status === "active" ? "Deactivate" : "Activate"}</SaButton>
                              <SaButton size="sm" variant="danger" aria-label={`Delete ${b.name}`} onClick={() => setDeleteTarget({ kind: "batch", id: b.id, name: b.name })}><Trash2 className="size-3.5" /></SaButton>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === "sections" && (
          filteredSections.length === 0 ? (
            <SaEmptyState icon={GraduationCap} title="No sections found" description="Create a section linked to an existing batch." />
          ) : (
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead><tr><th>Section</th><th>Batch</th><th>Instructor</th><th>Enrollment</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {filteredSections.map((s) => {
                    const pct = Math.round((s.enrolled / Math.max(1, s.capacity)) * 100);
                    return (
                      <tr key={s.id}>
                        <td className="font-semibold text-slate-900">{s.name}</td>
                        <td>{s.batchName}</td>
                        <td>{s.instructorName}</td>
                        <td>{s.enrolled}/{s.capacity} ({pct}%)</td>
                        <td><SaStatusBadge status={s.status} /></td>
                        <td className="text-right">
                          {canEdit && (
                            <div className="flex justify-end gap-1.5">
                              <SaButton size="sm" variant="outline" onClick={() => openEditSection(s)}><Edit3 className="size-3.5" /> Edit</SaButton>
                              <SaButton size="sm" variant="outline" onClick={() => saActions.toggleAcademicStatus("section", s.id, actor)}>{s.status === "active" ? "Deactivate" : "Activate"}</SaButton>
                              <SaButton size="sm" variant="danger" aria-label={`Delete ${s.name}`} onClick={() => setDeleteTarget({ kind: "section", id: s.id, name: s.name })}><Trash2 className="size-3.5" /></SaButton>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {tab === "years" && (
          filteredYears.length === 0 ? (
            <SaEmptyState icon={GraduationCap} title="No academic years found" description="Create a new academic year cycle." />
          ) : (
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead><tr><th>Academic Year</th><th>Start</th><th>End</th><th>Batches</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {filteredYears.map((y) => {
                    const batchCount = store.batches.filter((b) => b.academicYearId === y.id || b.academicYear === y.label).length;
                    return (
                      <tr key={y.id}>
                        <td className="font-semibold text-slate-900">
                          <span className="inline-flex items-center gap-2">
                            <GraduationCap className="size-4 text-indigo-600" />
                            {y.label}
                            {y.isCurrent && <SaBadge tone="accent">Current</SaBadge>}
                          </span>
                        </td>
                        <td>{y.startDate}</td>
                        <td>{y.endDate}</td>
                        <td className="font-semibold">{batchCount}</td>
                        <td><SaStatusBadge status={y.status} /></td>
                        <td className="text-right">
                          {canEdit && (
                            <div className="flex justify-end gap-1.5">
                              {!y.isCurrent && (
                                <SaButton size="sm" variant="outline" onClick={() => saActions.toggleAcademicStatus("year", y.id, actor)}>
                                  Set Current
                                </SaButton>
                              )}
                              <SaButton size="sm" variant="outline" onClick={() => openEditYear(y)}><Edit3 className="size-3.5" /> Edit</SaButton>
                              <SaButton size="sm" variant="danger" aria-label={`Delete ${y.label}`} onClick={() => setDeleteTarget({ kind: "year", id: y.id, name: y.label })}><Trash2 className="size-3.5" /></SaButton>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}
      </div>

      {/* Unified Create / Edit Modal */}
      <SaModal
        open={Boolean(modalKind)}
        title={modalKind ? modalTitles[modalKind] : ""}
        onClose={() => { setModalKind(null); setEditingId(null); setFormError(null); }}
        footer={
          <>
            <SaButton variant="outline" onClick={() => { setModalKind(null); setEditingId(null); }}>Cancel</SaButton>
            <SaButton disabled={catSaving} onClick={(e) => void handleSubmit(e as unknown as FormEvent)}>
              {catSaving ? "Saving..." : "Save"}
            </SaButton>
          </>
        }
      >
        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3 text-xs">
          {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-700">{formError}</p>}

          {modalKind === "department" && (
            <>
              <div><label className="mb-1 block font-semibold text-slate-700">Name *</label><input className="sa-input" value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} /></div>
              <div><label className="mb-1 block font-semibold text-slate-700">Code</label><input className="sa-input" value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} placeholder="DEPT-ENG" /></div>
              <div><label className="mb-1 block font-semibold text-slate-700">Organization *</label><select className="sa-select" value={deptForm.organizationId} onChange={(e) => setDeptForm({ ...deptForm, organizationId: e.target.value })}>{store.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></div>
              <div><label className="mb-1 block font-semibold text-slate-700">Department Head</label><input className="sa-input" value={deptForm.headName} onChange={(e) => setDeptForm({ ...deptForm, headName: e.target.value })} /></div>
            </>
          )}

          {modalKind === "category" && (
            <>
              <div><label htmlFor="sa-cat-name" className="mb-1 block font-semibold text-slate-700">Name *</label><input id="sa-cat-name" className="sa-input" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} /></div>
              <div><label htmlFor="sa-cat-slug" className="mb-1 block font-semibold text-slate-700">Slug (auto-generated if blank)</label><input id="sa-cat-slug" className="sa-input" value={catForm.slug} onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })} placeholder="e.g. cloud-engineering" /></div>
              <div><label htmlFor="sa-cat-status" className="mb-1 block font-semibold text-slate-700">Status</label><select id="sa-cat-status" className="sa-select" value={catForm.status} onChange={(e) => setCatForm({ ...catForm, status: e.target.value as "active" | "inactive" })}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
              <div><label htmlFor="sa-cat-desc" className="mb-1 block font-semibold text-slate-700">Description</label><textarea id="sa-cat-desc" rows={2} className="sa-textarea" value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} /></div>
            </>
          )}

          {modalKind === "subject" && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><label className="mb-1 block font-semibold text-slate-700">Subject Name *</label><input className="sa-input" value={subjectForm.name} onChange={(e) => setSubjectForm({ ...subjectForm, name: e.target.value })} placeholder="System Design Basics" /></div>
                <div><label className="mb-1 block font-semibold text-slate-700">Subject Code *</label><input className="sa-input" value={subjectForm.code} onChange={(e) => setSubjectForm({ ...subjectForm, code: e.target.value })} placeholder="SUB-501" /></div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><label className="mb-1 block font-semibold text-slate-700">Department *</label><select className="sa-select" value={subjectForm.departmentId} onChange={(e) => setSubjectForm({ ...subjectForm, departmentId: e.target.value })}>{store.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
                <div><label className="mb-1 block font-semibold text-slate-700">Program (Optional)</label><select className="sa-select" value={subjectForm.programId} onChange={(e) => setSubjectForm({ ...subjectForm, programId: e.target.value })}><option value="">None</option>{store.programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
              </div>
              <div className="max-w-[160px]"><label className="mb-1 block font-semibold text-slate-700">Credits (1–12) *</label><input type="number" min={1} max={12} className="sa-input" value={subjectForm.credits} onChange={(e) => setSubjectForm({ ...subjectForm, credits: Number(e.target.value) })} /></div>
            </>
          )}

          {modalKind === "program" && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><label className="mb-1 block font-semibold text-slate-700">Program Name *</label><input className="sa-input" value={programForm.name} onChange={(e) => setProgramForm({ ...programForm, name: e.target.value })} placeholder="Platform Reliability Track" /></div>
                <div><label className="mb-1 block font-semibold text-slate-700">Program Code *</label><input className="sa-input" value={programForm.code} onChange={(e) => setProgramForm({ ...programForm, code: e.target.value })} placeholder="PRG-SRE" /></div>
              </div>
              <div><label className="mb-1 block font-semibold text-slate-700">Department *</label><select className="sa-select" value={programForm.departmentId} onChange={(e) => setProgramForm({ ...programForm, departmentId: e.target.value })}>{store.departments.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><label className="mb-1 block font-semibold text-slate-700">Duration (months, 1–60) *</label><input type="number" min={1} max={60} className="sa-input" value={programForm.durationMonths} onChange={(e) => setProgramForm({ ...programForm, durationMonths: Number(e.target.value) })} /></div>
                <div><label className="mb-1 block font-semibold text-slate-700">Status</label><select className="sa-select" value={programForm.status} onChange={(e) => setProgramForm({ ...programForm, status: e.target.value as SaLearningProgram["status"] })}><option value="active">Active</option><option value="draft">Draft</option><option value="inactive">Inactive</option></select></div>
              </div>
            </>
          )}

          {modalKind === "batch" && (
            <>
              <div><label className="mb-1 block font-semibold text-slate-700">Batch Name *</label><input className="sa-input" value={batchForm.name} onChange={(e) => setBatchForm({ ...batchForm, name: e.target.value })} placeholder="2027-Q2 Platform Cohort" /></div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><label className="mb-1 block font-semibold text-slate-700">Learning Program *</label><select className="sa-select" value={batchForm.programId} onChange={(e) => setBatchForm({ ...batchForm, programId: e.target.value })}>{store.programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></div>
                <div><label className="mb-1 block font-semibold text-slate-700">Academic Year *</label><select className="sa-select" value={batchForm.academicYearId} onChange={(e) => setBatchForm({ ...batchForm, academicYearId: e.target.value })}>{store.academicYears.map((y) => <option key={y.id} value={y.id}>{y.label}</option>)}</select></div>
              </div>
              <div><label className="mb-1 block font-semibold text-slate-700">Status</label><select className="sa-select" value={batchForm.status} onChange={(e) => setBatchForm({ ...batchForm, status: e.target.value as SaBatch["status"] })}><option value="upcoming">Upcoming</option><option value="active">Active</option><option value="completed">Completed</option><option value="inactive">Inactive</option></select></div>
            </>
          )}

          {modalKind === "section" && (
            <>
              <div><label className="mb-1 block font-semibold text-slate-700">Section Name *</label><input className="sa-input" value={sectionForm.name} onChange={(e) => setSectionForm({ ...sectionForm, name: e.target.value })} placeholder="Section C (Weekend)" /></div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><label className="mb-1 block font-semibold text-slate-700">Batch *</label><select className="sa-select" value={sectionForm.batchId} onChange={(e) => setSectionForm({ ...sectionForm, batchId: e.target.value })}>{store.batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Instructor</label>
                  <select className="sa-select" value={sectionForm.instructorId} onChange={(e) => {
                    const inst = instructors.find((u) => u.id === e.target.value);
                    setSectionForm({ ...sectionForm, instructorId: e.target.value, instructorName: inst?.fullName ?? "TBA" });
                  }}>
                    <option value="">TBA</option>
                    {instructors.map((u) => <option key={u.id} value={u.id}>{u.fullName}</option>)}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><label className="mb-1 block font-semibold text-slate-700">Enrolled Students</label><input type="number" min={0} className="sa-input" value={sectionForm.enrolled} onChange={(e) => setSectionForm({ ...sectionForm, enrolled: Number(e.target.value) })} /></div>
                <div><label className="mb-1 block font-semibold text-slate-700">Capacity *</label><input type="number" min={1} className="sa-input" value={sectionForm.capacity} onChange={(e) => setSectionForm({ ...sectionForm, capacity: Number(e.target.value) })} /></div>
              </div>
            </>
          )}

          {modalKind === "year" && (
            <>
              <div><label className="mb-1 block font-semibold text-slate-700">Academic Year Label *</label><input className="sa-input" value={yearForm.label} onChange={(e) => setYearForm({ ...yearForm, label: e.target.value })} placeholder="2028-2029" /></div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div><label className="mb-1 block font-semibold text-slate-700">Start Date *</label><input type="date" className="sa-input" value={yearForm.startDate} onChange={(e) => setYearForm({ ...yearForm, startDate: e.target.value })} /></div>
                <div><label className="mb-1 block font-semibold text-slate-700">End Date *</label><input type="date" className="sa-input" value={yearForm.endDate} onChange={(e) => setYearForm({ ...yearForm, endDate: e.target.value })} /></div>
              </div>
              <div><label className="mb-1 block font-semibold text-slate-700">Status</label><select className="sa-select" value={yearForm.status} onChange={(e) => setYearForm({ ...yearForm, status: e.target.value as SaAcademicYear["status"] })}><option value="upcoming">Upcoming</option><option value="active">Active</option><option value="archived">Archived</option></select></div>
            </>
          )}
        </form>
      </SaModal>

      <SaConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete ${deleteTarget?.kind ? deleteTarget.kind.charAt(0).toUpperCase() + deleteTarget.kind.slice(1) : "Record"}?`}
        message={`Attempt to delete "${deleteTarget?.name ?? ""}"? Referential integrity checks will block deletion if active records depend on it.`}
        confirmLabel="Delete"
        tone="danger"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void confirmDelete()}
      />
    </div>
  );
}
