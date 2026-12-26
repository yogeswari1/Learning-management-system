import { useEffect, useState } from "react";
import { Building2, RefreshCw, Search, ShieldCheck, Users } from "lucide-react";

import {
  SaBadge,
  SaButton,
  SaEmptyState,
  SaModal,
  SaNoticeBanner,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import {
  fetchLiveOrganizations,
  fetchLivePlatformRoles,
  fetchLiveUsers,
  updateLiveOrganizationStatus,
  updateLiveUserStatus,
  type SaLiveOrganization,
  type SaLivePlatformRole,
  type SaLiveUser,
} from "@/super-admin/services/superAdminApi";
import { pushSaToast } from "@/super-admin/store/superAdminStore";

export function SaLiveUsersPanel() {
  const [rows, setRows] = useState<SaLiveUser[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [marketFilter, setMarketFilter] = useState("all");

  const [target, setTarget] = useState<SaLiveUser | null>(null);
  const [reason, setReason] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async (s = search, r = roleFilter, st = statusFilter, m = marketFilter) => {
    setLoading(true);
    const res = await fetchLiveUsers({ search: s, role: r, status: st, market: m });
    if (res.ok) {
      setRows(res.data ?? []);
      setError(null);
    } else {
      setRows([]);
      setError(res.error ?? "Failed to load live users.");
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    void fetchLiveUsers().then((res) => {
      if (!active) return;
      if (res.ok) {
        setRows(res.data ?? []);
        setError(null);
      } else {
        setRows([]);
        setError(res.error ?? "Failed to load live users.");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const submitStatusChange = async () => {
    if (!target) return;
    if (reason.trim().length < 5) {
      setModalError("Please provide a written reason (at least 5 characters).");
      return;
    }
    setSaving(true);
    setModalError(null);
    const nextActive = !target.isActive;
    const res = await updateLiveUserStatus(target.id, nextActive, reason.trim());
    if (!res.ok) {
      setModalError(res.error ?? "Failed to update user status.");
      setSaving(false);
      return;
    }
    pushSaToast({
      type: nextActive ? "success" : "warning",
      title: nextActive ? "User reactivated" : "User suspended",
      message: target.email,
    });
    setTarget(null);
    setReason("");
    setSaving(false);
    await load();
  };

  return (
    <section aria-label="Live Backend Users Directory" className="sa-surface space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Users className="size-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Live PostgreSQL Users</h2>
          <SaBadge tone={error ? "warning" : "success"}>{error ? "Unavailable" : `${rows.length} users`}</SaBadge>
        </div>
        <SaButton size="sm" variant="outline" disabled={loading} onClick={() => void load()}>
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Sync Live Users
        </SaButton>
      </div>

      {error && (
        <SaNoticeBanner tone="warning" title="Live Users API Unavailable">
          {error}
        </SaNoticeBanner>
      )}

      <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            className="sa-input pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") void load(e.currentTarget.value);
            }}
            placeholder="Search email or name..."
          />
        </div>
        <select aria-label="Filter live users by role" className="sa-select" value={roleFilter} onChange={(e) => { setRoleFilter(e.target.value); void load(search, e.target.value, statusFilter, marketFilter); }}>
          <option value="all">All Roles</option>
          <option value="super_admin">Super Admin</option>
          <option value="instructor">Instructor</option>
          <option value="organization_learner">Organization Learner</option>
          <option value="individual_learner">Individual Learner</option>
        </select>
        <select aria-label="Filter live users by market" className="sa-select" value={marketFilter} onChange={(e) => { setMarketFilter(e.target.value); void load(search, roleFilter, statusFilter, e.target.value); }}>
          <option value="all">All Markets</option>
          <option value="individual">Individual</option>
          <option value="organization">Organization</option>
        </select>
        <select aria-label="Filter live users by status" className="sa-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); void load(search, roleFilter, e.target.value, marketFilter); }}>
          <option value="all">All Statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Suspended</option>
        </select>
      </div>

      {rows.length === 0 && !error ? (
        <SaEmptyState icon={Users} title="No live users matched" description="Adjust filters or sync again." />
      ) : rows.length > 0 ? (
        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Role / Market</th>
                <th>Organizations</th>
                <th>Enrollments</th>
                <th>Status</th>
                <th className="text-right">Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td>
                    <p className="font-semibold text-slate-900">{u.fullName || u.email}</p>
                    <p className="text-[11px] text-slate-500">{u.email}</p>
                  </td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      <SaBadge tone="info">{u.role.replace(/_/g, " ")}</SaBadge>
                      <SaBadge tone="neutral">{u.marketSegment}</SaBadge>
                    </div>
                  </td>
                  <td className="text-xs text-slate-700">
                    {u.organizations.length > 0 ? u.organizations.map((o) => o.name).join(", ") : "Individual Marketplace"}
                  </td>
                  <td>{u.enrollmentsCount}</td>
                  <td><SaStatusBadge status={u.isActive ? "active" : "suspended"} /></td>
                  <td className="text-right">
                    <SaButton
                      size="sm"
                      variant={u.isActive ? "danger" : "outline"}
                      onClick={() => {
                        setTarget(u);
                        setReason("");
                        setModalError(null);
                      }}
                    >
                      {u.isActive ? "Suspend" : "Reactivate"}
                    </SaButton>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <SaModal
        open={Boolean(target)}
        title={target?.isActive ? "Suspend Live User" : "Reactivate Live User"}
        onClose={() => { setTarget(null); setModalError(null); }}
        footer={
          <>
            <SaButton variant="outline" onClick={() => { setTarget(null); setModalError(null); }}>Cancel</SaButton>
            <SaButton variant={target?.isActive ? "danger" : "primary"} disabled={saving} onClick={() => void submitStatusChange()}>
              {saving ? "Saving..." : target?.isActive ? "Confirm Suspend" : "Confirm Reactivate"}
            </SaButton>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-600">
            Target: <strong>{target?.email}</strong>. Written reason is mandatory and recorded in the immutable backend audit log.
          </p>
          <textarea
            rows={3}
            className="sa-textarea"
            value={reason}
            onChange={(e) => { setReason(e.target.value); setModalError(null); }}
            placeholder="Mandatory reason (minimum 5 characters)..."
          />
          {modalError && <p role="alert" className="font-medium text-red-600">{modalError}</p>}
        </div>
      </SaModal>
    </section>
  );
}

export function SaLiveOrganizationsPanel() {
  const [rows, setRows] = useState<SaLiveOrganization[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState("all");

  const [target, setTarget] = useState<{ org: SaLiveOrganization; nextStatus: "active" | "suspended" } | null>(null);
  const [reason, setReason] = useState("");
  const [modalError, setModalError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const load = async (st = statusFilter) => {
    setLoading(true);
    const res = await fetchLiveOrganizations({ status: st });
    if (res.ok) {
      setRows(res.data ?? []);
      setError(null);
    } else {
      setRows([]);
      setError(res.error ?? "Failed to load live organizations.");
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    void fetchLiveOrganizations().then((res) => {
      if (!active) return;
      if (res.ok) {
        setRows(res.data ?? []);
        setError(null);
      } else {
        setRows([]);
        setError(res.error ?? "Failed to load live organizations.");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const submitStatus = async () => {
    if (!target) return;
    const needsReason =
      target.nextStatus === "suspended" ||
      (target.org.status === "suspended" && target.nextStatus === "active");
    if (needsReason && reason.trim().length < 5) {
      setModalError("A written reason (at least 5 characters) is required per D6.");
      return;
    }
    setSaving(true);
    setModalError(null);
    const res = await updateLiveOrganizationStatus(target.org.id, target.nextStatus, reason.trim());
    if (!res.ok) {
      setModalError(res.error ?? "Failed to update organization status.");
      setSaving(false);
      return;
    }
    pushSaToast({
      type: target.nextStatus === "suspended" ? "warning" : "success",
      title: `Organization ${target.nextStatus}`,
      message: target.org.name,
    });
    setTarget(null);
    setReason("");
    setSaving(false);
    await load();
  };

  return (
    <section aria-label="Live Backend Organizations" className="sa-surface space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Building2 className="size-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Live PostgreSQL Organizations</h2>
          <SaBadge tone={error ? "warning" : "success"}>{error ? "Unavailable" : `${rows.length} orgs`}</SaBadge>
        </div>
        <div className="flex items-center gap-2">
          <select aria-label="Filter live organizations by status" className="sa-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); void load(e.target.value); }}>
            <option value="all">All Statuses</option>
            <option value="pending">Pending</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </select>
          <SaButton size="sm" variant="outline" disabled={loading} onClick={() => void load()}>
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Sync
          </SaButton>
        </div>
      </div>

      {error && (
        <SaNoticeBanner tone="warning" title="Live Organizations API Unavailable">
          {error}
        </SaNoticeBanner>
      )}

      {rows.length > 0 && (
        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead>
              <tr>
                <th>Organization</th>
                <th>Owner</th>
                <th>Seats (Used / Purchased)</th>
                <th>Status</th>
                <th className="text-right">Lifecycle</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((o) => (
                <tr key={o.id}>
                  <td>
                    <p className="font-semibold text-slate-900">{o.name}</p>
                    <p className="text-[11px] text-slate-500">{o.workEmail} · {o.industry}</p>
                  </td>
                  <td className="text-xs text-slate-700">{o.ownerName} ({o.ownerEmail})</td>
                  <td className="text-xs">{o.activeMembersCount} / {o.purchasedSeats} ({o.availableSeats} free)</td>
                  <td><SaStatusBadge status={o.status} /></td>
                  <td className="text-right">
                    <div className="flex justify-end gap-1.5">
                      {o.status !== "active" && (
                        <SaButton size="sm" variant="outline" onClick={() => { setTarget({ org: o, nextStatus: "active" }); setReason(""); setModalError(null); }}>
                          {o.status === "pending" ? "Approve" : "Reinstate"}
                        </SaButton>
                      )}
                      {o.status !== "suspended" && (
                        <SaButton size="sm" variant="danger" onClick={() => { setTarget({ org: o, nextStatus: "suspended" }); setReason(""); setModalError(null); }}>
                          Suspend
                        </SaButton>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <SaModal
        open={Boolean(target)}
        title={target ? `${target.nextStatus === "suspended" ? "Suspend" : "Activate"} ${target.org.name}` : ""}
        onClose={() => { setTarget(null); setModalError(null); }}
        footer={
          <>
            <SaButton variant="outline" onClick={() => { setTarget(null); setModalError(null); }}>Cancel</SaButton>
            <SaButton variant={target?.nextStatus === "suspended" ? "danger" : "primary"} disabled={saving} onClick={() => void submitStatus()}>
              {saving ? "Saving..." : "Confirm"}
            </SaButton>
          </>
        }
      >
        <div className="space-y-3 text-xs">
          <p className="text-slate-600">
            Transitioning <strong>{target?.org.name}</strong> from <strong>{target?.org.status}</strong> to <strong>{target?.nextStatus}</strong>. Mandatory reason applies to suspension and reinstatement (D6).
          </p>
          <textarea
            rows={3}
            className="sa-textarea"
            value={reason}
            onChange={(e) => { setReason(e.target.value); setModalError(null); }}
            placeholder="Reason for lifecycle transition..."
          />
          {modalError && <p role="alert" className="font-medium text-red-600">{modalError}</p>}
        </div>
      </SaModal>
    </section>
  );
}

export function SaLivePlatformRolesPanel() {
  const [roles, setRoles] = useState<SaLivePlatformRole[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void fetchLivePlatformRoles().then((res) => {
      if (!active) return;
      if (res.ok && res.data) {
        setRoles(res.data.roles);
        setNote(res.data.note);
        setError(null);
      } else {
        setRoles([]);
        setError(res.error ?? "Failed to load backend RBAC roles.");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  return (
    <section aria-label="Backend Platform RBAC Roles" className="sa-surface space-y-3 p-4">
      <div className="flex items-center gap-2">
        <ShieldCheck className="size-4 text-indigo-600" />
        <h2 className="text-sm font-bold text-slate-900">Backend-Enforced Platform Role Matrix</h2>
        <SaBadge tone={error ? "warning" : "success"}>{error ? "API Unavailable" : `${roles.length} canonical roles`}</SaBadge>
      </div>
      {error ? (
        <SaNoticeBanner tone="warning" title="RBAC API Unavailable">{error}</SaNoticeBanner>
      ) : (
        <>
          {note && <p className="text-xs text-slate-600">{note}</p>}
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
            {roles.map((r) => (
              <div key={r.key} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-bold text-slate-900">{r.name}</p>
                  <SaBadge tone={r.key === "super_admin" ? "success" : "neutral"}>{r.assignedUsersCount} assigned</SaBadge>
                </div>
                <p className="mt-1 text-[11px] text-slate-600">{r.description}</p>
                <p className="mt-2 text-[10px] font-semibold text-indigo-700">{r.permissions.length} permissions · {r.enforcedBy}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
