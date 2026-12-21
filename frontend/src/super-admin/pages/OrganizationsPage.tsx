import { useMemo, useState, type FormEvent } from "react";
import {
  ArrowUpDown,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  Eye,
  Plus,
  Search,
  XCircle,
} from "lucide-react";

import { useAuth } from "@/context/useAuth";
import {
  SaBadge,
  SaButton,
  SaConfirmDialog,
  SaDrawer,
  SaEmptyState,
  SaModal,
  SaNoticeBanner,
  SaPageHeader,
  SaPagination,
  SaSourceBadge,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import { exportRowsToCsv } from "@/super-admin/services/superAdminApi";
import {
  saActions,
  saSelectors,
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type { SaOrganization, SaOrganizationStatus } from "@/super-admin/types";
import { isValidEmail, isValidPhone } from "@/super-admin/utils/validation";

const EMPTY_FORM = {
  name: "",
  description: "",
  contactPerson: "",
  contactEmail: "",
  contactPhone: "",
  address: "",
  planId: "plan-basic",
  logoColor: "#4F46E5",
  assignedAdminsText: "",
};

export function OrganizationsPage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";
  const canCreate = useSaPermission("organizations", "create");
  const canEdit = useSaPermission("organizations", "edit");
  const canApprove = useSaPermission("organizations", "approve");
  const pageSize = store.settings.preferences.rowsPerPage || 6;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | SaOrganizationStatus>("all");
  const [sortBy, setSortBy] = useState<"name" | "date" | "users">("date");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SaOrganization | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const [selected, setSelected] = useState<SaOrganization | null>(null);
  const [drawerTab, setDrawerTab] = useState<"overview" | "users" | "courses">("overview");
  const [confirmAction, setConfirmAction] = useState<{
    org: SaOrganization;
    nextStatus: SaOrganizationStatus;
    title: string;
    message: string;
    tone: "primary" | "danger";
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = store.organizations.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (!q) return true;
      return (
        o.name.toLowerCase().includes(q) ||
        o.code.toLowerCase().includes(q) ||
        o.contactPerson.toLowerCase().includes(q) ||
        o.contactEmail.toLowerCase().includes(q) ||
        o.planName.toLowerCase().includes(q)
      );
    });
    return [...list].sort((a, b) => {
      let cmp = 0;
      if (sortBy === "name") cmp = a.name.localeCompare(b.name);
      else if (sortBy === "users") {
        cmp = saSelectors.getOrganizationStats(store, a.id).totalUsers - saSelectors.getOrganizationStats(store, b.id).totalUsers;
      } else {
        cmp = a.registrationDate.localeCompare(b.registrationDate);
      }
      return sortAsc ? cmp : -cmp;
    });
  }, [store, search, statusFilter, sortBy, sortAsc]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const toggleSort = (col: "name" | "date" | "users") => {
    if (sortBy === col) setSortAsc((p) => !p);
    else {
      setSortBy(col);
      setSortAsc(col === "name");
    }
  };

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (org: SaOrganization) => {
    setEditing(org);
    setForm({
      name: org.name,
      description: org.description,
      contactPerson: org.contactPerson,
      contactEmail: org.contactEmail,
      contactPhone: org.contactPhone,
      address: org.address,
      planId: org.planId,
      logoColor: org.logoColor,
      assignedAdminsText: org.assignedAdmins.join(", "),
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return setFormError("Organization name is required.");
    if (!form.contactPerson.trim()) return setFormError("Contact person is required.");
    if (!isValidEmail(form.contactEmail)) return setFormError("Enter a valid contact email address.");
    if (!isValidPhone(form.contactPhone)) return setFormError("Enter a valid phone number (7–20 digits/symbols).");

    const plan = store.plans.find((p) => p.id === form.planId) ?? store.plans[0];
    const admins = form.assignedAdminsText.split(",").map((s) => s.trim()).filter(Boolean);

    if (editing) {
      const res = saActions.updateOrganization(
        editing.id,
        {
          name: form.name.trim(),
          description: form.description.trim(),
          contactPerson: form.contactPerson.trim(),
          contactEmail: form.contactEmail.trim(),
          contactPhone: form.contactPhone.trim(),
          address: form.address.trim(),
          logoColor: form.logoColor,
          assignedAdmins: admins,
          planId: plan.id,
          planName: plan.tier,
        },
        actor
      );
      if (!res.ok) return setFormError(res.error ?? "Failed to update organization.");
    } else {
      const renewalDate = new Date(Date.now() + (plan.durationDays || 365) * 86400000).toISOString().slice(0, 10);
      const res = saActions.createOrganization(
        {
          name: form.name.trim(),
          description: form.description.trim() || "Tenant organization on HRX SOFTWARE SOLUTION.",
          contactPerson: form.contactPerson.trim(),
          contactEmail: form.contactEmail.trim(),
          contactPhone: form.contactPhone.trim(),
          address: form.address.trim(),
          logoColor: form.logoColor,
          status: "active",
          assignedAdmins: admins,
          planId: plan.id,
          planName: plan.tier,
          subscriptionStatus: "active",
          renewalDate,
        },
        actor
      );
      if (!res.ok) return setFormError(res.error ?? "Failed to create organization.");
    }
    setModalOpen(false);
  };

  const selectedStats = selected ? saSelectors.getOrganizationStats(store, selected.id) : null;
  const selectedUsers = selected ? store.users.filter((u) => u.organizationId === selected.id) : [];
  const selectedCourses = selected ? store.courses.filter((c) => c.organizationId === selected.id) : [];

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Organization Management"
        description="Complete tenant CRUD with unique validation, derived user/course statistics, and non-destructive status management."
        actions={
          <>
            <SaButton
              variant="outline"
              onClick={() =>
                exportRowsToCsv(
                  "hrx-organizations.csv",
                  ["Code", "Name", "Contact Person", "Email", "Status", "Plan", "Instructors", "Students", "Courses"],
                  filtered.map((o) => {
                    const st = saSelectors.getOrganizationStats(store, o.id);
                    return [o.code, o.name, o.contactPerson, o.contactEmail, o.status, o.planName, st.instructors, st.students, st.courses];
                  })
                )
              }
            >
              <Download className="size-3.5" />
              Export CSV
            </SaButton>
            {canCreate && (
              <SaButton onClick={openCreate}>
                <Plus className="size-3.5" />
                New Organization
              </SaButton>
            )}
          </>
        }
      />

      <SaNoticeBanner tone="info" title="Derived Relational Statistics">
        Instructor, student, and course counts below are dynamically computed from actual prototype User and Course records. Deactivating an organization preserves all linked users and courses.
      </SaNoticeBanner>

      <div className="sa-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, code, contact, email..."
            className="sa-input pl-9"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["all", "active", "pending", "inactive", "rejected"] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setStatusFilter(st);
                setPage(1);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${
                statusFilter === st ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {paged.length === 0 ? (
        <SaEmptyState icon={Building2} title="No organizations found" description="Adjust search/status filters or create a new organization." />
      ) : (
        <div className="sa-surface space-y-3 p-4">
          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead>
                <tr>
                  <th>
                    <button type="button" onClick={() => toggleSort("name")} className="inline-flex items-center gap-1 cursor-pointer">
                      Organization <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th>Status</th>
                  <th>Plan</th>
                  <th>
                    <button type="button" onClick={() => toggleSort("users")} className="inline-flex items-center gap-1 cursor-pointer">
                      Users (Derived) <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th>Courses</th>
                  <th>
                    <button type="button" onClick={() => toggleSort("date")} className="inline-flex items-center gap-1 cursor-pointer">
                      Registered <ArrowUpDown className="size-3" />
                    </button>
                  </th>
                  <th>Source</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {paged.map((org) => {
                  const st = saSelectors.getOrganizationStats(store, org.id);
                  return (
                    <tr key={org.id} className={org.status === "inactive" ? "opacity-80 bg-slate-50/40" : ""}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl text-xs font-bold text-white" style={{ backgroundColor: org.logoColor }}>
                            {org.logoInitials}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900">{org.name}</p>
                            <p className="text-[11px] text-slate-500">{org.code} · {org.contactPerson}</p>
                          </div>
                        </div>
                      </td>
                      <td><SaStatusBadge status={org.status} /></td>
                      <td>
                        <span className="font-semibold text-slate-800">{org.planName}</span>
                        <p className="text-[10px] text-slate-500 capitalize">{org.subscriptionStatus}</p>
                      </td>
                      <td>
                        <span className="font-semibold text-slate-900">{st.totalUsers}</span>
                        <p className="text-[10px] text-slate-500">{st.instructors} inst · {st.students} stu</p>
                      </td>
                      <td>{st.courses}</td>
                      <td className="text-xs text-slate-500 whitespace-nowrap">{org.registrationDate}</td>
                      <td><SaSourceBadge source={org.source} /></td>
                      <td>
                        <div className="flex items-center justify-end gap-1.5">
                          <SaButton size="sm" variant="outline" onClick={() => { setSelected(org); setDrawerTab("overview"); }}>
                            <Eye className="size-3.5" /> View
                          </SaButton>
                          {canEdit && (
                            <SaButton size="sm" variant="outline" onClick={() => openEdit(org)}>
                              <Edit3 className="size-3.5" /> Edit
                            </SaButton>
                          )}
                          {canApprove && org.status === "pending" && (
                            <>
                              <SaButton size="sm" onClick={() => setConfirmAction({ org, nextStatus: "active", title: "Approve Organization", message: `Approve ${org.name}? Plan ${org.planName} will be activated.`, tone: "primary" })}>
                                <CheckCircle2 className="size-3.5" /> Approve
                              </SaButton>
                              <SaButton size="sm" variant="danger" onClick={() => setConfirmAction({ org, nextStatus: "rejected", title: "Reject Organization", message: `Reject registration request for ${org.name}?`, tone: "danger" })}>
                                <XCircle className="size-3.5" /> Reject
                              </SaButton>
                            </>
                          )}
                          {canEdit && org.status === "active" && (
                            <SaButton size="sm" variant="outline" onClick={() => setConfirmAction({ org, nextStatus: "inactive", title: "Deactivate Organization", message: `Deactivate ${org.name}? Related users (${st.totalUsers}) and courses (${st.courses}) will NOT be deleted.`, tone: "danger" })}>
                              Deactivate
                            </SaButton>
                          )}
                          {canEdit && org.status === "inactive" && (
                            <SaButton size="sm" variant="outline" onClick={() => setConfirmAction({ org, nextStatus: "active", title: "Activate Organization", message: `Reactivate ${org.name}?`, tone: "primary" })}>
                              Activate
                            </SaButton>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <SaPagination page={currentPage} totalPages={totalPages} totalItems={filtered.length} onPageChange={setPage} />
        </div>
      )}

      {/* Create / Edit Modal */}
      <SaModal
        open={modalOpen}
        title={editing ? `Edit ${editing.name}` : "Create Organization"}
        description="Organization name and contact email must be unique across the platform."
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <SaButton variant="outline" onClick={() => setModalOpen(false)}>Cancel</SaButton>
            <SaButton onClick={(e) => handleSubmit(e as unknown as FormEvent)}>
              {editing ? "Save Changes" : "Create Organization"}
            </SaButton>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {formError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</div>}
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Organization Name *</label>
            <input className="sa-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Horizon AI Academy" />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Contact Person *</label>
            <input className="sa-input" value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} placeholder="e.g. Anjali Rao" />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Contact Email *</label>
              <input type="email" className="sa-input" value={form.contactEmail} onChange={(e) => setForm({ ...form, contactEmail: e.target.value })} placeholder="ops@horizonai.example" />
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Contact Phone</label>
              <input className="sa-input" value={form.contactPhone} onChange={(e) => setForm({ ...form, contactPhone: e.target.value })} placeholder="+91 80 4120 8800" />
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Description</label>
            <textarea rows={2} className="sa-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Address</label>
            <input className="sa-input" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Assigned Plan (Simulated)</label>
              <select className="sa-select" value={form.planId} onChange={(e) => setForm({ ...form, planId: e.target.value })}>
                {store.plans.filter((p) => p.status === "active").map((p) => (
                  <option key={p.id} value={p.id}>{p.name} ({p.tier})</option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Logo Accent</label>
              <input type="color" className="sa-input h-9 p-1" value={form.logoColor} onChange={(e) => setForm({ ...form, logoColor: e.target.value })} />
            </div>
          </div>
        </form>
      </SaModal>

      {/* Rich Details Drawer with Related Users & Courses */}
      <SaDrawer
        open={Boolean(selected)}
        title={selected?.name ?? ""}
        subtitle={`${selected?.code ?? ""} · Registered ${selected?.registrationDate ?? ""}`}
        onClose={() => setSelected(null)}
        footer={
          selected && (
            <>
              <SaButton variant="outline" onClick={() => setSelected(null)}>Close</SaButton>
              {canEdit && (
                <SaButton onClick={() => { const t = selected; setSelected(null); openEdit(t); }}>
                  Edit Details
                </SaButton>
              )}
            </>
          )
        }
      >
        {selected && selectedStats && (
          <div className="space-y-4 text-xs">
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-2xl text-base font-bold text-white" style={{ backgroundColor: selected.logoColor }}>
                {selected.logoInitials}
              </span>
              <div className="flex flex-wrap gap-2">
                <SaStatusBadge status={selected.status} />
                <SaBadge tone="accent">{selected.planName}</SaBadge>
                <SaSourceBadge source={selected.source} />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-slate-50 p-3 text-center">
                <p className="text-lg font-bold text-slate-900">{selectedStats.instructors}</p>
                <p className="text-[10px] font-semibold uppercase text-slate-500">Instructors</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 text-center">
                <p className="text-lg font-bold text-slate-900">{selectedStats.students}</p>
                <p className="text-[10px] font-semibold uppercase text-slate-500">Students</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3 text-center">
                <p className="text-lg font-bold text-slate-900">{selectedStats.courses}</p>
                <p className="text-[10px] font-semibold uppercase text-slate-500">Courses</p>
              </div>
            </div>

            <div className="flex gap-1 border-b border-slate-200">
              {(["overview", "users", "courses"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDrawerTab(t)}
                  className={`border-b-2 px-3 py-2 font-bold capitalize cursor-pointer ${
                    drawerTab === t ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500"
                  }`}
                >
                  {t} {t === "users" ? `(${selectedUsers.length})` : t === "courses" ? `(${selectedCourses.length})` : ""}
                </button>
              ))}
            </div>

            {drawerTab === "overview" && (
              <>
                <p className="leading-relaxed text-slate-600">{selected.description}</p>
                <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Contact Person</dt><dd className="font-medium text-slate-900">{selected.contactPerson}</dd></div>
                  <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Email</dt><dd className="font-medium text-slate-900">{selected.contactEmail}</dd></div>
                  <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Phone</dt><dd className="font-medium text-slate-900">{selected.contactPhone || "—"}</dd></div>
                  <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Address</dt><dd className="text-right font-medium text-slate-900">{selected.address || "—"}</dd></div>
                  <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Renewal (Simulated)</dt><dd className="font-semibold text-indigo-700">{selected.renewalDate}</dd></div>
                </dl>
              </>
            )}

            {drawerTab === "users" && (
              <div className="space-y-2">
                {selectedUsers.length === 0 ? (
                  <p className="text-slate-500">No users currently linked to this organization.</p>
                ) : (
                  selectedUsers.map((u) => (
                    <div key={u.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                      <div>
                        <p className="font-semibold text-slate-900">{u.fullName}</p>
                        <p className="text-[11px] text-slate-500">{u.roleLabel} · {u.email}</p>
                      </div>
                      <SaStatusBadge status={u.status} />
                    </div>
                  ))
                )}
              </div>
            )}

            {drawerTab === "courses" && (
              <div className="space-y-2">
                {selectedCourses.length === 0 ? (
                  <p className="text-slate-500">No courses currently linked to this organization.</p>
                ) : (
                  selectedCourses.map((c) => (
                    <div key={c.id} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2">
                      <div className="min-w-0 pr-2">
                        <p className="truncate font-semibold text-slate-900">{c.title}</p>
                        <p className="text-[11px] text-slate-500">{c.instructorName} · {c.category}</p>
                      </div>
                      <SaStatusBadge status={c.status} />
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </SaDrawer>

      <SaConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title ?? ""}
        message={confirmAction?.message ?? ""}
        tone={confirmAction?.tone}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          if (confirmAction) saActions.setOrganizationStatus(confirmAction.org.id, confirmAction.nextStatus, actor);
          setConfirmAction(null);
        }}
      />
    </div>
  );
}
