import { useMemo, useState, type FormEvent } from "react";
import { Download, Edit3, Eye, Plus, Search, Users } from "lucide-react";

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
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type { SaUser, SaUserRole, SaUserStatus } from "@/super-admin/types";
import { isValidEmail, isValidPhone } from "@/super-admin/utils/validation";

const ROLE_LABELS: Record<SaUserRole, string> = {
  super_admin: "Super Admin",
  org_admin: "Organization Admin",
  instructor: "Instructor",
  student: "Student",
};

export function UsersPage() {
  const { user: authUser } = useAuth();
  const store = useSaStore();
  const actor = authUser?.full_name || authUser?.email || "Super Admin";
  const canCreate = useSaPermission("users", "create");
  const canEdit = useSaPermission("users", "edit");
  const pageSize = store.settings.preferences.rowsPerPage || 8;

  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | SaUserRole>("all");
  const [orgFilter, setOrgFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | SaUserStatus>("all");
  const [page, setPage] = useState(1);

  const [selected, setSelected] = useState<SaUser | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SaUser | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    role: "student" as SaUserRole,
    organizationId: store.organizations[0]?.id ?? "org-hrx-core",
    phone: "",
    notes: "",
  });

  const [confirmState, setConfirmState] = useState<{
    user: SaUser;
    nextStatus: SaUserStatus;
    title: string;
    message: string;
    tone: "primary" | "danger";
  } | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.users.filter((u) => {
      if (roleFilter !== "all" && u.role !== roleFilter) return false;
      if (orgFilter !== "all" && u.organizationId !== orgFilter) return false;
      if (statusFilter !== "all" && u.status !== statusFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.userCode.toLowerCase().includes(q) ||
        u.organizationName.toLowerCase().includes(q)
      );
    });
  }, [store.users, search, roleFilter, orgFilter, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const openCreate = () => {
    setEditing(null);
    setForm({
      fullName: "",
      email: "",
      role: "student",
      organizationId: store.organizations[0]?.id ?? "org-hrx-core",
      phone: "",
      notes: "",
    });
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (u: SaUser) => {
    setEditing(u);
    setForm({
      fullName: u.fullName,
      email: u.email,
      role: u.role,
      organizationId: u.organizationId,
      phone: u.phone ?? "",
      notes: u.notes ?? "",
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) return setFormError("Full name is required.");
    if (!isValidEmail(form.email)) return setFormError("Enter a valid email address.");
    if (!isValidPhone(form.phone)) return setFormError("Enter a valid phone number.");
    const org = store.organizations.find((o) => o.id === form.organizationId);
    if (!org) return setFormError("Select a valid organization.");

    if (editing) {
      saActions.updateUser(
        editing.id,
        {
          fullName: form.fullName.trim(),
          organizationId: form.organizationId,
          organizationName: org.name,
          phone: form.phone.trim(),
          notes: form.notes.trim(),
        },
        actor
      );
    } else {
      const res = saActions.createUser(
        {
          fullName: form.fullName.trim(),
          email: form.email.trim().toLowerCase(),
          role: form.role,
          roleLabel: ROLE_LABELS[form.role],
          organizationId: form.organizationId,
          organizationName: org.name,
          status: store.settings.users.defaultAccountStatus === "pending" ? "inactive" : "active",
          phone: form.phone.trim(),
          notes: form.notes.trim(),
        },
        actor
      );
      if (!res.ok) return setFormError(res.error ?? "Could not create user.");
    }
    setModalOpen(false);
  };

  const selectedActivity = selected
    ? store.auditLogs.filter((l) => l.entityId === selected.id || l.affectedEntity.includes(selected.userCode) || l.affectedEntity.includes(selected.fullName))
    : [];
  const selectedTickets = selected
    ? store.tickets.filter((t) => t.requesterId === selected.id || t.requesterEmail === selected.email)
    : [];

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="User Management"
        description="Prototype directory for Super Admins, Organization Admins, Instructors, and Students linked to organizations."
        actions={
          <>
            <SaButton
              variant="outline"
              onClick={() =>
                exportRowsToCsv(
                  "hrx-users.csv",
                  ["User ID", "Name", "Email", "Role", "Organization", "Status", "Registered", "Last Active"],
                  filtered.map((u) => [u.userCode, u.fullName, u.email, u.roleLabel, u.organizationName, u.status, u.registrationDate, u.lastActive])
                )
              }
            >
              <Download className="size-3.5" /> Export CSV
            </SaButton>
            {canCreate && (
              <SaButton onClick={openCreate}>
                <Plus className="size-3.5" /> Add Demo User
              </SaButton>
            )}
          </>
        }
      />

      <SaNoticeBanner tone="info" title="Prototype Directory Isolation">
        Changes here persist locally and automatically update Dashboard counts, Organization statistics, Subscription seat counts, and Audit Logs. Live Django authentication accounts are never mutated.
      </SaNoticeBanner>

      <div className="sa-surface grid grid-cols-1 gap-3 p-4 md:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
          <input type="search" className="sa-input pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name, email, ID..." />
        </div>
        <select aria-label="Filter by role" className="sa-select" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value as "all" | SaUserRole); setPage(1); }}>
          <option value="all">All Roles</option>
          <option value="super_admin">Super Admins</option>
          <option value="org_admin">Organization Admins</option>
          <option value="instructor">Instructors</option>
          <option value="student">Students</option>
        </select>
        <select aria-label="Filter by organization" className="sa-select" value={orgFilter} onChange={(e) => { setOrgFilter(e.target.value); setPage(1); }}>
          <option value="all">All Organizations</option>
          {store.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
        </select>
        <select aria-label="Filter by status" className="sa-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as "all" | SaUserStatus); setPage(1); }}>
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="suspended">Suspended</option>
        </select>
      </div>

      {paged.length === 0 ? (
        <SaEmptyState icon={Users} title="No matching users" description="Adjust role, organization, or status filters." />
      ) : (
        <div className="sa-surface space-y-3 p-4">
          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead>
                <tr><th>User</th><th>Role</th><th>Organization</th><th>Status</th><th>Last Active</th><th>Source</th><th className="text-right">Actions</th></tr>
              </thead>
              <tbody>
                {paged.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <p className="font-semibold text-slate-900">{u.fullName}</p>
                      <p className="text-[11px] text-slate-500">{u.userCode} · {u.email}</p>
                    </td>
                    <td>
                      <SaBadge tone={u.role === "super_admin" ? "violet" : u.role === "org_admin" ? "accent" : u.role === "instructor" ? "info" : "neutral"}>
                        {u.roleLabel}
                      </SaBadge>
                    </td>
                    <td>{u.organizationName}</td>
                    <td><SaStatusBadge status={u.status} /></td>
                    <td className="text-xs text-slate-500 whitespace-nowrap">{u.lastActive}</td>
                    <td><SaSourceBadge source={u.source} /></td>
                    <td>
                      <div className="flex items-center justify-end gap-1.5">
                        <SaButton size="sm" variant="outline" onClick={() => setSelected(u)}><Eye className="size-3.5" /> Profile</SaButton>
                        {canEdit && <SaButton size="sm" variant="outline" onClick={() => openEdit(u)}><Edit3 className="size-3.5" /> Edit</SaButton>}
                        {canEdit && u.role !== "super_admin" && u.status === "active" && (
                          <SaButton size="sm" variant="danger" onClick={() => setConfirmState({ user: u, nextStatus: "suspended", title: "Suspend User Account", message: `Suspend ${u.fullName} (${u.email})? This logs both an Audit entry and a Security event.`, tone: "danger" })}>
                            Suspend
                          </SaButton>
                        )}
                        {canEdit && u.role !== "super_admin" && u.status !== "active" && (
                          <SaButton size="sm" onClick={() => setConfirmState({ user: u, nextStatus: "active", title: "Reactivate Account", message: `Restore active status for ${u.fullName}?`, tone: "primary" })}>
                            Reactivate
                          </SaButton>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SaPagination page={currentPage} totalPages={totalPages} totalItems={filtered.length} onPageChange={setPage} />
        </div>
      )}

      <SaModal
        open={modalOpen}
        title={editing ? `Edit ${editing.fullName}` : "Add Demo User"}
        description="Emails must be unique across the prototype directory."
        onClose={() => setModalOpen(false)}
        footer={
          <>
            <SaButton variant="outline" onClick={() => setModalOpen(false)}>Cancel</SaButton>
            <SaButton onClick={(e) => handleSubmit(e as unknown as FormEvent)}>{editing ? "Save Changes" : "Create User"}</SaButton>
          </>
        }
      >
        <form onSubmit={handleSubmit} className="space-y-3 text-xs">
          {formError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</div>}
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Full Name *</label>
            <input className="sa-input" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Email *</label>
            <input type="email" className="sa-input" disabled={Boolean(editing)} value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Role</label>
              <select className="sa-select" disabled={Boolean(editing)} value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as SaUserRole })}>
                <option value="student">Student</option>
                <option value="instructor">Instructor</option>
                <option value="org_admin">Organization Admin</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-semibold text-slate-700">Organization</label>
              <select className="sa-select" value={form.organizationId} onChange={(e) => setForm({ ...form, organizationId: e.target.value })}>
                {store.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Phone</label>
            <input className="sa-input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Notes</label>
            <textarea rows={2} className="sa-textarea" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
        </form>
      </SaModal>

      <SaDrawer
        open={Boolean(selected)}
        title={selected?.fullName ?? ""}
        subtitle={`${selected?.userCode ?? ""} · ${selected?.roleLabel ?? ""}`}
        onClose={() => setSelected(null)}
        footer={
          selected && (
            <>
              <SaButton variant="outline" onClick={() => setSelected(null)}>Close</SaButton>
              {canEdit && selected.role !== "super_admin" && (
                <SaButton
                  variant={selected.status === "active" ? "danger" : "primary"}
                  onClick={() => {
                    const t = selected;
                    setSelected(null);
                    setConfirmState({
                      user: t,
                      nextStatus: t.status === "active" ? "inactive" : "active",
                      title: t.status === "active" ? "Deactivate User" : "Activate User",
                      message: `Change status for ${t.fullName}?`,
                      tone: t.status === "active" ? "danger" : "primary",
                    });
                  }}
                >
                  {selected.status === "active" ? "Deactivate Account" : "Activate Account"}
                </SaButton>
              )}
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap gap-2">
              <SaStatusBadge status={selected.status} />
              <SaSourceBadge source={selected.source} />
            </div>
            <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Email</dt><dd className="font-medium text-slate-900">{selected.email}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Role</dt><dd className="font-semibold text-indigo-700">{selected.roleLabel}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Organization</dt><dd className="font-medium text-slate-900">{selected.organizationName}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Registered</dt><dd className="font-medium text-slate-900">{selected.registrationDate}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Last Active</dt><dd className="font-medium text-slate-900">{selected.lastActive}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Related Tickets</dt><dd className="font-bold text-slate-900">{selectedTickets.length}</dd></div>
            </dl>
            <div>
              <h3 className="mb-2 font-bold text-slate-900">User Activity History</h3>
              {selectedActivity.length === 0 ? (
                <p className="text-slate-500">No recorded audit events for this user yet.</p>
              ) : (
                <div className="space-y-1.5">
                  {selectedActivity.slice(0, 6).map((a) => (
                    <div key={a.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                      <p className="font-mono text-[11px] font-semibold text-indigo-700">{a.action}</p>
                      <p className="text-[11px] text-slate-600">{a.details}</p>
                      <p className="text-[10px] text-slate-400">{a.timestamp}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </SaDrawer>

      <SaConfirmDialog
        open={Boolean(confirmState)}
        title={confirmState?.title ?? ""}
        message={confirmState?.message ?? ""}
        tone={confirmState?.tone}
        onCancel={() => setConfirmState(null)}
        onConfirm={() => {
          if (confirmState) saActions.setUserStatus(confirmState.user.id, confirmState.nextStatus, actor);
          setConfirmState(null);
        }}
      />
    </div>
  );
}
