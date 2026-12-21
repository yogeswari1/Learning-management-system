import { useState, type FormEvent } from "react";
import { Edit3, GraduationCap, Plus, Search, Trash2 } from "lucide-react";

import { useAuth } from "@/context/useAuth";
import {
  SaBadge,
  SaButton,
  SaModal,
  SaNoticeBanner,
  SaPageHeader,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import {
  pushSaToast,
  saActions,
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type { SaAcademicCategory, SaDepartment } from "@/super-admin/types";

type AcademicTab =
  | "departments"
  | "categories"
  | "subjects"
  | "programs"
  | "batches"
  | "sections"
  | "years";

const TABS: readonly { id: AcademicTab; label: string }[] = [
  { id: "departments", label: "Departments" },
  { id: "categories", label: "Categories" },
  { id: "subjects", label: "Subjects" },
  { id: "programs", label: "Learning Programs" },
  { id: "batches", label: "Batches" },
  { id: "sections", label: "Sections" },
  { id: "years", label: "Academic Years" },
];

export function AcademicManagementPage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";
  const canCreate = useSaPermission("academic", "create");
  const canEdit = useSaPermission("academic", "edit");

  const [tab, setTab] = useState<AcademicTab>("departments");
  const [search, setSearch] = useState("");
  const [modalKind, setModalKind] = useState<"department" | "category" | null>(null);
  const [editingDept, setEditingDept] = useState<SaDepartment | null>(null);
  const [editingCat, setEditingCat] = useState<SaAcademicCategory | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const [deptForm, setDeptForm] = useState({
    name: "",
    code: "",
    organizationId: store.organizations[0]?.id ?? "org-hrx-core",
    headName: "",
  });
  const [catForm, setCatForm] = useState({
    name: "",
    departmentName: store.departments[0]?.name ?? "Software Engineering",
    description: "",
  });

  const q = search.trim().toLowerCase();

  const submitDept = (e: FormEvent) => {
    e.preventDefault();
    if (!deptForm.name.trim()) return setFormError("Department name is required.");
    const org = store.organizations.find((o) => o.id === deptForm.organizationId) ?? store.organizations[0];
    if (editingDept) {
      saActions.updateDepartment(editingDept.id, {
        name: deptForm.name.trim(),
        code: deptForm.code.trim() || editingDept.code,
        organizationId: org.id,
        organizationName: org.name,
        headName: deptForm.headName.trim() || "TBA",
      }, actor);
    } else {
      const res = saActions.createDepartment({
        name: deptForm.name.trim(),
        code: deptForm.code.trim() || `DEPT-${deptForm.name.slice(0, 3).toUpperCase()}`,
        organizationId: org.id,
        organizationName: org.name,
        headName: deptForm.headName.trim() || "TBA",
        status: "active",
      }, actor);
      if (!res.ok) return setFormError(res.error ?? "Could not create department.");
    }
    setEditingDept(null);
    setModalKind(null);
  };

  const submitCat = (e: FormEvent) => {
    e.preventDefault();
    if (!catForm.name.trim()) return setFormError("Category name is required.");
    if (editingCat) {
      saActions.updateCategory(editingCat.id, {
        name: catForm.name.trim(),
        departmentName: catForm.departmentName,
        description: catForm.description.trim(),
      }, actor);
    } else {
      const res = saActions.createCategory({
        name: catForm.name.trim(),
        departmentName: catForm.departmentName,
        description: catForm.description.trim() || "Academic course category.",
        status: "active",
      }, actor);
      if (!res.ok) return setFormError(res.error ?? "Could not create category.");
    }
    setEditingCat(null);
    setModalKind(null);
  };

  const tryDeleteDept = (id: string) => {
    const res = saActions.deleteDepartment(id, actor);
    if (!res.ok) pushSaToast({ type: "error", title: "Delete blocked", message: res.error });
  };
  const tryDeleteCat = (id: string) => {
    const res = saActions.deleteCategory(id, actor);
    if (!res.ok) pushSaToast({ type: "error", title: "Delete blocked", message: res.error });
  };

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Academic Management"
        description="Manage departments, categories, subjects, programs, batches, sections, and academic years with referential delete protection."
        actions={
          canCreate && (
            <>
              <SaButton variant="outline" onClick={() => { setEditingCat(null); setFormError(null); setCatForm({ name: "", departmentName: store.departments[0]?.name ?? "", description: "" }); setModalKind("category"); }}>
                <Plus className="size-3.5" /> New Category
              </SaButton>
              <SaButton onClick={() => { setEditingDept(null); setFormError(null); setDeptForm({ name: "", code: "", organizationId: store.organizations[0]?.id ?? "", headName: "" }); setModalKind("department"); }}>
                <Plus className="size-3.5" /> New Department
              </SaButton>
            </>
          )
        }
      />

      <SaNoticeBanner tone="info" title="Referential Integrity Enforced">
        Departments referenced by categories and categories referenced by courses cannot be deleted until reassigned, keeping prototype relationships consistent.
      </SaNoticeBanner>

      <div className="sa-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
          <input type="search" className="sa-input pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder={`Search ${tab}...`} />
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span><strong>{store.departments.length}</strong> Depts</span>
          <span><strong>{store.categories.length}</strong> Categories</span>
          <span><strong>{store.batches.filter((b) => b.status === "active").length}</strong> Active Batches</span>
          <span className="text-indigo-700 font-bold">Year: {store.academicYears.find((y) => y.isCurrent)?.label ?? "—"}</span>
        </div>
      </div>

      <div className="sa-nav-scroll flex gap-1 overflow-x-auto border-b border-slate-200">
        {TABS.map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`border-b-2 px-3.5 py-2.5 text-xs font-bold whitespace-nowrap cursor-pointer ${tab === t.id ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="sa-surface p-4">
        <div className="sa-table-wrap">
          {tab === "departments" && (
            <table className="sa-table">
              <thead><tr><th>Department</th><th>Organization</th><th>Head</th><th>Categories</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {store.departments.filter((d) => !q || d.name.toLowerCase().includes(q) || d.code.toLowerCase().includes(q)).map((d) => {
                  const catCount = store.categories.filter((c) => c.departmentName === d.name).length;
                  return (
                    <tr key={d.id}>
                      <td><p className="font-semibold text-slate-900">{d.name}</p><p className="text-[11px] text-slate-500">{d.code}</p></td>
                      <td>{d.organizationName}</td>
                      <td>{d.headName}</td>
                      <td>{catCount}</td>
                      <td><SaStatusBadge status={d.status} /></td>
                      <td className="text-right">
                        {canEdit && (
                          <div className="flex justify-end gap-1.5">
                            <SaButton size="sm" variant="outline" onClick={() => { setEditingDept(d); setFormError(null); setDeptForm({ name: d.name, code: d.code, organizationId: d.organizationId, headName: d.headName }); setModalKind("department"); }}>
                              <Edit3 className="size-3.5" /> Edit
                            </SaButton>
                            <SaButton size="sm" variant="outline" onClick={() => saActions.updateDepartment(d.id, { status: d.status === "active" ? "inactive" : "active" }, actor)}>
                              {d.status === "active" ? "Deactivate" : "Activate"}
                            </SaButton>
                            <SaButton size="sm" variant="danger" onClick={() => tryDeleteDept(d.id)}>
                              <Trash2 className="size-3.5" />
                            </SaButton>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {tab === "categories" && (
            <table className="sa-table">
              <thead><tr><th>Category</th><th>Department</th><th>Courses (Derived)</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {store.categories.filter((c) => !q || c.name.toLowerCase().includes(q)).map((c) => {
                  const courseCount = store.courses.filter((crs) => crs.category.toLowerCase() === c.name.toLowerCase()).length;
                  return (
                    <tr key={c.id}>
                      <td><p className="font-semibold text-slate-900">{c.name}</p><p className="text-[11px] text-slate-500">/{c.slug}</p></td>
                      <td>{c.departmentName}</td>
                      <td className="font-semibold">{courseCount}</td>
                      <td><SaStatusBadge status={c.status} /></td>
                      <td className="text-right">
                        {canEdit && (
                          <div className="flex justify-end gap-1.5">
                            <SaButton size="sm" variant="outline" onClick={() => { setEditingCat(c); setFormError(null); setCatForm({ name: c.name, departmentName: c.departmentName, description: c.description }); setModalKind("category"); }}>
                              <Edit3 className="size-3.5" /> Edit
                            </SaButton>
                            <SaButton size="sm" variant="outline" onClick={() => saActions.updateCategory(c.id, { status: c.status === "active" ? "inactive" : "active" }, actor)}>
                              {c.status === "active" ? "Deactivate" : "Activate"}
                            </SaButton>
                            <SaButton size="sm" variant="danger" onClick={() => tryDeleteCat(c.id)}>
                              <Trash2 className="size-3.5" />
                            </SaButton>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {tab === "subjects" && (
            <table className="sa-table">
              <thead><tr><th>Subject</th><th>Code</th><th>Department</th><th>Credits</th><th>Status</th><th className="text-right">Toggle</th></tr></thead>
              <tbody>
                {store.subjects.filter((s) => !q || s.name.toLowerCase().includes(q)).map((s) => (
                  <tr key={s.id}>
                    <td className="font-semibold text-slate-900">{s.name}</td>
                    <td className="font-mono text-xs">{s.code}</td>
                    <td>{s.departmentName}</td>
                    <td>{s.credits}</td>
                    <td><SaStatusBadge status={s.status} /></td>
                    <td className="text-right">{canEdit && <SaButton size="sm" variant="outline" onClick={() => saActions.toggleAcademicStatus("subject", s.id, actor)}>Toggle</SaButton>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {tab === "programs" && (
            <table className="sa-table">
              <thead><tr><th>Program</th><th>Department</th><th>Duration</th><th>Students</th><th>Status</th><th className="text-right">Toggle</th></tr></thead>
              <tbody>
                {store.programs.filter((p) => !q || p.name.toLowerCase().includes(q)).map((p) => (
                  <tr key={p.id}>
                    <td><p className="font-semibold text-slate-900">{p.name}</p><p className="text-[11px] text-slate-500">{p.code}</p></td>
                    <td>{p.departmentName}</td>
                    <td>{p.durationMonths} months</td>
                    <td>{p.enrolledStudents}</td>
                    <td><SaStatusBadge status={p.status} /></td>
                    <td className="text-right">{canEdit && <SaButton size="sm" variant="outline" onClick={() => saActions.toggleAcademicStatus("program", p.id, actor)}>Toggle</SaButton>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {tab === "batches" && (
            <table className="sa-table">
              <thead><tr><th>Batch</th><th>Program</th><th>Academic Year</th><th>Students</th><th>Status</th><th className="text-right">Toggle</th></tr></thead>
              <tbody>
                {store.batches.filter((b) => !q || b.name.toLowerCase().includes(q)).map((b) => (
                  <tr key={b.id}>
                    <td className="font-semibold text-slate-900">{b.name}</td>
                    <td>{b.programName}</td>
                    <td>{b.academicYear}</td>
                    <td>{b.studentsCount}</td>
                    <td><SaStatusBadge status={b.status} /></td>
                    <td className="text-right">{canEdit && <SaButton size="sm" variant="outline" onClick={() => saActions.toggleAcademicStatus("batch", b.id, actor)}>Toggle</SaButton>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {tab === "sections" && (
            <table className="sa-table">
              <thead><tr><th>Section</th><th>Batch</th><th>Instructor</th><th>Enrollment</th><th>Status</th><th className="text-right">Toggle</th></tr></thead>
              <tbody>
                {store.sections.filter((s) => !q || s.name.toLowerCase().includes(q)).map((s) => {
                  const pct = Math.round((s.enrolled / Math.max(1, s.capacity)) * 100);
                  return (
                    <tr key={s.id}>
                      <td className="font-semibold text-slate-900">{s.name}</td>
                      <td>{s.batchName}</td>
                      <td>{s.instructorName}</td>
                      <td>{s.enrolled}/{s.capacity} ({pct}%)</td>
                      <td><SaStatusBadge status={s.status} /></td>
                      <td className="text-right">{canEdit && <SaButton size="sm" variant="outline" onClick={() => saActions.toggleAcademicStatus("section", s.id, actor)}>Toggle</SaButton>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
          {tab === "years" && (
            <table className="sa-table">
              <thead><tr><th>Academic Year</th><th>Start</th><th>End</th><th>Status</th><th className="text-right">Action</th></tr></thead>
              <tbody>
                {store.academicYears.map((y) => (
                  <tr key={y.id}>
                    <td className="font-semibold text-slate-900">
                      <span className="inline-flex items-center gap-2"><GraduationCap className="size-4 text-indigo-600" />{y.label}{y.isCurrent && <SaBadge tone="accent">Current</SaBadge>}</span>
                    </td>
                    <td>{y.startDate}</td>
                    <td>{y.endDate}</td>
                    <td><SaStatusBadge status={y.status} /></td>
                    <td className="text-right">
                      {canEdit && !y.isCurrent && <SaButton size="sm" variant="outline" onClick={() => saActions.toggleAcademicStatus("year", y.id, actor)}>Set Current</SaButton>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <SaModal open={modalKind === "department"} title={editingDept ? "Edit Department" : "Create Department"} onClose={() => setModalKind(null)} footer={<><SaButton variant="outline" onClick={() => setModalKind(null)}>Cancel</SaButton><SaButton onClick={(e) => submitDept(e as unknown as FormEvent)}>Save</SaButton></>}>
        <form onSubmit={submitDept} className="space-y-3 text-xs">
          {formError && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{formError}</p>}
          <div><label className="mb-1 block font-semibold text-slate-700">Name *</label><input className="sa-input" value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} /></div>
          <div><label className="mb-1 block font-semibold text-slate-700">Code</label><input className="sa-input" value={deptForm.code} onChange={(e) => setDeptForm({ ...deptForm, code: e.target.value })} placeholder="DEPT-ENG" /></div>
          <div><label className="mb-1 block font-semibold text-slate-700">Organization</label><select className="sa-select" value={deptForm.organizationId} onChange={(e) => setDeptForm({ ...deptForm, organizationId: e.target.value })}>{store.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}</select></div>
          <div><label className="mb-1 block font-semibold text-slate-700">Department Head</label><input className="sa-input" value={deptForm.headName} onChange={(e) => setDeptForm({ ...deptForm, headName: e.target.value })} /></div>
        </form>
      </SaModal>

      <SaModal open={modalKind === "category"} title={editingCat ? "Edit Category" : "Create Category"} onClose={() => setModalKind(null)} footer={<><SaButton variant="outline" onClick={() => setModalKind(null)}>Cancel</SaButton><SaButton onClick={(e) => submitCat(e as unknown as FormEvent)}>Save</SaButton></>}>
        <form onSubmit={submitCat} className="space-y-3 text-xs">
          {formError && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{formError}</p>}
          <div><label className="mb-1 block font-semibold text-slate-700">Name *</label><input className="sa-input" value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} /></div>
          <div><label className="mb-1 block font-semibold text-slate-700">Department</label><select className="sa-select" value={catForm.departmentName} onChange={(e) => setCatForm({ ...catForm, departmentName: e.target.value })}>{store.departments.map((d) => <option key={d.id} value={d.name}>{d.name}</option>)}</select></div>
          <div><label className="mb-1 block font-semibold text-slate-700">Description</label><textarea rows={2} className="sa-textarea" value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} /></div>
        </form>
      </SaModal>
    </div>
  );
}
