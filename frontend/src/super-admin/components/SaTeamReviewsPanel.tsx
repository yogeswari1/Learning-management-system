import { useEffect, useState } from "react";
import { Building2, Eye, RefreshCw } from "lucide-react";

import { authenticatedFetch } from "@/lib/api";
import {
  SaBadge,
  SaButton,
  SaConfirmDialog,
  SaModal,
  SaNoticeBanner,
} from "@/super-admin/components/SaPrimitives";
import { pushSaToast } from "@/super-admin/store/superAdminStore";

interface PendingPricingRow {
  id: string;
  organization_name: string;
  organization_email: string;
  seat_count: number;
  billing_interval: string;
  currency: string;
}

interface PendingTeamPaymentRow {
  id: string;
  organization_name: string;
  seat_count?: number;
  submitted_by_email: string;
  amount: string;
  currency: string;
  payment_method: string;
  utr_number: string;
  has_proof?: boolean;
  proof_filename?: string | null;
  proof_url?: string | null;
  proof_image?: string | null;
}

async function parseApiError(res: Response): Promise<string> {
  try {
    const data = (await res.json()) as Record<string, unknown>;
    if (typeof data.detail === "string" && data.detail.trim()) return data.detail;
    if (typeof data.reason === "string" && data.reason.trim()) return data.reason;
    const flat = Object.values(data).flat().map((v) => String(v)).filter(Boolean);
    if (flat.length > 0) return flat.join(" ");
  } catch {
    // non-JSON body
  }
  return `HTTP ${res.status}`;
}

