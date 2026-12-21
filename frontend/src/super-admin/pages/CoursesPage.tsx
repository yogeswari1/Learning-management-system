import { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Eye, RefreshCw, Search, XCircle } from "lucide-react";

import { useAuth } from "@/context/useAuth";
import {
  SaButton,
  SaDrawer,
  SaEmptyState,
  SaNoticeBanner,
  SaPageHeader,
  SaPagination,
  SaSourceBadge,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import { tryFetchLiveCourses } from "@/super-admin/services/superAdminApi";
import {
  saActions,
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type { SaCourseRecord, SaCourseStatus } from "@/super-admin/types";

export function CoursesPage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";
  const canApprove = useSaPermission("courses", "approve");
  const pageSize = store.settings.preferences.rowsPerPage || 8;

  const [liveCourses, setLiveCourses] = useState<SaCourseRecord[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);

  const [search, setSearch] = useState("");
  const [orgFilter, setOrgFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [instructorFilter, setInstructorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | SaCourseStatus>("all");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedLive, setSelectedLive] = useState<SaCourseRecord | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);

  const loadLive = async () => {
    setLoadingLive(true);
    const rows = await tryFetchLiveCourses();
    setLiveCourses(rows);
    setLoadingLive(false);
  };

  useEffect(() => {
    let active = true;
    void tryFetchLiveCourses().then((rows) => {
      if (active) setLiveCourses(rows);
    });
    return () => {
      active = false;
    };
  }, []);

  const allCourses = useMemo(
    () => [...liveCourses, ...store.courses],
    [liveCourses, store.courses]
  );

  const orgOptions = useMemo(() => Array.from(new Set(allCourses.map((c) => c.organizationName))), [allCourses]);
  const catOptions = useMemo(() => Array.from(new Set(allCourses.map((c) => c.category))), [allCourses]);
  const instOptions = useMemo(() => Array.from(new Set(allCourses.map((c) => c.instructorName))), [allCourses]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allCourses.filter((c) => {
      if (orgFilter !== "all" && c.organizationName !== orgFilter) return false;
      if (categoryFilter !== "all" && c.category !== categoryFilter) return false;
      if (instructorFilter !== "all" && c.instructorName !== instructorFilter) return false;
      if (statusFilter !== "all" && c.status !== statusFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.courseCode.toLowerCase().includes(q) ||
        c.instructorName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [allCourses, search, orgFilter, categoryFilter, instructorFilter, statusFilter]);

  const selected = useMemo(
    () => selectedLive ?? store.courses.find((c) => c.id === selectedId) ?? null,
    [selectedLive, selectedId, store.courses]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const openCourse = (crs: SaCourseRecord) => {
    if (crs.source === "live_api") {
      setSelectedLive(crs);
      setSelectedId(null);
    } else {
      setSelectedLive(null);
      setSelectedId(crs.id);
    }
    setReviewNotes(crs.reviewNotes ?? "");
    setReviewError(null);
  };

  const handleReject = () => {
    if (!selected) return;
    if (!reviewNotes.trim()) {
      setReviewError("Please provide a rejection reason before rejecting.");
      return;
    }
    saActions.reviewCourse(selected.id, "rejected", reviewNotes, actor);
    setSelectedId(null);
  };

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Course Governance"
        description="Monitor courses across organizations, categories, and instructors with review history. Live backend courses remain strictly distinguished from demo courses."
        actions={
          <SaButton variant="outline" onClick={() => void loadLive()} disabled={loadingLive}>
            <RefreshCw className={`size-3.5 ${loadingLive ? "animate-spin" : ""}`} /> Sync Live Courses
          </SaButton>
        }
      />

      <SaNoticeBanner tone={liveCourses.length > 0 ? "success" : "info"} title={liveCourses.length > 0 ? "Live + Prototype Catalog" : "Prototype Catalog Active"}>
        {liveCourses.length > 0
          ? `Showing ${liveCourses.length} live Django course(s) alongside ${store.courses.length} prototype course(s). Local approvals only affect prototype courses.`
          : "Approving or rejecting prototype courses updates Dashboard counts, Organization statistics, and Audit Logs locally without altering live Django records."}
      </SaNoticeBanner>

      <div className="sa-surface grid grid-cols-1 gap-3 p-4 md:grid-cols-5">
        <div className="relative md:col-span-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
          <input type="search" className="sa-input pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search title, ID..." />
        </div>
        <select aria-label="Filter by organization" className="sa-select" value={orgFilter} onChange={(e) => { setOrgFilter(e.target.value); setPage(1); }}>
          <option value="all">All Organizations</option>
          {orgOptions.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
        <select aria-label="Filter by category" className="sa-select" value={categoryFilter} onChange={(e) => { setCategoryFilter(e.target.value); setPage(1); }}>
          <option value="all">All Categories</option>
          {catOptions.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select aria-label="Filter by instructor" className="sa-select" value={instructorFilter} onChange={(e) => { setInstructorFilter(e.target.value); setPage(1); }}>
          <option value="all">All Instructors</option>
          {instOptions.map((i) => <option key={i} value={i}>{i}</option>)}
        </select>
        <select aria-label="Filter by status" className="sa-select" value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value as "all" | SaCourseStatus); setPage(1); }}>
          <option value="all">All Statuses</option>
          <option value="published">Published</option>
          <option value="pending_approval">Pending Approval</option>
          <option value="under_review">Under Review</option>
          <option value="reported">Reported</option>
          <option value="draft">Draft</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {paged.length === 0 ? (
        <SaEmptyState icon={BookOpen} title="No courses match your filters" description="Clear search or dropdown filters to view all courses." />
      ) : (
        <div className="sa-surface space-y-3 p-4">
          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead>
                <tr><th>Course</th><th>Organization</th><th>Instructor</th><th>Enrollments</th><th>Status</th><th>Source</th><th className="text-right">Action</th></tr>
              </thead>
              <tbody>
                {paged.map((crs) => (
                  <tr key={crs.id}>
                    <td>
                      <p className="font-semibold text-slate-900">{crs.title}</p>
                      <p className="text-[11px] text-slate-500">{crs.courseCode} · {crs.category} · {crs.level}</p>
                    </td>
                    <td>{crs.organizationName}</td>
                    <td className="text-xs font-medium text-slate-800">{crs.instructorName}</td>
                    <td>{crs.enrollmentCount.toLocaleString()}</td>
                    <td><SaStatusBadge status={crs.status} /></td>
                    <td><SaSourceBadge source={crs.source} /></td>
                    <td className="text-right">
                      <SaButton size="sm" variant="outline" onClick={() => openCourse(crs)}>
                        <Eye className="size-3.5" /> Review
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

      <SaDrawer
        open={Boolean(selected)}
        title={selected?.title ?? ""}
        subtitle={`${selected?.courseCode ?? ""} · ${selected?.organizationName ?? ""}`}
        onClose={() => { setSelectedId(null); setSelectedLive(null); }}
        footer={
          selected && selected.source !== "live_api" && canApprove ? (
            <>
              <SaButton variant="danger" onClick={handleReject}>
                <XCircle className="size-3.5" /> Reject
              </SaButton>
              {selected.status === "published" ? (
                <SaButton variant="outline" onClick={() => { saActions.reviewCourse(selected.id, "draft", reviewNotes || "Unpublished by Super Admin.", actor); setSelectedId(null); }}>
                  Unpublish
                </SaButton>
              ) : (
                <SaButton onClick={() => { saActions.reviewCourse(selected.id, "published", reviewNotes, actor); setSelectedId(null); }}>
                  <CheckCircle2 className="size-3.5" /> Approve & Publish
                </SaButton>
              )}
            </>
          ) : (
            <SaButton variant="outline" onClick={() => { setSelectedId(null); setSelectedLive(null); }}>Close</SaButton>
          )
        }
      >
        {selected && (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap gap-2">
              <SaStatusBadge status={selected.status} />
              <SaSourceBadge source={selected.source} />
            </div>
            <p className="leading-relaxed text-slate-600">{selected.description}</p>
            {selected.reportedReason && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-red-800">
                <p className="font-bold">Reported Issue</p>
                <p className="mt-1">{selected.reportedReason}</p>
              </div>
            )}
            {selected.rejectionReason && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <p className="font-bold">Rejection Reason</p>
                <p className="mt-1">{selected.rejectionReason}</p>
              </div>
            )}
            <dl className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Instructor</dt><dd className="font-medium text-slate-900">{selected.instructorName}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Category</dt><dd className="font-medium text-slate-900">{selected.category}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Enrollments</dt><dd className="font-semibold text-slate-900">{selected.enrollmentCount.toLocaleString()}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Publication</dt><dd className="capitalize font-medium text-slate-900">{selected.publicationStatus}</dd></div>
            </dl>
            {selected.source === "live_api" ? (
              <SaNoticeBanner tone="info" title="Live Course Read-Only">
                Use Classic Admin → Instructor Management to review live backend course submissions.
              </SaNoticeBanner>
            ) : (
              <>
                <div>
                  <label className="mb-1 block font-semibold text-slate-700">Review Notes (required when rejecting)</label>
                  <textarea rows={3} className="sa-textarea" value={reviewNotes} onChange={(e) => { setReviewNotes(e.target.value); setReviewError(null); }} placeholder="Explain approval or rejection decision..." />
                  {reviewError && <p className="mt-1 font-medium text-red-600">{reviewError}</p>}
                </div>
                <div>
                  <h3 className="mb-2 font-bold text-slate-900">Review History</h3>
                  {(selected.reviewHistory ?? []).length === 0 ? (
                    <p className="text-slate-500">No review actions recorded yet.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {selected.reviewHistory.map((h) => (
                        <div key={h.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-slate-900">{h.reviewer}</span>
                            <SaStatusBadge status={h.decision} />
                          </div>
                          <p className="mt-1 text-slate-600">{h.notes}</p>
                          <p className="mt-0.5 text-[10px] text-slate-400">{h.timestamp}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </SaDrawer>
    </div>
  );
}
