import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Copy,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
  X,
  XCircle,
} from "lucide-react";

import {
  cancelTeamInvitation,
  createTeamInvitation,
  fetchSeatSummary,
  fetchTeamInvitations,
  fetchTeamMembers,
  removeTeamMember,
  resendTeamInvitation,
  type TeamInvitation,
  type TeamMember,
  type TeamSeatSummary,
} from "@/lib/team-plan-api";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getInitials(name: string, email: string) {
  const clean = name.trim();
  if (clean) {
    const parts = clean.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
    return clean.slice(0, 2).toUpperCase();
  }
  return (email.slice(0, 2) || "TM").toUpperCase();
}

function badgeClasses(status: string) {
  if (status === "active" || status === "accepted") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }
  if (status === "pending") {
    return "border-amber-200 bg-amber-50 text-amber-700";
  }
  if (status === "removed" || status === "cancelled" || status === "expired" || status === "declined") {
    return "border-slate-200 bg-slate-100 text-slate-600";
  }
  return "border-violet-200 bg-violet-50 text-violet-700";
}

function roleBadgeClasses(role: string) {
  if (role === "owner") return "border-violet-200 bg-violet-50 text-violet-700";
  if (role === "admin") return "border-indigo-200 bg-indigo-50 text-indigo-700";
  return "border-slate-200 bg-slate-50 text-slate-700";
}

