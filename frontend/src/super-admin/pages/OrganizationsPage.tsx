import { useEffect, useMemo, useState, type FormEvent } from "react";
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
import { SaLiveOrganizationsPanel } from "@/super-admin/components/SaLiveDirectoryPanels";
import { exportRowsToCsv } from "@/super-admin/services/superAdminApi";
import {
  saActions,
  saSelectors,
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type {
  SaAssignmentStatus,
  SaOrganization,
  SaOrganizationStatus,
  SaOrganizationTeam,
} from "@/super-admin/types";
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

  useEffect(() => {
    void saActions.syncLiveOrganizations();
  }, []);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | SaOrganizationStatus>("all");
  const [sortBy, setSortBy] = useState<"name" | "date" | "users">("date");
  const [sortAsc, setSortAsc] = useState(false);
  const [page, setPage] = useState(1);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SaOrganization | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const selected = useMemo(
    () => (selectedId ? store.organizations.find((o) => o.id === selectedId) ?? null : null),
    [store.organizations, selectedId]
  );
  const [drawerTab, setDrawerTab] = useState<
    "overview" | "users" | "courses" | "memberships" | "teams" | "assignments" | "learning"
  >("overview");
  const [confirmAction, setConfirmAction] = useState<{
    org: SaOrganization;
    nextStatus: SaOrganizationStatus;
    title: string;
    message: string;
    tone: "primary" | "danger";
  } | null>(null);

  // Phase 4 drawer state: memberships, teams, assignments
  const [memberUserId, setMemberUserId] = useState("");
  const [memberTeamId, setMemberTeamId] = useState("");
  const [memberError, setMemberError] = useState<string | null>(null);
  const [leaveTarget, setLeaveTarget] = useState<{ id: string; userName: string; orgName: string } | null>(null);

  const [teamModalOpen, setTeamModalOpen] = useState(false);
  const [editingTeam, setEditingTeam] = useState<SaOrganizationTeam | null>(null);
  const [teamForm, setTeamForm] = useState({ name: "", description: "", leadUserId: "", status: "active" as "active" | "inactive" });
  const [teamError, setTeamError] = useState<string | null>(null);

  const [assignCourseId, setAssignCourseId] = useState("");
  const [assignTeamId, setAssignTeamId] = useState("");
  const [assignBatchId, setAssignBatchId] = useState("");
  const [assignDueDate, setAssignDueDate] = useState("");
  const [assignRecipientIds, setAssignRecipientIds] = useState<string[]>([]);
  const [assignError, setAssignError] = useState<string | null>(null);
  const [cancelAssignTarget, setCancelAssignTarget] = useState<{ id: string; courseTitle: string } | null>(null);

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
    const rawAdmins = form.assignedAdminsText.split(",").map((s) => s.trim()).filter(Boolean);
    if (rawAdmins.some((name) => name.length > 80)) {
      return setFormError("Each assigned admin name must be 80 characters or fewer.");
    }
    const seenAdmins = new Set<string>();
    const admins = rawAdmins.filter((name) => {
      const key = name.toLowerCase();
      if (seenAdmins.has(key)) return false;
      seenAdmins.add(key);
      return true;
    });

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
  const selectedMemberships = selected
    ? store.organizationMemberships.filter((m) => m.organizationId === selected.id)
    : [];
  const activeMemberships = selectedMemberships.filter((m) => m.status === "active");
  const formerMemberships = selectedMemberships.filter((m) => m.status === "left");
  const selectedTeams = selected ? store.teams.filter((t) => t.organizationId === selected.id) : [];
  const selectedAssignments = selected
    ? store.courseAssignments.filter((a) => a.organizationId === selected.id)
    : [];
  const selectedOverview = selected
    ? saSelectors.getOrganizationLearningOverview(store, selected.id)
    : null;
  const userById = useMemo(() => new Map(store.users.map((u) => [u.id, u])), [store.users]);
  const courseById = useMemo(() => new Map(store.courses.map((c) => [c.id, c])), [store.courses]);
  const eligibleAssignCourses = useMemo(
    () => store.courses.filter((c) => c.marketAvailability !== "marketplace_only"),
    [store.courses]
  );
  const activeMemberUserIds = new Set(activeMemberships.map((m) => m.userId));
  const addableUsers = selected
    ? store.users.filter((u) => !activeMemberUserIds.has(u.id))
    : [];

  const openCreateTeam = () => {
    setEditingTeam(null);
    setTeamForm({ name: "", description: "", leadUserId: "", status: "active" });
    setTeamError(null);
    setTeamModalOpen(true);
  };

  const openEditTeam = (team: SaOrganizationTeam) => {
    setEditingTeam(team);
    setTeamForm({
      name: team.name,
      description: team.description ?? "",
      leadUserId: team.leadUserId ?? "",
      status: team.status,
    });
    setTeamError(null);
    setTeamModalOpen(true);
  };

  const handleSaveTeam = (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    if (!teamForm.name.trim()) return setTeamError("Team name is required.");
    const res = editingTeam
      ? saActions.updateOrganizationTeam(
          editingTeam.id,
          {
            name: teamForm.name,
            description: teamForm.description,
            leadUserId: teamForm.leadUserId,
            status: teamForm.status,
          },
          actor
        )
      : saActions.createOrganizationTeam(
          {
            organizationId: selected.id,
            name: teamForm.name,
            description: teamForm.description,
            leadUserId: teamForm.leadUserId || undefined,
            status: teamForm.status,
          },
          actor
        );
    if (!res.ok) return setTeamError(res.error ?? "Could not save team.");
    setTeamModalOpen(false);
  };

  const handleAddMember = () => {
    if (!selected) return;
    if (!memberUserId) return setMemberError("Select a user to add to this organization.");
    const res = saActions.createOrganizationMembership(
      {
        userId: memberUserId,
        organizationId: selected.id,
        teamId: memberTeamId || undefined,
      },
      actor
    );
    if (!res.ok) return setMemberError(res.error ?? "Could not add member.");
    setMemberUserId("");
    setMemberTeamId("");
    setMemberError(null);
  };

  const handleCreateAssignment = () => {
    if (!selected) return;
    if (!assignCourseId) return setAssignError("Select an eligible course to assign.");
    const res = saActions.createOrganizationCourseAssignment(
      {
        organizationId: selected.id,
        courseId: assignCourseId,
        assignedToUserIds: assignRecipientIds,
        teamId: assignTeamId || undefined,
        batchId: assignBatchId || undefined,
        assignedBy: actor,
        dueDate: assignDueDate || undefined,
      },
      actor
    );
    if (!res.ok) return setAssignError(res.error ?? "Could not create assignment.");
    setAssignCourseId("");
    setAssignTeamId("");
    setAssignBatchId("");
    setAssignDueDate("");
    setAssignRecipientIds([]);
    setAssignError(null);
  };

  const handleAssignmentStatus = (id: string, status: SaAssignmentStatus) => {
    const res = saActions.updateCourseAssignmentStatus(id, status, actor);
    if (!res.ok) setAssignError(res.error ?? "Could not update assignment status.");
    else setAssignError(null);
  };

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

      <SaLiveOrganizationsPanel />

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
                          <SaButton size="sm" variant="outline" onClick={() => { setSelectedId(org.id); setDrawerTab("overview"); }}>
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
          <div>
            <label htmlFor="org-assigned-admins" className="mb-1 block font-semibold text-slate-700">Assigned Admins (comma-separated)</label>
            <input
              id="org-assigned-admins"
              className="sa-input"
              value={form.assignedAdminsText}
              onChange={(e) => setForm({ ...form, assignedAdminsText: e.target.value })}
              placeholder="e.g. Rohan Kulkarni, Meera Nair"
            />
            <p className="mt-1 text-[10px] text-slate-400">Duplicates are removed automatically. Leave blank if none assigned yet.</p>
          </div>
        </form>
      </SaModal>

      {/* Rich Details Drawer with Related Users & Courses */}
      <SaDrawer
        open={Boolean(selected)}
        title={selected?.name ?? ""}
        subtitle={`${selected?.code ?? ""} · Registered ${selected?.registrationDate ?? ""}`}
        onClose={() => setSelectedId(null)}
        footer={
          selected && (
            <>
              <SaButton variant="outline" onClick={() => setSelectedId(null)}>Close</SaButton>
              {canEdit && (
                <SaButton onClick={() => { const t = selected; setSelectedId(null); openEdit(t); }}>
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

            <div className="flex flex-wrap gap-1 border-b border-slate-200">
              {(["overview", "users", "courses", "memberships", "teams", "assignments", "learning"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setDrawerTab(t)}
                  className={`border-b-2 px-2.5 py-2 text-[11px] font-bold capitalize cursor-pointer ${
                    drawerTab === t ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500"
                  }`}
                >
                  {t}
                  {t === "users" ? ` (${selectedUsers.length})` : ""}
                  {t === "courses" ? ` (${selectedCourses.length})` : ""}
                  {t === "memberships" ? ` (${activeMemberships.length})` : ""}
                  {t === "teams" ? ` (${selectedTeams.length})` : ""}
                  {t === "assignments" ? ` (${selectedAssignments.length})` : ""}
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
                  <div className="flex justify-between gap-3 px-3.5 py-2.5">
                    <dt className="text-slate-500 shrink-0">Assigned Admins</dt>
                    <dd className="flex flex-wrap justify-end gap-1">
                      {selected.assignedAdmins.length > 0 ? (
                        selected.assignedAdmins.map((admin) => (
                          <SaBadge key={admin} tone="accent">{admin}</SaBadge>
                        ))
                      ) : (
                        <span className="text-slate-400">None assigned</span>
                      )}
                    </dd>
                  </div>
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

            {drawerTab === "memberships" && (
              <div className="space-y-3">
                {canEdit && (
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <p className="font-bold text-slate-900">Add Member to Organization</p>
                    {memberError && <p className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">{memberError}</p>}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <select aria-label="Select member to add" className="sa-select" value={memberUserId} onChange={(e) => { setMemberUserId(e.target.value); setMemberError(null); }}>
                        <option value="">Select existing user...</option>
                        {addableUsers.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.fullName} ({u.roleLabel}{!u.organizationId ? " · Individual" : ""})
                          </option>
                        ))}
                      </select>
                      <select aria-label="Initial team (optional)" className="sa-select" value={memberTeamId} onChange={(e) => setMemberTeamId(e.target.value)}>
                        <option value="">No team (optional)</option>
                        {selectedTeams.filter((t) => t.status === "active").map((t) => (
                          <option key={t.id} value={t.id}>{t.name}</option>
                        ))}
                      </select>
                    </div>
                    <SaButton size="sm" onClick={handleAddMember} disabled={!memberUserId}>Add Member</SaButton>
                  </div>
                )}

                <div>
                  <h3 className="mb-1.5 font-bold text-slate-900">Active Memberships ({activeMemberships.length})</h3>
                  {activeMemberships.length === 0 ? (
                    <p className="text-slate-500">No active memberships recorded for this organization.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {activeMemberships.map((m) => {
                        const memberUser = userById.get(m.userId);
                        return (
                          <div key={m.id} className="space-y-1.5 rounded-xl border border-slate-200 px-3 py-2">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <p className="font-semibold text-slate-900">{memberUser?.fullName ?? m.userId}</p>
                                <p className="text-[11px] text-slate-500">
                                  {memberUser?.roleLabel ?? m.role} · Joined {m.joinedAt}
                                  {m.teamName ? ` · Team: ${m.teamName}` : ""}
                                </p>
                              </div>
                              <SaBadge tone="success">Active</SaBadge>
                            </div>
                            {canEdit && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                                <select
                                  aria-label={`Team for ${memberUser?.fullName ?? m.userId}`}
                                  className="sa-select h-8 w-auto min-w-[140px] py-1 text-[11px]"
                                  value={m.teamId ?? ""}
                                  onChange={(e) => {
                                    const res = saActions.assignMemberToTeam(m.id, e.target.value || null, actor);
                                    if (!res.ok) setMemberError(res.error ?? "Could not update team.");
                                    else setMemberError(null);
                                  }}
                                >
                                  <option value="">No team</option>
                                  {selectedTeams.map((t) => (
                                    <option key={t.id} value={t.id}>{t.name}</option>
                                  ))}
                                </select>
                                <SaButton
                                  size="sm"
                                  variant="outline"
                                  onClick={() =>
                                    setLeaveTarget({
                                      id: m.id,
                                      userName: memberUser?.fullName ?? m.userId,
                                      orgName: selected.name,
                                    })
                                  }
                                >
                                  Record Exit
                                </SaButton>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div>
                  <h3 className="mb-1.5 font-bold text-slate-900">Former / Left Memberships ({formerMemberships.length})</h3>
                  {formerMemberships.length === 0 ? (
                    <p className="text-slate-500">No former membership history.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {formerMemberships.map((m) => {
                        const memberUser = userById.get(m.userId);
                        return (
                          <div key={m.id} className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2">
                            <div>
                              <p className="font-semibold text-slate-900">{memberUser?.fullName ?? m.userId}</p>
                              <p className="text-[11px] text-slate-500">
                                Joined {m.joinedAt} · Left {m.leftAt ?? "—"}
                                {m.teamName ? ` · Last Team: ${m.teamName}` : ""}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <SaBadge tone="neutral">Left</SaBadge>
                              {canEdit && (
                                <SaButton
                                  size="sm"
                                  variant="outline"
                                  onClick={() => {
                                    const res = saActions.updateOrganizationMembershipStatus(m.id, "active", actor);
                                    if (!res.ok) setMemberError(res.error ?? "Could not reactivate.");
                                  }}
                                >
                                  Reactivate
                                </SaButton>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            )}

            {drawerTab === "teams" && (
              <div className="space-y-3">
                {canEdit && (
                  <div className="flex justify-end">
                    <SaButton size="sm" onClick={openCreateTeam}>
                      <Plus className="size-3.5" /> Create Team
                    </SaButton>
                  </div>
                )}
                {selectedOverview && selectedOverview.teamSummaries.length === 0 ? (
                  <p className="text-slate-500">No teams created for this organization yet.</p>
                ) : (
                  <div className="space-y-2">
                    {(selectedOverview?.teamSummaries ?? []).map(({ team, memberCount, assignmentsCount }) => {
                      const lead = team.leadUserId ? userById.get(team.leadUserId) : undefined;
                      return (
                        <div key={team.id} className="rounded-xl border border-slate-200 px-3 py-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-slate-900">{team.name}</p>
                              {team.description && <p className="mt-0.5 text-[11px] text-slate-600">{team.description}</p>}
                              <p className="mt-1 text-[11px] text-slate-500">
                                Lead: {lead?.fullName ?? "Unassigned"} · {memberCount} active member(s) · {assignmentsCount} assigned course(s)
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <SaStatusBadge status={team.status} />
                              {canEdit && (
                                <SaButton size="sm" variant="outline" onClick={() => openEditTeam(team)}>
                                  Edit
                                </SaButton>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {drawerTab === "assignments" && (
              <div className="space-y-3">
                {canEdit && (
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                    <p className="font-bold text-slate-900">Assign Course to Organization</p>
                    <p className="text-[10px] text-slate-500">
                      Only Organization-Only and Shared (Both Markets) courses can be assigned. Assignments are separate from individual marketplace enrollments.
                    </p>
                    {assignError && <p className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">{assignError}</p>}
                    <select aria-label="Select eligible course" className="sa-select" value={assignCourseId} onChange={(e) => { setAssignCourseId(e.target.value); setAssignError(null); }}>
                      <option value="">Select eligible course...</option>
                      {eligibleAssignCourses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title} ({c.marketAvailability === "both" ? "Both Markets" : "Org Only"})
                        </option>
                      ))}
                    </select>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <select aria-label="Assign to team (optional)" className="sa-select" value={assignTeamId} onChange={(e) => setAssignTeamId(e.target.value)}>
                        <option value="">No team</option>
                        {selectedTeams.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                      <select aria-label="Assign to batch (optional)" className="sa-select" value={assignBatchId} onChange={(e) => setAssignBatchId(e.target.value)}>
                        <option value="">No batch</option>
                        {store.batches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                      </select>
                      <input type="date" aria-label="Assignment due date" className="sa-input" value={assignDueDate} onChange={(e) => setAssignDueDate(e.target.value)} />
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-semibold text-slate-700">Recipients (Active Members)</p>
                      {activeMemberships.length === 0 ? (
                        <p className="text-[11px] text-slate-500">Add active members in the Memberships tab first.</p>
                      ) : (
                        <div className="flex max-h-28 flex-wrap gap-2 overflow-y-auto rounded-lg border border-slate-200 bg-white p-2">
                          {activeMemberships.map((m) => {
                            const u = userById.get(m.userId);
                            const checked = assignRecipientIds.includes(m.userId);
                            return (
                              <label key={m.id} className="inline-flex items-center gap-1.5 text-[11px] text-slate-700">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setAssignRecipientIds((prev) =>
                                      checked ? prev.filter((id) => id !== m.userId) : [...prev, m.userId]
                                    )
                                  }
                                />
                                {u?.fullName ?? m.userId}
                              </label>
                            );
                          })}
                        </div>
                      )}
                    </div>
                    <SaButton size="sm" onClick={handleCreateAssignment}>Assign Course</SaButton>
                  </div>
                )}

                <div className="space-y-2">
                  {selectedAssignments.length === 0 ? (
                    <p className="text-slate-500">No course assignments recorded for this organization.</p>
                  ) : (
                    selectedAssignments.map((a) => {
                      const crs = courseById.get(a.courseId);
                      const team = a.teamId ? selectedTeams.find((t) => t.id === a.teamId) : undefined;
                      return (
                        <div key={a.id} className="space-y-1.5 rounded-xl border border-slate-200 px-3 py-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <p className="truncate font-semibold text-slate-900">{crs?.title ?? a.courseId}</p>
                              <p className="text-[11px] text-slate-500">
                                {a.assignedToUserIds.length} learner(s)
                                {team ? ` · Team: ${team.name}` : ""}
                                {a.dueDate ? ` · Due ${a.dueDate}` : ""}
                              </p>
                            </div>
                            <SaBadge
                              tone={
                                a.status === "completed"
                                  ? "success"
                                  : a.status === "in_progress"
                                    ? "info"
                                    : a.status === "cancelled"
                                      ? "neutral"
                                      : "warning"
                              }
                            >
                              {a.status.replace(/_/g, " ")}
                            </SaBadge>
                          </div>
                          {canEdit && a.status !== "cancelled" && a.status !== "completed" && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {a.status === "assigned" && (
                                <SaButton size="sm" variant="outline" onClick={() => handleAssignmentStatus(a.id, "in_progress")}>
                                  Mark In Progress
                                </SaButton>
                              )}
                              <SaButton size="sm" variant="outline" onClick={() => handleAssignmentStatus(a.id, "completed")}>
                                Mark Completed
                              </SaButton>
                              <SaButton
                                size="sm"
                                variant="danger"
                                onClick={() => setCancelAssignTarget({ id: a.id, courseTitle: crs?.title ?? a.courseId })}
                              >
                                Cancel Assignment
                              </SaButton>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            )}

            {drawerTab === "learning" && selectedOverview && (
              <div className="space-y-3">
                <p className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-[11px] text-indigo-900">
                  Metrics reflect organization memberships, course assignments, and <strong>organization-assigned</strong> enrollments only. Individual marketplace activity is excluded.
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                    <p className="text-base font-bold text-slate-900">{selectedOverview.totalOrgLearners}</p>
                    <p className="text-[10px] font-semibold text-slate-500">Org Learners</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                    <p className="text-base font-bold text-slate-900">{selectedOverview.activeMemberships}</p>
                    <p className="text-[10px] font-semibold text-slate-500">Active Members</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                    <p className="text-base font-bold text-slate-900">{selectedOverview.formerMemberships}</p>
                    <p className="text-[10px] font-semibold text-slate-500">Former Members</p>
                  </div>
                  <div className="rounded-xl bg-slate-50 p-2.5 text-center">
                    <p className="text-base font-bold text-slate-900">
                      {selectedOverview.averageProgressPct !== null ? `${selectedOverview.averageProgressPct}%` : "N/A"}
                    </p>
                    <p className="text-[10px] font-semibold text-slate-500">Avg Progress</p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded-lg border border-slate-200 p-2 text-center"><p className="font-bold text-slate-900">{selectedOverview.totalAssignments}</p><p className="text-[10px] text-slate-500">Total Assigned</p></div>
                  <div className="rounded-lg border border-slate-200 p-2 text-center"><p className="font-bold text-indigo-700">{selectedOverview.inProgressAssignments}</p><p className="text-[10px] text-slate-500">In Progress</p></div>
                  <div className="rounded-lg border border-slate-200 p-2 text-center"><p className="font-bold text-emerald-700">{selectedOverview.completedAssignments}</p><p className="text-[10px] text-slate-500">Completed</p></div>
                  <div className="rounded-lg border border-slate-200 p-2 text-center"><p className="font-bold text-slate-600">{selectedOverview.cancelledAssignments}</p><p className="text-[10px] text-slate-500">Cancelled</p></div>
                </div>
                <div>
                  <h3 className="mb-1.5 font-bold text-slate-900">Org-Assigned Learner Progress ({selectedOverview.orgEnrollments.length})</h3>
                  {selectedOverview.orgEnrollments.length === 0 ? (
                    <p className="text-slate-500">No organization-assigned enrollment records yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedOverview.orgEnrollments.map((e) => (
                        <div key={e.id} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2">
                          <div className="min-w-0 pr-2">
                            <p className="truncate font-semibold text-slate-900">{e.studentName}</p>
                            <p className="truncate text-[11px] text-slate-500">{e.courseTitle}</p>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="font-bold text-slate-900">{e.progressPct}%</p>
                            <p className="text-[10px] capitalize text-slate-500">{e.status}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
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

      <SaConfirmDialog
        open={Boolean(leaveTarget)}
        title="Record Organization Exit"
        message={`Mark ${leaveTarget?.userName ?? ""} as left from ${leaveTarget?.orgName ?? ""}? Their user account, membership history, and personal marketplace enrollments will be preserved.`}
        confirmLabel="Record Exit"
        tone="danger"
        onCancel={() => setLeaveTarget(null)}
        onConfirm={() => {
          if (leaveTarget) saActions.leaveOrganization(leaveTarget.id, actor);
          setLeaveTarget(null);
        }}
      />

      <SaConfirmDialog
        open={Boolean(cancelAssignTarget)}
        title="Cancel Course Assignment"
        message={`Cancel the assignment for "${cancelAssignTarget?.courseTitle ?? ""}"? History will be preserved as cancelled.`}
        confirmLabel="Cancel Assignment"
        tone="danger"
        onCancel={() => setCancelAssignTarget(null)}
        onConfirm={() => {
          if (cancelAssignTarget) handleAssignmentStatus(cancelAssignTarget.id, "cancelled");
          setCancelAssignTarget(null);
        }}
      />

      <SaModal
        open={teamModalOpen}
        title={editingTeam ? `Edit Team: ${editingTeam.name}` : "Create Organization Team"}
        description={selected ? `Team belongs to ${selected.name}.` : ""}
        onClose={() => setTeamModalOpen(false)}
        footer={
          <>
            <SaButton variant="outline" onClick={() => setTeamModalOpen(false)}>Cancel</SaButton>
            <SaButton onClick={(e) => handleSaveTeam(e as unknown as FormEvent)}>
              {editingTeam ? "Save Team" : "Create Team"}
            </SaButton>
          </>
        }
      >
        <form onSubmit={handleSaveTeam} className="space-y-3 text-xs">
          {teamError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{teamError}</div>}
          <div>
            <label htmlFor="sa-team-name" className="mb-1 block font-semibold text-slate-700">Team Name *</label>
            <input id="sa-team-name" className="sa-input" value={teamForm.name} onChange={(e) => setTeamForm({ ...teamForm, name: e.target.value })} placeholder="e.g. Platform Engineering Cohort" />
          </div>
          <div>
            <label htmlFor="sa-team-desc" className="mb-1 block font-semibold text-slate-700">Description</label>
            <textarea id="sa-team-desc" rows={2} className="sa-textarea" value={teamForm.description} onChange={(e) => setTeamForm({ ...teamForm, description: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="sa-team-lead" className="mb-1 block font-semibold text-slate-700">Team Lead (optional)</label>
              <select id="sa-team-lead" className="sa-select" value={teamForm.leadUserId} onChange={(e) => setTeamForm({ ...teamForm, leadUserId: e.target.value })}>
                <option value="">Unassigned</option>
                {activeMemberships.map((m) => {
                  const u = userById.get(m.userId);
                  return <option key={m.id} value={m.userId}>{u?.fullName ?? m.userId}</option>;
                })}
              </select>
            </div>
            <div>
              <label htmlFor="sa-team-status" className="mb-1 block font-semibold text-slate-700">Status</label>
              <select id="sa-team-status" className="sa-select" value={teamForm.status} onChange={(e) => setTeamForm({ ...teamForm, status: e.target.value as "active" | "inactive" })}>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
          </div>
        </form>
      </SaModal>
    </div>
  );
}