export function SaTeamReviewsPanel() {
  const [pricingQueue, setPricingQueue] = useState<PendingPricingRow[]>([]);
  const [paymentQueue, setPaymentQueue] = useState<PendingTeamPaymentRow[]>([]);
  const [priceInputs, setPriceInputs] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  const [priceConfirm, setPriceConfirm] = useState<{ row: PendingPricingRow; value: string } | null>(null);
  const [approveTarget, setApproveTarget] = useState<PendingTeamPaymentRow | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PendingTeamPaymentRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [rejectError, setRejectError] = useState<string | null>(null);

  const [proofModal, setProofModal] = useState<{
    row: PendingTeamPaymentRow;
    blobUrl: string | null;
    contentType: string;
    loading: boolean;
    error: string | null;
  } | null>(null);

  useEffect(() => {
    return () => {
      if (proofModal?.blobUrl) {
        URL.revokeObjectURL(proofModal.blobUrl);
      }
    };
  }, [proofModal]);

  const closeProofModal = () => {
    if (proofModal?.blobUrl) {
      URL.revokeObjectURL(proofModal.blobUrl);
    }
    setProofModal(null);
  };

  const openProofModal = async (row: PendingTeamPaymentRow) => {
    const targetUrl = row.proof_url || row.proof_image;
    if (!targetUrl) return;
    if (!row.proof_url && row.proof_image) {
      const isPdf = row.proof_image.toLowerCase().includes(".pdf");
      setProofModal({
        row,
        blobUrl: row.proof_image,
        contentType: isPdf ? "application/pdf" : "image/png",
        loading: false,
        error: null,
      });
      return;
    }
    setProofModal({ row, blobUrl: null, contentType: "", loading: true, error: null });
    try {
      const res = await authenticatedFetch(targetUrl, { method: "GET" });
      if (!res.ok) {
        const msg = await parseApiError(res);
        setProofModal({ row, blobUrl: null, contentType: "", loading: false, error: msg });
        pushSaToast({ type: "error", title: "Proof unavailable", message: msg });
        return;
      }
      const contentType = res.headers.get("Content-Type") ?? "";
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      setProofModal({ row, blobUrl, contentType, loading: false, error: null });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Network error loading proof.";
      setProofModal({ row, blobUrl: null, contentType: "", loading: false, error: msg });
    }
  };

  const load = async () => {
    setLoading(true);
    try {
      const [prRes, payRes] = await Promise.all([
        authenticatedFetch("/api/v1/organizations/admin/team-subscriptions/pending-pricing/", { method: "GET" }),
        authenticatedFetch("/api/v1/organizations/admin/team-payments/pending/", { method: "GET" }),
      ]);
      if (!prRes.ok || !payRes.ok) {
        setError(`Team review queues unavailable (HTTP ${prRes.ok ? payRes.status : prRes.status}).`);
        setLoading(false);
        return;
      }
      const prData = (await prRes.json()) as { results?: PendingPricingRow[] } | PendingPricingRow[];
      const payData = (await payRes.json()) as { results?: PendingTeamPaymentRow[] } | PendingTeamPaymentRow[];
      setPricingQueue(Array.isArray(prData) ? prData : (prData.results ?? []));
      setPaymentQueue(Array.isArray(payData) ? payData : (payData.results ?? []));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Network error loading team reviews.");
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    void Promise.all([
      authenticatedFetch("/api/v1/organizations/admin/team-subscriptions/pending-pricing/", { method: "GET" }),
      authenticatedFetch("/api/v1/organizations/admin/team-payments/pending/", { method: "GET" }),
    ])
      .then(async ([prRes, payRes]) => {
        if (!active) return;
        if (!prRes.ok || !payRes.ok) {
          setError(`Team review queues unavailable (HTTP ${prRes.ok ? payRes.status : prRes.status}).`);
          return;
        }
        const prData = (await prRes.json()) as { results?: PendingPricingRow[] } | PendingPricingRow[];
        const payData = (await payRes.json()) as { results?: PendingTeamPaymentRow[] } | PendingTeamPaymentRow[];
        setPricingQueue(Array.isArray(prData) ? prData : (prData.results ?? []));
        setPaymentQueue(Array.isArray(payData) ? payData : (payData.results ?? []));
      })
      .catch(() => {
        if (active) setError("Network error loading team reviews.");
      });
    return () => { active = false; };
  }, []);

  const confirmSetPrice = async () => {
    if (!priceConfirm || busyKey) return;
    const { row, value } = priceConfirm;
    setPriceConfirm(null);
    setBusyKey(`price:${row.id}`);
    const res = await authenticatedFetch(
      `/api/v1/organizations/admin/team-subscriptions/${encodeURIComponent(row.id)}/set-price/`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ price_per_seat: value }),
      }
    );
    setBusyKey(null);
    if (!res.ok) {
      const msg = await parseApiError(res);
      pushSaToast({ type: "error", title: "Pricing failed", message: msg });
      return;
    }
    pushSaToast({ type: "success", title: "Team pricing assigned", message: `${row.organization_name} (${row.currency} ${value}/seat)` });
    await load();
  };

  const confirmApprovePayment = async () => {
    if (!approveTarget || busyKey) return;
    const row = approveTarget;
    setApproveTarget(null);
    setBusyKey(`pay:${row.id}`);
    const res = await authenticatedFetch(
      `/api/v1/organizations/admin/team-payments/${encodeURIComponent(row.id)}/approve/`,
      {
        method: "POST",
      }
    );
    setBusyKey(null);
    if (!res.ok) {
      const msg = await parseApiError(res);
      pushSaToast({ type: "error", title: "Approval failed", message: msg });
      return;
    }
    pushSaToast({ type: "success", title: "Team payment approved", message: `${row.organization_name} activated.` });
    await load();
  };

  const confirmRejectPayment = async () => {
    if (!rejectTarget || busyKey) return;
    if (rejectReason.trim().length < 5) {
      setRejectError("Rejection reason must be at least 5 characters.");
      return;
    }
    const row = rejectTarget;
    const reason = rejectReason.trim();
    setBusyKey(`pay:${row.id}`);
    const res = await authenticatedFetch(
      `/api/v1/organizations/admin/team-payments/${encodeURIComponent(row.id)}/reject/`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason }),
      }
    );
    setBusyKey(null);
    if (!res.ok) {
      const msg = await parseApiError(res);
      setRejectError(msg);
      pushSaToast({ type: "error", title: "Rejection failed", message: msg });
      return;
    }
    setRejectTarget(null);
    setRejectReason("");
    setRejectError(null);
    pushSaToast({ type: "warning", title: "Team payment rejected", message: row.organization_name });
    await load();
  };

  return (
    <section aria-label="Team Plan Pricing and Payment Review Queues" className="sa-surface space-y-4 p-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Building2 className="size-4 text-indigo-600" />
          <h2 className="text-sm font-bold text-slate-900">Team Plan Pricing & Payment Review Queues</h2>
          <SaBadge tone={pricingQueue.length + paymentQueue.length > 0 ? "warning" : "success"}>
            {pricingQueue.length} pricing · {paymentQueue.length} payments
          </SaBadge>
        </div>
        <SaButton size="sm" variant="outline" disabled={loading} onClick={() => void load()}>
          <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Sync Queues
        </SaButton>
      </div>

      {error && <SaNoticeBanner tone="warning" title="Team Review Queue Unavailable">{error}</SaNoticeBanner>}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2 text-xs">
        <div className="rounded-xl border border-slate-200 p-3 space-y-2">
          <p className="font-bold text-slate-900">Pending Team Pricing ({pricingQueue.length})</p>
          {pricingQueue.length === 0 ? <p className="text-slate-500">No enquiries awaiting pricing.</p> : pricingQueue.map((row) => (
            <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
              <div>
                <p className="font-semibold text-slate-900">{row.organization_name}</p>
                <p className="text-[11px] text-slate-500">{row.seat_count} seats · {row.billing_interval}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  aria-label={`Price per seat for ${row.organization_name}`}
                  placeholder={`${row.currency}/seat`}
                  value={priceInputs[row.id] ?? ""}
                  onChange={(e) => setPriceInputs({ ...priceInputs, [row.id]: e.target.value })}
                  className="sa-input w-24 py-1 text-xs"
                />
                <SaButton
                  size="sm"
                  disabled={busyKey === `price:${row.id}`}
                  onClick={() => {
                    const v = Number(priceInputs[row.id] ?? "");
                    if (!Number.isFinite(v) || v <= 0) {
                      pushSaToast({ type: "error", title: "Invalid price", message: "Enter a per-seat price greater than 0." });
                      return;
                    }
                    setPriceConfirm({ row, value: v.toFixed(2) });
                  }}
                >
                  {busyKey === `price:${row.id}` ? "Saving..." : "Set Price"}
                </SaButton>
              </div>
            </div>
          ))}
        </div>

        <div className="rounded-xl border border-slate-200 p-3 space-y-2">
          <p className="font-bold text-slate-900">Pending Team Payments ({paymentQueue.length})</p>
          {paymentQueue.length === 0 ? <p className="text-slate-500">No team payments awaiting review.</p> : paymentQueue.map((row) => {
            const isBusy = busyKey === `pay:${row.id}`;
            return (
              <div key={row.id} className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                <div>
                  <p className="font-semibold text-slate-900">{row.organization_name}</p>
                  <p className="text-[11px] text-slate-500">{row.currency} {row.amount} · {row.payment_method} · UTR {row.utr_number}</p>
                </div>
                <div className="flex flex-wrap items-center gap-1">
                  {(row.has_proof && row.proof_url) || row.proof_image ? (
                    <SaButton size="sm" variant="outline" onClick={() => void openProofModal(row)}>
                      <Eye className="size-3.5" /> View Proof
                    </SaButton>
                  ) : (
                    <SaBadge tone="neutral">No proof attached</SaBadge>
                  )}
                  <SaButton size="sm" variant="outline" disabled={isBusy} onClick={() => setApproveTarget(row)}>Approve</SaButton>
                  <SaButton size="sm" variant="danger" disabled={isBusy} onClick={() => { setRejectTarget(row); setRejectReason(""); setRejectError(null); }}>Reject</SaButton>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <SaModal
        open={Boolean(proofModal)}
        title={`Payment Proof — ${proofModal?.row.organization_name ?? ""}`}
        onClose={closeProofModal}
        footer={
          <>
            {proofModal?.blobUrl && (
              <a
                href={proofModal.blobUrl}
                download={proofModal.row.proof_filename || `proof-${proofModal.row.id.slice(0, 8)}`}
                className="sa-btn sa-btn-outline sa-btn-sm"
              >
                Download
              </a>
            )}
            <SaButton variant="outline" onClick={closeProofModal}>Close</SaButton>
          </>
        }
      >
        <div className="space-y-2 text-xs">
          {proofModal?.loading ? (
            <p className="text-slate-500">Loading payment proof...</p>
          ) : proofModal?.error ? (
            <SaNoticeBanner tone="warning" title="Proof Unavailable">{proofModal.error}</SaNoticeBanner>
          ) : proofModal?.blobUrl ? (
            proofModal.contentType.includes("pdf") ? (
              <iframe
                title={`Payment proof PDF for ${proofModal.row.organization_name}`}
                src={proofModal.blobUrl}
                className="h-96 w-full rounded-lg border border-slate-200"
              />
            ) : (
              <img
                src={proofModal.blobUrl}
                alt={`Payment proof for ${proofModal.row.organization_name}`}
                className="max-h-96 w-full rounded-lg border border-slate-200 object-contain bg-slate-50"
              />
            )
          ) : (
            <p className="text-slate-500">No payment proof available.</p>
          )}
        </div>
      </SaModal>

      <SaConfirmDialog
        open={Boolean(priceConfirm)}
        title="Confirm Team Plan Pricing"
        message={`Assign ${priceConfirm?.row.currency ?? ""} ${priceConfirm?.value ?? ""}/seat for "${priceConfirm?.row.organization_name ?? ""}" (${priceConfirm?.row.seat_count ?? 0} seats)?`}
        confirmLabel="Confirm Price"
        onCancel={() => setPriceConfirm(null)}
        onConfirm={() => void confirmSetPrice()}
      />

      <SaConfirmDialog
        open={Boolean(approveTarget)}
        title="Approve Team Plan Payment"
        message={`Approve payment UTR "${approveTarget?.utr_number ?? ""}" and activate "${approveTarget?.organization_name ?? ""}" subscription?`}
        confirmLabel="Approve & Activate"
        onCancel={() => setApproveTarget(null)}
        onConfirm={() => void confirmApprovePayment()}
      />

      <SaModal
        open={Boolean(rejectTarget)}
        title={`Reject Payment — ${rejectTarget?.organization_name ?? ""}`}
        onClose={() => { setRejectTarget(null); setRejectError(null); }}
        footer={
          <>
            <SaButton variant="outline" onClick={() => { setRejectTarget(null); setRejectError(null); }}>Cancel</SaButton>
            <SaButton variant="danger" disabled={Boolean(busyKey)} onClick={() => void confirmRejectPayment()}>
              {busyKey ? "Rejecting..." : "Confirm Reject"}
            </SaButton>
          </>
        }
      >
        <div className="space-y-2 text-xs">
          <p className="text-slate-600">Provide a written rejection reason (minimum 5 characters). Recorded in the audit trail.</p>
          <textarea
            rows={3}
            className="sa-textarea"
            value={rejectReason}
            onChange={(e) => { setRejectReason(e.target.value); setRejectError(null); }}
            placeholder="Reason for rejecting this payment..."
          />
          {rejectError && <p role="alert" className="font-medium text-red-600">{rejectError}</p>}
        </div>
      </SaModal>
    </section>
  );
}
