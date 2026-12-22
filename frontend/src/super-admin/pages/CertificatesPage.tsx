import { useEffect, useMemo, useState } from "react";
import { Award, Eye, RefreshCw, Search } from "lucide-react";

import {
  SaBadge,
  SaButton,
  SaDrawer,
  SaEmptyState,
  SaNoticeBanner,
  SaPageHeader,
  SaPagination,
  SaSourceBadge,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import {
  fetchCertificates,
  revokeLiveCertificate,
} from "@/super-admin/services/superAdminApi";
import {
  pushSaToast,
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type { SaCertificateRecord } from "@/super-admin/types";

export function CertificatesPage() {
  const store = useSaStore();
  const canEdit = useSaPermission("certificates", "edit");
  const pageSize = store.settings.preferences.rowsPerPage || 8;

  const [liveCerts, setLiveCerts] = useState<SaCertificateRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "issued" | "revoked">("all");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [revokeReason, setRevokeReason] = useState("");
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const syncLive = async () => {
    setLoading(true);
    setSyncStatus(null);
    setLoadError(null);
    const res = await fetchCertificates();
    if (res.ok) {
      const data = res.data ?? [];
      setLiveCerts(data);
      setSyncStatus(
        data.length > 0
          ? `Synced ${data.length} live backend certificate(s).`
          : "No live backend certificates returned from /api/v1/certificates/."
      );
    } else {
      setLiveCerts([]);
      setLoadError(res.error ?? "Failed to load live certificates.");
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    void fetchCertificates().then((res) => {
      if (!active) return;
      if (res.ok) {
        setLiveCerts(res.data ?? []);
        setLoadError(null);
      } else {
        setLiveCerts([]);
        setLoadError(res.error ?? "Failed to load live certificates.");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const allCerts = liveCerts;

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCerts.filter((c) => {
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.certificateCode.toLowerCase().includes(q) ||
        c.studentName.toLowerCase().includes(q) ||
        c.courseTitle.toLowerCase().includes(q) ||
        c.organizationName.toLowerCase().includes(q)
      );
    });
  }, [allCerts, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const selected = useMemo(
    () => (selectedId ? allCerts.find((c) => c.id === selectedId) ?? null : null),
    [selectedId, allCerts]
  );

  const handleRevoke = async () => {
    if (!selected) return;
    if (!revokeReason.trim()) return setRevokeError("Revocation reason is required.");
    setRevoking(true);
    setRevokeError(null);
    const res = await revokeLiveCertificate(selected.id, revokeReason.trim());
    if (!res.ok) {
      setRevokeError(res.error ?? "Failed to revoke certificate.");
      setRevoking(false);
      return;
    }
    pushSaToast({
      type: "warning",
      title: "Certificate revoked",
      message: selected.certificateCode,
    });
    setRevokeReason("");
    const refreshed = await fetchCertificates();
    if (refreshed.ok) {
      setLiveCerts(refreshed.data ?? []);
      setLoadError(null);
    } else {
      setLoadError(refreshed.error ?? "Certificate revoked, but failed to refresh registry.");
    }
    setRevoking(false);
  };

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Certificates & Achievements Registry"
        description="Live backend certificate registry backed by /api/v1/certificates/ with audited revocation. Actions refetch directly from PostgreSQL."
        actions={
          <SaButton variant="outline" onClick={() => void syncLive()} disabled={loading}>
            <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Sync Live Registry
          </SaButton>
        }
      />

      {loadError ? (
        <SaNoticeBanner tone="warning" title="Live Certificate API Unavailable">
          {loadError}
        </SaNoticeBanner>
      ) : (
        <SaNoticeBanner tone="info" title="Live Backend Certificate Registry">
          Listing and revocation write directly to PostgreSQL via <code>/api/v1/certificates/</code>. Note: manual issuance and restoration endpoints do not exist on the backend yet, and revoking currently marks the underlying course enrollment as cancelled.
        </SaNoticeBanner>
      )}

      {syncStatus && (
        <div role="status" className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-2 text-xs text-slate-700">
          {syncStatus}
        </div>
      )}

      <div className="sa-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
          <input type="search" className="sa-input pl-9" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search certificate ID, student, course..." />
        </div>
        <div className="flex gap-1.5">
          {(["all", "issued", "revoked"] as const).map((st) => (
            <button key={st} type="button" onClick={() => setStatusFilter(st)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize cursor-pointer ${statusFilter === st ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>
              {st}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <SaEmptyState icon={Award} title="No certificates found" description="Try updating your search or status filter." />
      ) : (
        <div className="sa-surface space-y-3 p-4">
          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead><tr><th>Certificate ID</th><th>Student</th><th>Course</th><th>Route / Affiliation</th><th>Issued</th><th>Status</th><th>Source</th><th className="text-right">Details</th></tr></thead>
              <tbody>
                {paged.map((c) => (
                  <tr key={c.id}>
                    <td className="font-mono text-xs font-semibold text-indigo-700">{c.certificateCode}</td>
                    <td><p className="font-semibold text-slate-900">{c.studentName}</p><p className="text-[11px] text-slate-500">{c.studentEmail}</p></td>
                    <td className="max-w-[220px] truncate">{c.courseTitle}</td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        <span>{c.organizationName}</span>
                        {c.completionRoute && (
                          <SaBadge tone={c.completionRoute === "individual_marketplace" ? "success" : "info"}>
                            {c.completionRoute === "individual_marketplace" ? "Individual Marketplace" : "Organization Assigned"}
                          </SaBadge>
                        )}
                      </div>
                    </td>
                    <td className="text-xs text-slate-500 whitespace-nowrap">{c.issuedAt}</td>
                    <td><SaStatusBadge status={c.status} /></td>
                    <td><SaSourceBadge source={c.source} /></td>
                    <td className="text-right">
                      <SaButton size="sm" variant="outline" onClick={() => { setSelectedId(c.id); setRevokeReason(""); setRevokeError(null); }}>
                        <Eye className="size-3.5" /> View
                      </SaButton>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <SaPagination page={currentPage} totalPages={totalPages} totalItems={filtered.length} onPageChange={setPage} />
        </div>
      )}

      <SaDrawer open={Boolean(selected)} title={selected?.certificateCode ?? ""} subtitle="Certificate Verification & Status History" onClose={() => setSelectedId(null)} footer={<SaButton variant="outline" onClick={() => setSelectedId(null)}>Close</SaButton>}>
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="rounded-2xl border-2 border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-violet-50 p-5 text-center">
              <Award className="mx-auto size-10 text-indigo-600" />
              <p className="mt-2 text-[10px] font-bold uppercase tracking-widest text-indigo-600">HRX SOFTWARE SOLUTION</p>
              <p className="mt-1 text-base font-bold text-slate-900">{selected.studentName}</p>
              <p className="mt-1 text-slate-600">Completed</p>
              <p className="mt-0.5 font-semibold text-slate-900">{selected.courseTitle}</p>
              <p className="mt-3 font-mono text-[11px] text-slate-500">{selected.certificateCode}</p>
            </div>
            <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Status</dt><dd><SaStatusBadge status={selected.status} /></dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Organization</dt><dd className="font-medium text-slate-900">{selected.organizationName}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5">
                <dt className="text-slate-500">Completion Route</dt>
                <dd>
                  {selected.completionRoute ? (
                    <SaBadge tone={selected.completionRoute === "individual_marketplace" ? "success" : "info"}>
                      {selected.completionRoute === "individual_marketplace" ? "Individual Marketplace" : "Organization Assigned"}
                    </SaBadge>
                  ) : (
                    <span className="text-slate-400">Not linked</span>
                  )}
                </dd>
              </div>
              {selected.enrollmentId && (
                <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Enrollment ID</dt><dd className="font-mono text-slate-700">{selected.enrollmentId}</dd></div>
              )}
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Issued Date</dt><dd className="font-medium text-slate-900">{selected.issuedAt}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Hash</dt><dd className="font-mono text-slate-700">{selected.verificationHash}</dd></div>
            </dl>
            {canEdit && (
              selected.status === "issued" ? (
                <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/70 p-3">
                  <label htmlFor="sa-cert-revoke-reason" className="block font-bold text-red-900">Revoke Certificate (Reason Required)</label>
                  <input id="sa-cert-revoke-reason" className="sa-input" value={revokeReason} onChange={(e) => { setRevokeReason(e.target.value); setRevokeError(null); }} placeholder="State reason for revocation..." />
                  {revokeError && <p role="alert" className="font-medium text-red-700">{revokeError}</p>}
                  <SaButton size="sm" variant="danger" disabled={revoking} onClick={() => void handleRevoke()}>
                    {revoking ? "Revoking..." : "Revoke Certificate"}
                  </SaButton>
                </div>
              ) : (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
                  Certificate restoration is not yet supported by the live backend API.
                </p>
              )
            )}
            {(selected.history ?? []).length > 0 && (
              <div>
                <h3 className="mb-2 font-bold text-slate-900">Status History</h3>
                <div className="space-y-1.5">
                  {selected.history.map((h) => (
                    <div key={h.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                      <div className="flex items-center justify-between"><span className="font-semibold">{h.actor}</span><SaStatusBadge status={h.status} /></div>
                      <p className="mt-1 text-slate-600">{h.reason}</p>
                      <p className="text-[10px] text-slate-400">{h.timestamp}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </SaDrawer>
    </div>
  );
}
