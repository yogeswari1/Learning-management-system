import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Award, Eye, Plus, RefreshCw, Search } from "lucide-react";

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
  SaSourceBadge,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import { tryFetchLiveCertificates } from "@/super-admin/services/superAdminApi";
import { saActions, useSaPermission, useSaStore } from "@/super-admin/store/superAdminStore";
import type { SaCertificateRecord } from "@/super-admin/types";

export function CertificatesPage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";
  const canCreate = useSaPermission("certificates", "create");
  const canEdit = useSaPermission("certificates", "edit");
  const pageSize = store.settings.preferences.rowsPerPage || 8;

  const [liveCerts, setLiveCerts] = useState<SaCertificateRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [syncStatus, setSyncStatus] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "issued" | "revoked">("all");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedLive, setSelectedLive] = useState<SaCertificateRecord | null>(null);

  const [issueOpen, setIssueOpen] = useState(false);
  const students = store.users.filter((u) => u.role === "student");
  const [studentId, setStudentId] = useState(students[0]?.id ?? "");
  const [courseId, setCourseId] = useState(store.courses[0]?.id ?? "");
  const [enrollmentId, setEnrollmentId] = useState("");
  const [issueError, setIssueError] = useState<string | null>(null);

  const completedEnrollmentsForStudent = useMemo(
    () =>
      store.enrollments.filter(
        (e) => e.studentId === studentId && e.status === "completed"
      ),
    [store.enrollments, studentId]
  );

  const [revokeReason, setRevokeReason] = useState("");
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const syncLive = async () => {
    setLoading(true);
    setSyncStatus(null);
    const data = await tryFetchLiveCertificates();
    setLiveCerts(data);
    setSyncStatus(
      data.length > 0
        ? `Synced ${data.length} live backend certificate(s).`
        : "No live backend certificates returned (backend may be unreachable or empty). Showing prototype registry only."
    );
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    void tryFetchLiveCertificates().then((rows) => {
      if (active) setLiveCerts(rows);
    });
    return () => {
      active = false;
    };
  }, []);

  const allCerts = useMemo(() => [...liveCerts, ...store.certificates], [liveCerts, store.certificates]);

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
    () => selectedLive ?? store.certificates.find((c) => c.id === selectedId) ?? null,
    [selectedLive, selectedId, store.certificates]
  );

  const handleIssue = (e: FormEvent) => {
    e.preventDefault();
    const linked = enrollmentId
      ? store.enrollments.find((enr) => enr.id === enrollmentId)
      : undefined;
    if (enrollmentId && (!linked || linked.studentId !== studentId || linked.status !== "completed")) {
      return setIssueError("Selected enrollment must be a completed record belonging to the chosen student.");
    }
    const targetCourseId = linked ? linked.courseId : courseId;
    const res = saActions.issueDemoCertificate(
      studentId,
      targetCourseId,
      actor,
      linked ? { enrollmentId: linked.id, completionRoute: linked.source } : undefined
    );
    if (!res.ok) return setIssueError(res.error ?? "Select valid student and course.");
    setIssueError(null);
    setEnrollmentId("");
    setIssueOpen(false);
  };

  const handleRevoke = () => {
    if (!selected) return;
    if (!revokeReason.trim()) return setRevokeError("Revocation reason is required.");
    saActions.setCertificateStatus(selected.id, "revoked", revokeReason.trim(), actor);
    setRevokeReason("");
    setRevokeError(null);
  };

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Certificates & Achievements Registry"
        description="Monitor live backend certificates alongside prototype issuance, revocation with mandatory reason, restoration, and status history."
        actions={
          <>
            <SaButton variant="outline" onClick={() => void syncLive()} disabled={loading}>
              <RefreshCw className={`size-3.5 ${loading ? "animate-spin" : ""}`} /> Sync Live Registry
            </SaButton>
            {canCreate && (
              <SaButton onClick={() => setIssueOpen(true)}>
                <Plus className="size-3.5" /> Issue Demo Certificate
              </SaButton>
            )}
          </>
        }
      />

      <SaNoticeBanner tone={liveCerts.length > 0 ? "success" : "info"} title={liveCerts.length > 0 ? "Live + Demo Registry" : "Prototype Certificate Registry"}>
        Revoking or restoring a demonstration certificate updates Dashboard counts and Audit Logs locally only — it does NOT revoke actual backend certificates.
      </SaNoticeBanner>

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
                      <SaButton size="sm" variant="outline" onClick={() => { if (c.source === "live_api") { setSelectedLive(c); setSelectedId(null); } else { setSelectedLive(null); setSelectedId(c.id); } setRevokeReason(""); setRevokeError(null); }}>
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

      <SaModal open={issueOpen} title="Issue Demonstration Certificate" description="Must reference a valid student and course in the prototype store." onClose={() => setIssueOpen(false)} footer={<><SaButton variant="outline" onClick={() => setIssueOpen(false)}>Cancel</SaButton><SaButton onClick={(e) => handleIssue(e as unknown as FormEvent)}>Issue Certificate</SaButton></>}>
        <form onSubmit={handleIssue} className="space-y-3 text-xs">
          {issueError && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{issueError}</p>}
          <div>
            <label htmlFor="sa-cert-student" className="mb-1 block font-semibold text-slate-700">Student *</label>
            <select id="sa-cert-student" className="sa-select" value={studentId} onChange={(e) => { setStudentId(e.target.value); setEnrollmentId(""); setIssueError(null); }}>
              {students.map((s) => <option key={s.id} value={s.id}>{s.fullName} ({s.email})</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="sa-cert-enrollment" className="mb-1 block font-semibold text-slate-700">Linked Completed Enrollment (optional)</label>
            <select
              id="sa-cert-enrollment"
              className="sa-select"
              value={enrollmentId}
              onChange={(e) => {
                const nextId = e.target.value;
                setEnrollmentId(nextId);
                const match = completedEnrollmentsForStudent.find((enr) => enr.id === nextId);
                if (match) setCourseId(match.courseId);
                setIssueError(null);
              }}
            >
              <option value="">Manual issuance (no linked enrollment)</option>
              {completedEnrollmentsForStudent.map((enr) => (
                <option key={enr.id} value={enr.id}>
                  {enr.courseTitle} — {enr.source === "individual_marketplace" ? "Individual Marketplace" : "Organization Assigned"} ({enr.id})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="sa-cert-course" className="mb-1 block font-semibold text-slate-700">Course *</label>
            <select id="sa-cert-course" className="sa-select" disabled={Boolean(enrollmentId)} value={courseId} onChange={(e) => setCourseId(e.target.value)}>
              {store.courses.map((c) => <option key={c.id} value={c.id}>{c.title}</option>)}
            </select>
          </div>
        </form>
      </SaModal>

      <SaDrawer open={Boolean(selected)} title={selected?.certificateCode ?? ""} subtitle="Certificate Verification & Status History" onClose={() => { setSelectedId(null); setSelectedLive(null); }} footer={<SaButton variant="outline" onClick={() => { setSelectedId(null); setSelectedLive(null); }}>Close</SaButton>}>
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
            {canEdit && selected.source !== "live_api" && (
              selected.status === "issued" ? (
                <div className="space-y-2 rounded-xl border border-red-200 bg-red-50/70 p-3">
                  <label className="block font-bold text-red-900">Revoke Demo Certificate (Reason Required)</label>
                  <input className="sa-input" value={revokeReason} onChange={(e) => { setRevokeReason(e.target.value); setRevokeError(null); }} placeholder="State reason for revocation..." />
                  {revokeError && <p className="font-medium text-red-700">{revokeError}</p>}
                  <SaButton size="sm" variant="danger" onClick={handleRevoke}>Revoke Demo Certificate</SaButton>
                </div>
              ) : (
                <SaButton size="sm" onClick={() => saActions.setCertificateStatus(selected.id, "issued", "Restored after verification review.", actor)}>
                  Restore Demo Certificate
                </SaButton>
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