export function LearnerTeamMembersPage() {
  const [summary, setSummary] = useState<TeamSeatSummary | null>(null);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [invitations, setInvitations] = useState<TeamInvitation[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [manualInviteLink, setManualInviteLink] = useState<{
    url: string;
    message: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [roleFilter, setRoleFilter] = useState("all");

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<"member" | "admin">("member");
  const [inviting, setInviting] = useState(false);
  const [inviteError, setInviteError] = useState("");

  const [busyId, setBusyId] = useState("");
  const [confirmRemove, setConfirmRemove] = useState<TeamMember | null>(null);
  const [confirmCancel, setConfirmCancel] = useState<TeamInvitation | null>(null);

  const loadAll = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    setError("");
    try {
      const [seatData, memberData, inviteData] = await Promise.all([
        fetchSeatSummary(),
        fetchTeamMembers(),
        fetchTeamInvitations(),
      ]);
      setSummary(seatData);
      setMembers(memberData);
      setInvitations(inviteData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load team members.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return members.filter((m) => {
      if (statusFilter !== "all" && m.status !== statusFilter) return false;
      if (roleFilter !== "all" && m.role !== roleFilter) return false;
      if (!q) return true;
      return (
        m.full_name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q)
      );
    });
  }, [members, search, statusFilter, roleFilter]);

  const myRole = summary?.my_role ?? "member";
  const isOwner = myRole === "owner";
  const canManageMembers = myRole === "owner" || myRole === "admin";
  const canInvite =
    canManageMembers &&
    Boolean(summary?.is_subscription_active) &&
    (summary?.available_seats ?? 0) > 0;

  async function handleInviteSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInviteError("");
    setSuccess("");
    setManualInviteLink(null);

    const normalized = inviteEmail.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalized)) {
      setInviteError("Please enter a valid email address.");
      return;
    }

    setInviting(true);
    try {
      const result = await createTeamInvitation({
        email: normalized,
        role: isOwner ? inviteRole : "member",
      });
      setInviteEmail("");
      setInviteRole("member");
      setInviteOpen(false);
      setSuccess(
        result.email_sent
          ? `Invitation sent to ${normalized}.`
          : `Invitation created for ${normalized}.`
      );
      if (!result.email_sent && result.invite_url) {
        setManualInviteLink({
          url: result.invite_url,
          message:
            result.email_message ||
            "Email delivery is not configured. Share this invitation link manually.",
        });
      }
      await loadAll(true);
    } catch (err) {
      setInviteError(err instanceof Error ? err.message : "Failed to send invitation.");
    } finally {
      setInviting(false);
    }
  }

  async function handleResend(invitation: TeamInvitation) {
    setBusyId(invitation.id);
    setError("");
    setSuccess("");
    setManualInviteLink(null);
    try {
      const result = await resendTeamInvitation(invitation.id);
      setSuccess(
        result.email_sent
          ? `Invitation resent to ${invitation.email}.`
          : `Invitation refreshed for ${invitation.email}.`
      );
      if (!result.email_sent && result.invite_url) {
        setManualInviteLink({
          url: result.invite_url,
          message:
            result.email_message ||
            "Email delivery is not configured. Share this invitation link manually.",
        });
      }
      await loadAll(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to resend invitation.");
    } finally {
      setBusyId("");
    }
  }

  async function handleConfirmCancel() {
    if (!confirmCancel) return;
    setBusyId(confirmCancel.id);
    setError("");
    setSuccess("");
    try {
      const result = await cancelTeamInvitation(confirmCancel.id);
      setSuccess(result.detail);
      setConfirmCancel(null);
      await loadAll(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to cancel invitation.");
    } finally {
      setBusyId("");
    }
  }

  async function handleConfirmRemove() {
    if (!confirmRemove) return;
    setBusyId(confirmRemove.id);
    setError("");
    setSuccess("");
    try {
      const result = await removeTeamMember(confirmRemove.id);
      setSuccess(result.detail);
      setConfirmRemove(null);
      await loadAll(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to remove member.");
    } finally {
      setBusyId("");
    }
  }

  async function copyLink() {
    if (!manualInviteLink) return;
    try {
      await navigator.clipboard.writeText(manualInviteLink.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
        <div className="h-32 animate-pulse rounded-3xl bg-slate-200" />
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-2xl bg-slate-200" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (!summary || !canManageMembers) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-50 text-violet-700">
            <Users className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Team Member Management
          </h1>
          <p className="mt-2 text-sm text-slate-500">
            {error ||
              "Only organization owners and organization admins can manage team members and invitations."}
          </p>
          <Link
            to="/learn/team-plan"
            className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to My Team Plan
          </Link>
        </div>
      </div>
    );
  }

  const activePct =
    summary.total_seats > 0
      ? Math.min((summary.active_members / summary.total_seats) * 100, 100)
      : 0;
  const pendingPct =
    summary.total_seats > 0
      ? Math.min(
          (summary.pending_invitations / summary.total_seats) * 100,
          Math.max(100 - activePct, 0)
        )
      : 0;

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
      {/* Header */}
      <section className="rounded-3xl bg-gradient-to-br from-[#32105f] via-[#58209b] to-[#7c3aed] p-6 text-white shadow-lg md:p-8">
        <div className="flex flex-col justify-between gap-5 md:flex-row md:items-center">
          <div>
            <Link
              to="/learn/team-plan"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to My Team Plan
            </Link>
            <h1 className="mt-2 text-2xl font-bold md:text-3xl">Team Members</h1>
            <p className="mt-1 text-sm text-violet-100">
              {summary.organization_name} &middot; Manage seats, roles, and invitations
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              to="/learn/team-courses"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
            >
              <BookOpen className="h-4 w-4" />
              Team Courses
            </Link>
            <button
              type="button"
              onClick={() => {
                setInviteError("");
                setInviteOpen(true);
              }}
              disabled={!canInvite}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-violet-800 shadow-sm hover:bg-violet-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              <UserPlus className="h-4 w-4" />
              Invite member
            </button>
          </div>
        </div>
      </section>

      {!summary.is_subscription_active && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <div>
            <p className="font-semibold">Team Plan is not currently active</p>
            <p className="mt-0.5 text-amber-700">
              Inviting new members and resending invitations are disabled until your subscription is active.{" "}
              <Link to="/learn/team-plan" className="font-semibold underline">
                View subscription status
              </Link>
            </p>
          </div>
        </div>
      )}

      {error && (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {success && (
        <div role="status" className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <span>{success}</span>
        </div>
      )}

      {manualInviteLink && (
        <div className="rounded-xl border border-violet-200 bg-violet-50 p-4 text-sm text-violet-900">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <p className="font-semibold">Invitation Link (Manual Share Required)</p>
              <p className="text-xs text-violet-700">{manualInviteLink.message}</p>
            </div>
            <button
              type="button"
              onClick={() => setManualInviteLink(null)}
              className="rounded-lg p-1 text-violet-600 hover:bg-violet-100"
              aria-label="Dismiss invitation link notice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 flex flex-col gap-2 sm:flex-row">
            <input
              readOnly
              value={manualInviteLink.url}
              className="flex-1 rounded-lg border border-violet-200 bg-white px-3 py-2 text-xs text-slate-700"
            />
            <button
              type="button"
              onClick={() => void copyLink()}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-violet-700 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-800"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "Copied" : "Copy link"}
            </button>
          </div>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          { label: "Total seats", value: summary.total_seats, hint: "Purchased Team Plan capacity", icon: Users },
          { label: "Active members", value: summary.active_members, hint: "Occupying seats now", icon: ShieldCheck },
          { label: "Pending invitations", value: summary.pending_invitations, hint: "Seats temporarily reserved", icon: Mail },
          { label: "Available seats", value: summary.available_seats, hint: "Ready to invite", icon: UserPlus },
        ].map((card) => (
          <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">{card.label}</p>
              <div className="rounded-xl bg-violet-50 p-2.5 text-violet-700">
                <card.icon className="h-5 w-5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-bold tracking-tight text-slate-900">{card.value}</p>
            <p className="mt-1 text-xs text-slate-500">{card.hint}</p>
          </div>
        ))}
      </div>

      {/* Seat Utilization Bar */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">Seat utilization</h2>
            <p className="text-xs text-slate-500">
              {summary.reserved_seats} of {summary.total_seats} seats used ({summary.active_members} active, {summary.pending_invitations} pending)
            </p>
          </div>
          <span className="rounded-full bg-violet-50 px-3 py-1 text-sm font-bold text-violet-700">
            {Math.round(summary.utilization_percent)}% utilized
          </span>
        </div>
        <div className="mt-4 flex h-3 overflow-hidden rounded-full bg-slate-100">
          <div
            className="h-full bg-violet-700 transition-all"
            style={{ width: `${activePct}%` }}
            title={`Active members: ${summary.active_members}`}
          />
          <div
            className="h-full bg-amber-400 transition-all"
            style={{ width: `${pendingPct}%` }}
            title={`Pending invitations: ${summary.pending_invitations}`}
          />
        </div>
        <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-violet-700" /> Active members
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" /> Pending invitations
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-full bg-slate-200" /> Available seats
          </span>
        </div>
      </section>

      {/* Members Table */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Members</h2>
            <p className="text-sm text-slate-500">
              All organization members and their current access status.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                className="w-56 rounded-xl border border-slate-300 bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-violet-600"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-violet-600"
            >
              <option value="all">All roles</option>
              <option value="owner">Owner</option>
              <option value="admin">Admin</option>
              <option value="member">Member</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-violet-600"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="removed">Removed</option>
            </select>

            <button
              type="button"
              onClick={() => void loadAll(true)}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`} />
              Refresh
            </button>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          {filteredMembers.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center">
              <Users className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-3 font-semibold text-slate-800">No members match your filters</p>
              <p className="mt-1 text-sm text-slate-500">
                Adjust your search or invite a new team member.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-3 pr-4">Member</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Joined</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMembers.map((member) => {
                  const canRemove =
                    member.status === "active" &&
                    member.role !== "owner" &&
                    (isOwner || (myRole === "admin" && member.role === "member"));

                  return (
                    <tr key={member.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 pr-4">
                        <div className="flex items-center gap-3">
                          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-violet-100 text-xs font-bold text-violet-700">
                            {getInitials(member.full_name, member.email)}
                          </span>
                          <div className="min-w-0">
                            <p className="truncate font-semibold text-slate-900">
                              {member.full_name}
                            </p>
                            <p className="truncate text-xs text-slate-500">{member.email}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${roleBadgeClasses(member.role)}`}>
                          {member.role_display}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeClasses(member.status)}`}>
                          {member.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        {formatDate(member.joined_at)}
                      </td>
                      <td className="py-3.5 pl-4 text-right">
                        {canRemove ? (
                          <button
                            type="button"
                            onClick={() => setConfirmRemove(member)}
                            disabled={busyId === member.id}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Remove
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">
                            {member.role === "owner" ? "Protected" : "—"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Invitations Section */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Invitations</h2>
            <p className="text-sm text-slate-500">
              Pending invitations reserve a seat until accepted, declined, cancelled, or expired.
            </p>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          {invitations.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center">
              <Mail className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-3 font-semibold text-slate-800">No invitations sent yet</p>
              <p className="mt-1 text-sm text-slate-500">
                Invite colleagues using their email address to assign them seats.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-3 pr-4">Invited Email</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Expires</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invitations.map((inv) => {
                  const canAct =
                    isOwner || (myRole === "admin" && inv.role === "member");
                  const canResend =
                    canAct &&
                    summary.is_subscription_active &&
                    ["pending", "expired", "declined"].includes(inv.status);
                  const canCancel = canAct && inv.status === "pending";

                  return (
                    <tr key={inv.id} className="hover:bg-slate-50/60">
                      <td className="py-3.5 pr-4">
                        <p className="font-semibold text-slate-900">{inv.email}</p>
                        <p className="text-xs text-slate-500">
                          Sent {inv.send_count}x &middot; {formatDate(inv.created_at)}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${roleBadgeClasses(inv.role)}`}>
                          {inv.role_display}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${badgeClasses(inv.status)}`}>
                          {inv.status}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">{formatDate(inv.expires_at)}</td>
                      <td className="py-3.5 pl-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          {canResend && (
                            <button
                              type="button"
                              onClick={() => void handleResend(inv)}
                              disabled={busyId === inv.id}
                              className="inline-flex items-center gap-1 rounded-lg border border-violet-200 px-3 py-1.5 text-xs font-semibold text-violet-700 hover:bg-violet-50 disabled:opacity-50"
                            >
                              <RefreshCw className={`h-3.5 w-3.5 ${busyId === inv.id ? "animate-spin" : ""}`} />
                              Resend
                            </button>
                          )}
                          {canCancel && (
                            <button
                              type="button"
                              onClick={() => setConfirmCancel(inv)}
                              disabled={busyId === inv.id}
                              className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Cancel
                            </button>
                          )}
                          {!canResend && !canCancel && (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {/* Invite Member Modal */}
      {inviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold text-slate-900">Invite a team member</h2>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {summary.available_seats} of {summary.total_seats} seat(s) available. Sending an invitation reserves one seat.
            </p>

            {inviteError && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {inviteError}
              </div>
            )}

            <form onSubmit={handleInviteSubmit} className="mt-4 space-y-4">
              <div>
                <label className="text-sm font-semibold text-slate-700">Email address</label>
                <input
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  placeholder="colleague@company.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm outline-none focus:border-violet-600"
                />
              </div>

              <div>
                <label className="text-sm font-semibold text-slate-700">Organization role</label>
                <select
                  value={isOwner ? inviteRole : "member"}
                  disabled={!isOwner}
                  onChange={(e) => setInviteRole(e.target.value as "member" | "admin")}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-600 disabled:bg-slate-50"
                >
                  <option value="member">Member — Access assigned courses</option>
                  {isOwner && (
                    <option value="admin">Organization Admin — Manage members & courses</option>
                  )}
                </select>
                {!isOwner && (
                  <p className="mt-1 text-xs text-slate-500">
                    Organization admins can invite members only.
                  </p>
                )}
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={inviting}
                  className="inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-2 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
                >
                  {inviting && <Loader2 className="h-4 w-4 animate-spin" />}
                  {inviting ? "Sending..." : "Send invitation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Confirm Remove Member Dialog */}
      {confirmRemove && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Remove team member?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Remove <strong>{confirmRemove.full_name}</strong> ({confirmRemove.email}) from{" "}
              <strong>{summary.organization_name}</strong>? Their seat will be released and
              Team Plan course assignments will be revoked. Individually purchased courses are
              not affected.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmRemove(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Keep member
              </button>
              <button
                type="button"
                disabled={busyId === confirmRemove.id}
                onClick={() => void handleConfirmRemove()}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busyId === confirmRemove.id && <Loader2 className="h-4 w-4 animate-spin" />}
                Remove member
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Confirm Cancel Invitation Dialog */}
      {confirmCancel && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Cancel invitation?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Cancel the pending invitation for <strong>{confirmCancel.email}</strong>? The
              invitation link will stop working and the reserved seat will be released immediately.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmCancel(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Keep invitation
              </button>
              <button
                type="button"
                disabled={busyId === confirmCancel.id}
                onClick={() => void handleConfirmCancel()}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busyId === confirmCancel.id && <Loader2 className="h-4 w-4 animate-spin" />}
                Cancel invitation
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
