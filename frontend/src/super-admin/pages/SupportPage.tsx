import { useMemo, useState, type FormEvent } from "react";
import { Eye, LifeBuoy, Plus, Search, Send } from "lucide-react";

import { useAuth } from "@/context/useAuth";
import {
  SaBadge,
  SaButton,
  SaDrawer,
  SaEmptyState,
  SaModal,
  SaNoticeBanner,
  SaPageHeader,
  SaPagination,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import { SaLiveSupportPanel } from "@/super-admin/components/SaLiveOpsAndCommercialPanels";
import {
  saActions,
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type {
  SaSupportTicket,
  SaTicketCategory,
  SaTicketPriority,
  SaTicketStatus,
} from "@/super-admin/types";
import { ALLOWED_TICKET_TRANSITIONS, isValidEmail } from "@/super-admin/utils/validation";

const TICKET_STATUSES: readonly SaTicketStatus[] = [
  "open",
  "in_progress",
  "waiting_for_response",
  "escalated",
  "resolved",
  "closed",
];

const ADMINS = [
  "Enterprise Super Admin",
  "Rohan Kulkarni",
  "Platform Support Lead",
  "Academic Governance Reviewer",
];

export function SupportPage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";
  const canCreate = useSaPermission("support", "create");
  const canEdit = useSaPermission("support", "edit");
  const pageSize = store.settings.preferences.rowsPerPage || 8;

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | SaTicketStatus>("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | SaTicketPriority>("all");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState("");
  const [noteType, setNoteType] = useState<"response" | "internal_note">("response");

  const [createOpen, setCreateOpen] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [form, setForm] = useState({
    subject: "",
    description: "",
    category: "technical_issue" as SaTicketCategory,
    priority: "medium" as SaTicketPriority,
    requesterName: "",
    requesterEmail: "",
    requesterRole: "student" as SaSupportTicket["requesterRole"],
    organizationId: "",
    assignedTo: ADMINS[0],
  });

  const selected = useMemo(
    () => store.tickets.find((t) => t.id === selectedId) ?? null,
    [store.tickets, selectedId]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return store.tickets.filter((t) => {
      if (statusFilter !== "all" && t.status !== statusFilter) return false;
      if (priorityFilter !== "all" && t.priority !== priorityFilter) return false;
      if (!q) return true;
      return (
        t.ticketCode.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q) ||
        t.requesterName.toLowerCase().includes(q) ||
        t.organizationName.toLowerCase().includes(q)
      );
    });
  }, [store.tickets, search, statusFilter, priorityFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handleCreate = (e: FormEvent) => {
    e.preventDefault();
    if (!form.subject.trim() || !form.description.trim()) {
      return setCreateError("Subject and description are required.");
    }
    if (!form.requesterName.trim() || !isValidEmail(form.requesterEmail)) {
      return setCreateError("Enter a valid requester name and email.");
    }
    saActions.createTicket(
      {
        ...form,
        organizationId: form.organizationId || undefined,
      },
      actor
    );
    setCreateError(null);
    setForm({ ...form, subject: "", description: "", requesterName: "", requesterEmail: "", organizationId: "" });
    setCreateOpen(false);
  };

  const submitNote = () => {
    if (!selected || !noteText.trim()) return;
    saActions.updateTicket(selected.id, {}, { type: noteType, message: noteText }, actor);
    setNoteText("");
  };

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Support & Complaint Management"
        description="Full ticket lifecycle with valid status transitions, resolution timestamps, assignment tracking, and automatic audit logging."
        actions={
          canCreate && (
            <SaButton onClick={() => setCreateOpen(true)}>
              <Plus className="size-3.5" /> Create Demo Ticket
            </SaButton>
          )
        }
      />

      <SaLiveSupportPanel />

      <SaNoticeBanner tone="info" title="Separate From Academic Doubts">
        Platform tickets here track complaints, account access, and org escalations. Resolving a ticket updates Dashboard open-ticket counts and Analytics automatically.
      </SaNoticeBanner>

      <div className="sa-surface grid grid-cols-1 gap-3 p-4 md:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
          <input type="search" className="sa-input pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search ticket ID, subject, requester..." />
        </div>
        <select aria-label="Filter by status" className="sa-select" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as "all" | SaTicketStatus)}>
          <option value="all">All Statuses</option>
          {TICKET_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</option>)}
        </select>
        <select aria-label="Filter by priority" className="sa-select" value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as "all" | SaTicketPriority)}>
          <option value="all">All Priorities</option>
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="critical">Critical</option>
        </select>
      </div>

      {filtered.length === 0 ? (
        <SaEmptyState icon={LifeBuoy} title="No tickets found" description="No support tickets match the selected filters." />
      ) : (
        <div className="sa-surface space-y-3 p-4">
          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead>
                <tr><th>Ticket</th><th>Requester</th><th>Priority</th><th>Assigned To</th><th>Status</th><th>Resolved At</th><th className="text-right">Action</th></tr>
              </thead>
              <tbody>
                {paged.map((t) => (
                  <tr key={t.id}>
                    <td>
                      <p className="font-semibold text-slate-900">{t.subject}</p>
                      <p className="text-[11px] text-slate-500">{t.ticketCode} · {t.organizationName}</p>
                    </td>
                    <td><p className="font-medium text-slate-800">{t.requesterName}</p><p className="text-[11px] text-slate-500 capitalize">{t.requesterRole.replace("_", " ")}</p></td>
                    <td><SaStatusBadge status={t.priority} /></td>
                    <td className="text-xs">{t.assignedTo}</td>
                    <td><SaStatusBadge status={t.status} /></td>
                    <td className="text-xs text-slate-500 whitespace-nowrap">{t.resolvedAt ?? "—"}</td>
                    <td className="text-right">
                      <SaButton size="sm" variant="outline" onClick={() => setSelectedId(t.id)}><Eye className="size-3.5" /> Manage</SaButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SaPagination page={currentPage} totalPages={totalPages} totalItems={filtered.length} onPageChange={setPage} />
        </div>
      )}

      <SaModal open={createOpen} title="Create Demo Support Ticket" onClose={() => setCreateOpen(false)} footer={<><SaButton variant="outline" onClick={() => setCreateOpen(false)}>Cancel</SaButton><SaButton onClick={(e) => handleCreate(e as unknown as FormEvent)}>Create Ticket</SaButton></>}>
        <form onSubmit={handleCreate} className="space-y-3 text-xs">
          {createError && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{createError}</p>}
          <div><label className="mb-1 block font-semibold text-slate-700">Subject *</label><input className="sa-input" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
          <div><label className="mb-1 block font-semibold text-slate-700">Description *</label><textarea rows={3} className="sa-textarea" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><label className="mb-1 block font-semibold text-slate-700">Requester Name *</label><input className="sa-input" value={form.requesterName} onChange={(e) => setForm({ ...form, requesterName: e.target.value })} /></div>
            <div><label className="mb-1 block font-semibold text-slate-700">Requester Email *</label><input type="email" className="sa-input" value={form.requesterEmail} onChange={(e) => setForm({ ...form, requesterEmail: e.target.value })} /></div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="mb-1 block font-semibold text-slate-700">Category</label><select className="sa-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as SaTicketCategory })}><option value="technical_issue">Technical</option><option value="account_issue">Account</option><option value="student_complaint">Student</option><option value="instructor_complaint">Instructor</option><option value="organization_issue">Organization</option></select></div>
            <div><label className="mb-1 block font-semibold text-slate-700">Priority</label><select className="sa-select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as SaTicketPriority })}><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option><option value="critical">Critical</option></select></div>
            <div>
              <label htmlFor="sa-ticket-org" className="mb-1 block font-semibold text-slate-700">Organization</label>
              <select id="sa-ticket-org" className="sa-select" value={form.organizationId} onChange={(e) => setForm({ ...form, organizationId: e.target.value })}>
                <option value="">None — Individual Marketplace</option>
                {store.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </div>
          </div>
        </form>
      </SaModal>

      <SaDrawer
        open={Boolean(selected)}
        title={selected?.subject ?? ""}
        subtitle={`${selected?.ticketCode ?? ""} · ${selected?.organizationName ?? ""}`}
        onClose={() => setSelectedId(null)}
        footer={
          selected && (
            <>
              <SaButton variant="outline" onClick={() => setSelectedId(null)}>Close</SaButton>
              {canEdit && selected.status !== "resolved" && selected.status !== "closed" && (
                <SaButton onClick={() => saActions.updateTicket(selected.id, { status: "resolved" }, { type: "response", message: "Ticket marked resolved." }, actor)}>
                  Mark Resolved
                </SaButton>
              )}
            </>
          )
        }
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <p className="leading-relaxed text-slate-700">{selected.description}</p>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Status (valid transitions)</label>
                <select className="sa-select" disabled={!canEdit} value={selected.status} onChange={(e) => saActions.updateTicket(selected.id, { status: e.target.value as SaTicketStatus }, undefined, actor)}>
                  {ALLOWED_TICKET_TRANSITIONS[selected.status].map((s) => (
                    <option key={s} value={s}>{s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-semibold text-slate-600">Assigned Admin</label>
                <select className="sa-select" disabled={!canEdit} value={selected.assignedTo} onChange={(e) => saActions.updateTicket(selected.id, { assignedTo: e.target.value }, undefined, actor)}>
                  {ADMINS.map((a) => <option key={a} value={a}>{a}</option>)}
                </select>
              </div>
            </div>
            {selected.resolvedAt && (
              <p className="rounded-lg bg-emerald-50 px-3 py-2 font-semibold text-emerald-800">
                Resolved on: {selected.resolvedAt}
              </p>
            )}
            <div>
              <h3 className="mb-2 font-bold text-slate-900">Ticket History</h3>
              <div className="space-y-2">
                {selected.history.map((h) => (
                  <div key={h.id} className="rounded-xl border border-slate-200 p-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-900">{h.author}</span>
                      <SaBadge tone={h.type === "internal_note" ? "warning" : h.type === "assignment" ? "violet" : h.type === "status_change" ? "info" : "success"}>
                        {h.type.replace("_", " ")}
                      </SaBadge>
                    </div>
                    <p className="mt-1 text-slate-600">{h.message}</p>
                    <p className="mt-1 text-[10px] text-slate-400">{h.createdAt}</p>
                  </div>
                ))}
              </div>
            </div>
            {canEdit && (
              <div className="space-y-2 border-t border-slate-200 pt-3">
                <div className="flex gap-2">
                  <button type="button" onClick={() => setNoteType("response")} className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${noteType === "response" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600"}`}>Public Response</button>
                  <button type="button" onClick={() => setNoteType("internal_note")} className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${noteType === "internal_note" ? "bg-amber-600 text-white" : "bg-slate-100 text-slate-600"}`}>Internal Note</button>
                </div>
                <textarea rows={3} className="sa-textarea" value={noteText} onChange={(e) => setNoteText(e.target.value)} placeholder="Write note or response..." />
                <SaButton onClick={submitNote} disabled={!noteText.trim()}><Send className="size-3.5" /> Post</SaButton>
              </div>
            )}
          </div>
        )}
      </SaDrawer>
    </div>
  );
}
