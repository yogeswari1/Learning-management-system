import { useEffect, useState } from "react";
import {
  BarChart3,
  CreditCard,
  Database,
  Download,
  LifeBuoy,
  Megaphone,
  RefreshCw,
  Settings,
  Shield,
  Trash2,
} from "lucide-react";

import { authenticatedFetch } from "@/lib/api";
import {
  SaBadge,
  SaButton,
  SaEmptyState,
  SaNoticeBanner,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import { ADMIN_LMS_PREFIX, exportRowsToCsv } from "@/super-admin/services/superAdminApi";
import { formatCurrency } from "@/super-admin/utils/currency";
import { pushSaToast } from "@/super-admin/store/superAdminStore";

// ---------------------------------------------------------------------------
// Phase 5: Live Unified Commercial Ledger & Subscriptions Panel
// ---------------------------------------------------------------------------

interface LiveLedgerRow {
  id: string;
  channel: string;
  customer_name: string;
  customer_email: string;
  item_label: string;
  amount: string;
  currency: string;
  payment_method: string;
  reference: string;
  status: string;
  created_at: string;
  review_url: string | null;
}

export function SaLiveCommercialPanel() {
  const [subTab, setSubTab] = useState<"payments" | "subscriptions">("payments");
  const [channel, setChannel] = useState("all");
  const [rows, setRows] = useState<LiveLedgerRow[]>([]);
  const [summary, setSummary] = useState<{
    currency: string;
    gross_transaction_value: string;
    pending_value: string;
    refunded_value: string;
    counts: Record<string, number>;
  } | null>(null);
  const [indSubs, setIndSubs] = useState<Array<Record<string, unknown>>>([]);
  const [orgSubs, setOrgSubs] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = async (ch = channel) => {
    setLoading(true);
    try {
      const [payRes, subRes] = await Promise.all([
        authenticatedFetch(`${ADMIN_LMS_PREFIX}/commercial/payments/?channel=${encodeURIComponent(ch)}`, { method: "GET" }),
        authenticatedFetch(`${ADMIN_LMS_PREFIX}/commercial/subscriptions/`, { method: "GET" }),
      ]);
      if (!payRes.ok || !subRes.ok) {
        setError(`Commercial API unavailable (HTTP ${payRes.ok ? subRes.status : payRes.status}).`);
        setRows([]);
      } else {
        const payData = (await payRes.json()) as { results?: LiveLedgerRow[]; summary?: typeof summary };
        const subData = (await subRes.json()) as {
          individual_subscriptions?: Array<Record<string, unknown>>;
          organization_subscriptions?: Array<Record<string, unknown>>;
        };
        setRows(payData.results ?? []);
        setSummary(payData.summary ?? null);
        setIndSubs(subData.individual_subscriptions ?? []);
        setOrgSubs(subData.organization_subscriptions ?? []);
        setError(null);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading commercial data.");
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    void Promise.all([
      authenticatedFetch(`${ADMIN_LMS_PREFIX}/commercial/payments/`, { method: "GET" }),
      authenticatedFetch(`${ADMIN_LMS_PREFIX}/commercial/subscriptions/`, { method: "GET" }),
    ])
      .then(async ([payRes, subRes]) => {
        if (!active) return;
        if (!payRes.ok || !subRes.ok) {
          setError(`Commercial API unavailable (HTTP ${payRes.ok ? subRes.status : payRes.status}).`);
          return;
        }
        const payData = (await payRes.json()) as { results?: LiveLedgerRow[]; summary?: typeof summary };
        const subData = (await subRes.json()) as {
          individual_subscriptions?: Array<Record<string, unknown>>;
          organization_subscriptions?: Array<Record<string, unknown>>;
        };
        setRows(payData.results ?? []);
        setSummary(payData.summary ?? null);
        setIndSubs(subData.individual_subscriptions ?? []);
        setOrgSubs(subData.organization_subscriptions ?? []);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Network error.");
      });
    return () => {
      active = false;
    };
  }, []);

  const handleReviewPayment = async (row: LiveLedgerRow, action: "approve" | "reject") => {
    if (!row.review_url) return;
    const body = action === "reject" ? { reason: "Rejected by Super Admin during ledger review" } : {};
    const res = await authenticatedFetch(`${row.review_url}${action}/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      pushSaToast({ type: "error", title: `Payment ${action} failed`, message: `HTTP ${res.status}` });
      return;
    }
    pushSaToast({ type: action === "approve" ? "success" : "warning", title: `Payment ${action}d`, message: row.reference });
    await load();
  };

  return (
    <section aria-label="Live Commercial Ledger" className="sa-surface space-y-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CreditCard className="size-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Live PostgreSQL Commercial Ledger & Subscriptions</h2>
          <SaBadge tone={error ? "warning" : "success"}>{error ? "Unavailable" : `${rows.length} txns`}</SaBadge>
        </div>
        <div className="flex flex-wrap gap-2">
          <SaButton size="sm" variant={subTab === "payments" ? "primary" : "outline"} onClick={() => setSubTab("payments")}>Payments</SaButton>
          <SaButton size="sm" variant={subTab === "subscriptions" ? "primary" : "outline"} onClick={() => setSubTab("subscriptions")}>Subscriptions</SaButton>
          <SaButton size="sm" variant="outline" disabled={loading} onClick={() => void load()}>
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Sync
          </SaButton>
          {rows.length > 0 && (
            <SaButton
              size="sm"
              variant="outline"
              onClick={() =>
                exportRowsToCsv(
                  "hrx-commercial-payments.csv",
                  ["Channel", "Customer", "Email", "Item", "Amount", "Currency", "Method", "Reference", "Status", "Date"],
                  rows.map((r) => [r.channel, r.customer_name, r.customer_email, r.item_label, r.amount, r.currency, r.payment_method, r.reference, r.status, r.created_at.slice(0, 10)])
                )
              }
            >
              <Download className="size-3.5" /> CSV
            </SaButton>
          )}
        </div>
      </div>

      {error && <SaNoticeBanner tone="warning" title="Live Commercial API Unavailable">{error}</SaNoticeBanner>}

      {summary && subTab === "payments" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
          <div className="rounded-lg border border-emerald-200 bg-emerald-50/50 p-2.5">
            <p className="text-[10px] font-bold uppercase text-emerald-800">GTV (Approved / Paid)</p>
            <p className="text-base font-extrabold text-slate-900">{formatCurrency(summary.gross_transaction_value, summary.currency || "INR")}</p>
          </div>
          <div className="rounded-lg border border-amber-200 bg-amber-50/50 p-2.5">
            <p className="text-[10px] font-bold uppercase text-amber-800">Pending Verification</p>
            <p className="text-base font-extrabold text-slate-900">{formatCurrency(summary.pending_value, summary.currency || "INR")}</p>
          </div>
          <div className="rounded-lg border border-rose-200 bg-rose-50/50 p-2.5">
            <p className="text-[10px] font-bold uppercase text-rose-800">Refunded</p>
            <p className="text-base font-extrabold text-slate-900">{formatCurrency(summary.refunded_value, summary.currency || "INR")}</p>
          </div>
        </div>
      )}

      {subTab === "payments" && !error && (
        <>
          <select aria-label="Filter commercial payments by channel" className="sa-select w-60" value={channel} onChange={(e) => { setChannel(e.target.value); void load(e.target.value); }}>
            <option value="all">All Channels</option>
            <option value="individual_course">Individual Courses</option>
            <option value="individual_subscription">Individual Subscriptions</option>
            <option value="organization_team">Organization Team Plans</option>
          </select>
          {rows.length === 0 ? (
            <SaEmptyState icon={CreditCard} title="No live transactions" description="No payment records match the selected channel." />
          ) : (
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead>
                  <tr><th>Channel</th><th>Customer</th><th>Item</th><th>Amount</th><th>Ref</th><th>Status</th><th className="text-right">Action</th></tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={`${r.channel}-${r.id}`}>
                      <td><SaBadge tone="info">{r.channel.replace(/_/g, " ")}</SaBadge></td>
                      <td className="text-xs"><p className="font-semibold text-slate-900">{r.customer_name}</p><p className="text-[11px] text-slate-500">{r.customer_email}</p></td>
                      <td className="text-xs">{r.item_label}</td>
                      <td className="text-xs font-semibold">{formatCurrency(r.amount, r.currency || "INR")}</td>
                      <td className="font-mono text-[11px]">{r.reference}</td>
                      <td><SaStatusBadge status={r.status} /></td>
                      <td className="text-right">
                        {r.status === "pending" && r.review_url ? (
                          <div className="flex justify-end gap-1">
                            <SaButton size="sm" variant="outline" onClick={() => void handleReviewPayment(r, "approve")}>Approve</SaButton>
                            <SaButton size="sm" variant="danger" onClick={() => void handleReviewPayment(r, "reject")}>Reject</SaButton>
                          </div>
                        ) : <span className="text-[11px] text-slate-400">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}

      {subTab === "subscriptions" && !error && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 text-xs">
          <div className="rounded-xl border border-slate-200 p-3 space-y-2">
            <p className="font-bold text-slate-900">Individual Subscriptions ({indSubs.length})</p>
            {indSubs.length === 0 ? <p className="text-slate-500">No individual subscriptions yet.</p> : indSubs.slice(0, 10).map((s) => (
              <div key={String(s.id)} className="flex items-center justify-between border-t border-slate-100 pt-1.5">
                <span>{String(s.learner_email)} · {String(s.plan_name)}</span>
                <SaStatusBadge status={String(s.status)} />
              </div>
            ))}
          </div>
          <div className="rounded-xl border border-slate-200 p-3 space-y-2">
            <p className="font-bold text-slate-900">Organization Team Subscriptions ({orgSubs.length})</p>
            {orgSubs.length === 0 ? <p className="text-slate-500">No organization subscriptions yet.</p> : orgSubs.slice(0, 10).map((s) => (
              <div key={String(s.id)} className="flex items-center justify-between border-t border-slate-100 pt-1.5">
                <span>{String(s.organization_name)} · {String(s.seat_count)} seats</span>
                <SaStatusBadge status={String(s.status)} />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Phase 6: Live Support Tickets Panel
// ---------------------------------------------------------------------------

export function SaLiveSupportPanel() {
  const [tickets, setTickets] = useState<Array<Record<string, unknown>>>([]);
  const [orgs, setOrgs] = useState<Array<{ id: string; name: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [subject, setSubject] = useState("");
  const [email, setEmail] = useState("");
  const [desc, setDesc] = useState("");
  const [orgId, setOrgId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const parseErr = async (res: Response) => {
    try {
      const b = (await res.json()) as Record<string, unknown>;
      if (typeof b.detail === "string" && b.detail.trim()) return b.detail;
      const flat = Object.values(b).flat().map((v) => String(v)).filter(Boolean);
      if (flat.length > 0) return flat.join(" ");
    } catch { /* ignore */ }
    return `HTTP ${res.status}`;
  };

  const load = async () => {
    try {
      const [res, orgRes] = await Promise.all([
        authenticatedFetch(`${ADMIN_LMS_PREFIX}/support/tickets/`, { method: "GET" }),
        authenticatedFetch("/api/v1/organizations/provision/", { method: "GET" }),
      ]);
      if (!res.ok) { setError(`Support API unavailable (HTTP ${res.status}).`); return; }
      const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
      setTickets(data.results ?? []);
      if (orgRes.ok) {
        const orgData = (await orgRes.json()) as Array<{ id: string; name: string }> | { results?: Array<{ id: string; name: string }> };
        setOrgs(Array.isArray(orgData) ? orgData : (orgData.results ?? []));
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error.");
    }
  };

  useEffect(() => {
    let active = true;
    void Promise.all([
      authenticatedFetch(`${ADMIN_LMS_PREFIX}/support/tickets/`, { method: "GET" }),
      authenticatedFetch("/api/v1/organizations/provision/", { method: "GET" }),
    ])
      .then(async ([res, orgRes]) => {
        if (!active) return;
        if (!res.ok) { setError(`Support API unavailable (HTTP ${res.status}).`); return; }
        const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
        setTickets(data.results ?? []);
        if (orgRes.ok) {
          const orgData = (await orgRes.json()) as Array<{ id: string; name: string }> | { results?: Array<{ id: string; name: string }> };
          setOrgs(Array.isArray(orgData) ? orgData : (orgData.results ?? []));
        }
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Network error.");
      });
    return () => { active = false; };
  }, []);

  const createTicket = async () => {
    if (submitting || !subject.trim() || !email.trim() || !desc.trim()) return;
    setSubmitting(true);
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/support/tickets/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        subject,
        requester_email: email,
        description: desc,
        organization_id: orgId || null,
      }),
    });
    setSubmitting(false);
    if (!res.ok) {
      const msg = await parseErr(res);
      pushSaToast({ type: "error", title: "Failed to create ticket", message: msg });
      return;
    }
    setSubject(""); setEmail(""); setDesc(""); setOrgId("");
    pushSaToast({ type: "success", title: "Live ticket created", message: subject });
    await load();
  };

  const resolveTicket = async (id: string) => {
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/support/tickets/${encodeURIComponent(id)}/`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "resolved" }),
    });
    if (!res.ok) {
      const msg = await parseErr(res);
      pushSaToast({ type: "error", title: "Failed to resolve ticket", message: msg });
      return;
    }
    await load();
    pushSaToast({ type: "success", title: "Ticket resolved", message: id.slice(0, 8) });
  };

  return (
    <section aria-label="Live PostgreSQL Support Tickets" className="sa-surface space-y-3 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <LifeBuoy className="size-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Live PostgreSQL Support Tickets</h2>
          <SaBadge tone={error ? "warning" : "success"}>{error ? "Unavailable" : `${tickets.length} tickets`}</SaBadge>
        </div>
        <SaButton size="sm" variant="outline" onClick={() => void load()}><RefreshCw className="size-3.5" /> Sync</SaButton>
      </div>
      {error ? (
        <SaNoticeBanner tone="warning" title="Live Support API Unavailable">{error}</SaNoticeBanner>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-5">
            <input className="sa-input" placeholder="Subject" value={subject} onChange={(e) => setSubject(e.target.value)} />
            <input className="sa-input" placeholder="Requester email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <input className="sa-input" placeholder="Description" value={desc} onChange={(e) => setDesc(e.target.value)} />
            <select
              aria-label="Ticket organization"
              className="sa-select"
              value={orgId}
              onChange={(e) => setOrgId(e.target.value)}
            >
              <option value="">None — Individual Marketplace</option>
              {orgs.map((o) => (
                <option key={o.id} value={o.id}>{o.name}</option>
              ))}
            </select>
            <SaButton size="sm" disabled={submitting} onClick={() => void createTicket()}>
              {submitting ? "Creating..." : "Create Live Ticket"}
            </SaButton>
          </div>
          {tickets.length > 0 && (
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead><tr><th>Code</th><th>Subject</th><th>Requester</th><th>Org</th><th>Status</th><th className="text-right">Action</th></tr></thead>
                <tbody>
                  {tickets.map((t) => (
                    <tr key={String(t.id)}>
                      <td className="font-mono text-[11px]">{String(t.ticket_code)}</td>
                      <td className="text-xs font-semibold">{String(t.subject)}</td>
                      <td className="text-xs">{String(t.requester_email)}</td>
                      <td className="text-xs">{String(t.organization_name)}</td>
                      <td><SaStatusBadge status={String(t.status)} /></td>
                      <td className="text-right">
                        {t.status !== "resolved" && (
                          <SaButton size="sm" variant="outline" onClick={() => void resolveTicket(String(t.id))}>Resolve</SaButton>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Phase 6: Live Announcements Panel
// ---------------------------------------------------------------------------

export function SaLiveAnnouncementsPanel() {
  const [rows, setRows] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [audience, setAudience] = useState("all");

  const load = async () => {
    try {
      const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/announcements/`, { method: "GET" });
      if (!res.ok) { setError(`Announcements API unavailable (HTTP ${res.status}).`); return; }
      const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
      setRows(data.results ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error.");
    }
  };

  useEffect(() => {
    let active = true;
    void authenticatedFetch(`${ADMIN_LMS_PREFIX}/announcements/`, { method: "GET" })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) { setError(`Announcements API unavailable (HTTP ${res.status}).`); return; }
        const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
        setRows(data.results ?? []);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Network error.");
      });
    return () => { active = false; };
  }, []);

  const create = async () => {
    if (!title.trim() || !body.trim()) return;
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/announcements/`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title, body, audience }),
    });
    if (res.ok) { setTitle(""); setBody(""); await load(); pushSaToast({ type: "success", title: "Announcement saved", message: title }); }
  };

  const remove = async (id: string) => {
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/announcements/${encodeURIComponent(id)}/`, { method: "DELETE" });
    if (res.ok) { await load(); pushSaToast({ type: "warning", title: "Announcement deleted", message: id.slice(0, 8) }); }
  };

  return (
    <section aria-label="Live PostgreSQL Announcements" className="sa-surface space-y-3 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Megaphone className="size-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Live PostgreSQL Platform Announcements</h2>
          <SaBadge tone={error ? "warning" : "success"}>{error ? "Unavailable" : `${rows.length} live`}</SaBadge>
        </div>
        <SaButton size="sm" variant="outline" onClick={() => void load()}><RefreshCw className="size-3.5" /> Sync</SaButton>
      </div>
      {error ? (
        <SaNoticeBanner tone="warning" title="Live Announcements API Unavailable">{error}</SaNoticeBanner>
      ) : (
        <>
          <div className="grid grid-cols-1 gap-2 md:grid-cols-4">
            <input className="sa-input" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} />
            <input className="sa-input" placeholder="Announcement message" value={body} onChange={(e) => setBody(e.target.value)} />
            <select aria-label="Live announcement audience" className="sa-select" value={audience} onChange={(e) => setAudience(e.target.value)}>
              <option value="all">All Users</option>
              <option value="individual_learners">Individual Learners</option>
              <option value="organization_learners">Organization Learners</option>
              <option value="instructors">Instructors</option>
              <option value="org_admins">Organization Admins</option>
            </select>
            <SaButton size="sm" onClick={() => void create()}>Publish Live</SaButton>
          </div>
          {rows.length > 0 && (
            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {rows.map((a) => (
                <div key={String(a.id)} className="flex items-center justify-between gap-2 px-3 py-2 text-xs">
                  <div>
                    <p className="font-semibold text-slate-900">{String(a.title)} <SaBadge tone="info">{String(a.audience)}</SaBadge></p>
                    <p className="text-slate-600">{String(a.body)}</p>
                  </div>
                  <SaButton size="sm" variant="danger" onClick={() => void remove(String(a.id))}><Trash2 className="size-3.5" /></SaButton>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Phase 6: Live Security Sessions Panel (SimpleJWT Blacklist)
// ---------------------------------------------------------------------------

export function SaLiveSecuritySessionsPanel() {
  const [sessions, setSessions] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);

  const load = async () => {
    try {
      const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/security/sessions/`, { method: "GET" });
      if (!res.ok) { setError(`Security Sessions API unavailable (HTTP ${res.status}).`); return; }
      const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
      setSessions(data.results ?? []);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error.");
    }
  };

  useEffect(() => {
    let active = true;
    void authenticatedFetch(`${ADMIN_LMS_PREFIX}/security/sessions/`, { method: "GET" })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) { setError(`Security Sessions API unavailable (HTTP ${res.status}).`); return; }
        const data = (await res.json()) as { results?: Array<Record<string, unknown>> };
        setSessions(data.results ?? []);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Network error.");
      });
    return () => { active = false; };
  }, []);

  const revoke = async (id: number) => {
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/security/sessions/${id}/revoke/`, { method: "POST" });
    if (res.ok) { pushSaToast({ type: "warning", title: "Session revoked", message: `Token #${id} blacklisted` }); await load(); }
  };

  return (
    <section aria-label="Live JWT Refresh Sessions" className="sa-surface space-y-3 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="size-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Live JWT Sessions (SimpleJWT Blacklist)</h2>
          <SaBadge tone={error ? "warning" : "success"}>{error ? "Unavailable" : `${sessions.length} tokens`}</SaBadge>
        </div>
        <SaButton size="sm" variant="outline" onClick={() => void load()}><RefreshCw className="size-3.5" /> Sync</SaButton>
      </div>
      {error ? (
        <SaNoticeBanner tone="warning" title="Live Sessions API Unavailable">{error}</SaNoticeBanner>
      ) : (
        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead><tr><th>JTI Prefix</th><th>User Email</th><th>Expires</th><th>State</th><th className="text-right">Action</th></tr></thead>
            <tbody>
              {sessions.slice(0, 20).map((s) => (
                <tr key={String(s.id)}>
                  <td className="font-mono text-[11px]">{String(s.jti_prefix)}…</td>
                  <td className="text-xs">{String(s.user_email)}</td>
                  <td className="text-xs">{String(s.expires_at ?? "").slice(0, 16)}</td>
                  <td><SaBadge tone={s.is_revoked ? "danger" : "success"}>{s.is_revoked ? "Revoked" : "Active"}</SaBadge></td>
                  <td className="text-right">
                    {!s.is_revoked && (
                      <SaButton size="sm" variant="danger" onClick={() => void revoke(Number(s.id))}>Revoke</SaButton>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Phase 7: Live Adoption Funnel, Settings & Data Overview Panels
// ---------------------------------------------------------------------------

export function SaLiveAnalyticsFunnelPanel() {
  const [funnel, setFunnel] = useState<Array<{ stage: string; count: number }>>([]);
  const [topCourses, setTopCourses] = useState<Array<Record<string, unknown>>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void authenticatedFetch(`${ADMIN_LMS_PREFIX}/analytics/funnel/`, { method: "GET" })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) { setError(`Analytics Funnel API unavailable (HTTP ${res.status}).`); return; }
        const data = (await res.json()) as {
          funnel?: Array<{ stage: string; count: number }>;
          top_courses?: Array<Record<string, unknown>>;
        };
        setFunnel(data.funnel ?? []);
        setTopCourses(data.top_courses ?? []);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Network error.");
      });
    return () => { active = false; };
  }, []);

  return (
    <section aria-label="Live Learner Adoption Funnel" className="sa-surface space-y-3 p-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <BarChart3 className="size-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Live PostgreSQL Adoption Funnel & Top Courses</h2>
        </div>
        {funnel.length > 0 && (
          <SaButton size="sm" variant="outline" onClick={() => exportRowsToCsv("hrx-live-funnel.csv", ["Stage", "Learners"], funnel.map((f) => [f.stage, f.count]))}>
            <Download className="size-3.5" /> Export Funnel CSV
          </SaButton>
        )}
      </div>
      {error ? (
        <SaNoticeBanner tone="warning" title="Live Analytics API Unavailable">{error}</SaNoticeBanner>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
            {funnel.map((f) => (
              <div key={f.stage} className="rounded-xl border border-slate-200 bg-slate-50/70 p-3">
                <p className="text-[11px] font-semibold text-slate-500">{f.stage}</p>
                <p className="mt-1 text-xl font-extrabold text-slate-900">{f.count}</p>
              </div>
            ))}
          </div>
          {topCourses.length > 0 && (
            <p className="text-xs text-slate-600">
              Top courses: {topCourses.slice(0, 5).map((c) => `${String(c.title)} (${String(c.enrollments)})`).join(" · ")}
            </p>
          )}
        </>
      )}
    </section>
  );
}

export function SaLivePlatformSettingsPanel() {
  const [form, setForm] = useState({
    site_name: "",
    support_email: "",
    default_currency: "INR",
    platform_fee_pct: "15.00",
    require_course_approval: true,
    maintenance_mode: false,
    subscription_expiry_notice_days: 14,
  });
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    void authenticatedFetch(`${ADMIN_LMS_PREFIX}/settings/`, { method: "GET" })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) { setError(`Settings API unavailable (HTTP ${res.status}).`); return; }
        const data = (await res.json()) as typeof form;
        setForm({ ...form, ...data });
        setLoaded(true);
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Network error.");
      });
    return () => { active = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = async () => {
    setSaving(true);
    const res = await authenticatedFetch(`${ADMIN_LMS_PREFIX}/settings/`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (!res.ok) {
      pushSaToast({ type: "error", title: "Settings save failed", message: `HTTP ${res.status}` });
      setSaving(false);
      return;
    }
    const updated = (await res.json()) as typeof form;
    setForm(updated);
    pushSaToast({ type: "success", title: "Live settings saved", message: updated.site_name });
    setSaving(false);
  };

  return (
    <section aria-label="Live PostgreSQL Platform Settings" className="sa-surface space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Settings className="size-4 text-indigo-600" />
        <h2 className="text-sm font-bold text-slate-900">Live PostgreSQL Platform Settings</h2>
        <SaBadge tone={error ? "warning" : loaded ? "success" : "neutral"}>{error ? "Unavailable" : loaded ? "Synced" : "Loading"}</SaBadge>
      </div>
      {error ? (
        <SaNoticeBanner tone="warning" title="Live Settings API Unavailable">{error}</SaNoticeBanner>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3 text-xs">
          <input className="sa-input" placeholder="Site Name" value={form.site_name} onChange={(e) => setForm({ ...form, site_name: e.target.value })} />
          <input className="sa-input" placeholder="Support Email" value={form.support_email} onChange={(e) => setForm({ ...form, support_email: e.target.value })} />
          <select aria-label="Default currency" className="sa-select" value={form.default_currency} onChange={(e) => setForm({ ...form, default_currency: e.target.value })}>
            <option value="INR">INR</option><option value="USD">USD</option><option value="EUR">EUR</option><option value="GBP">GBP</option>
          </select>
          <input className="sa-input" placeholder="Platform Fee %" value={form.platform_fee_pct} onChange={(e) => setForm({ ...form, platform_fee_pct: e.target.value })} />
          <label className="flex items-center gap-2 font-medium text-slate-700">
            <input type="checkbox" checked={form.require_course_approval} onChange={(e) => setForm({ ...form, require_course_approval: e.target.checked })} />
            Require Course Approval
          </label>
          <SaButton size="sm" disabled={saving || !loaded} onClick={() => void save()}>{saving ? "Saving..." : "Save Live Settings"}</SaButton>
        </div>
      )}
    </section>
  );
}

export function SaLiveDataOverviewPanel() {
  const [tables, setTables] = useState<Array<{ name: string; count: number }>>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void authenticatedFetch(`${ADMIN_LMS_PREFIX}/data/overview/`, { method: "GET" })
      .then(async (res) => {
        if (!active) return;
        if (!res.ok) { setError(`Data Overview API unavailable (HTTP ${res.status}).`); return; }
        const data = (await res.json()) as { tables?: Array<{ name: string; count: number }>; backup_note?: string };
        setTables(data.tables ?? []);
        setNote(data.backup_note ?? "");
      })
      .catch((err: unknown) => {
        if (active) setError(err instanceof Error ? err.message : "Network error.");
      });
    return () => { active = false; };
  }, []);

  return (
    <section aria-label="Live PostgreSQL Record Counts" className="sa-surface space-y-3 p-4">
      <div className="flex items-center gap-2">
        <Database className="size-4 text-indigo-600" />
        <h2 className="text-sm font-bold text-slate-900">Live PostgreSQL Table Overview</h2>
      </div>
      {error ? (
        <SaNoticeBanner tone="warning" title="Live Data Overview Unavailable">{error}</SaNoticeBanner>
      ) : (
        <>
          {note && <p className="text-xs text-slate-600">{note}</p>}
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
            {tables.map((t) => (
              <div key={t.name} className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs">
                <p className="text-[11px] text-slate-500">{t.name}</p>
                <p className="text-base font-extrabold text-slate-900">{t.count}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
