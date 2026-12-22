import { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Eye, RefreshCw, Search, XCircle } from "lucide-react";

import { useAuth } from "@/context/useAuth";
import {
  SaBadge,
  SaButton,
  SaConfirmDialog,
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
  saSelectors,
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type {
  SaCourseRecord,
  SaCourseStatus,
  SaCourseVisibility,
  SaMarketAvailability,
} from "@/super-admin/types";

const MARKET_LABELS: Record<SaMarketAvailability, string> = {
  marketplace_only: "Marketplace Only",
  organization_only: "Organization Only",
  both: "Both Markets",
};

const MARKET_TONES: Record<SaMarketAvailability, "success" | "info" | "violet"> = {
  marketplace_only: "success",
  organization_only: "info",
  both: "violet",
};

const VISIBILITY_LABELS: Record<SaCourseVisibility, string> = {
  public: "Public",
  restricted: "Restricted",
  hidden: "Hidden",
};

const VISIBILITY_TONES: Record<SaCourseVisibility, "success" | "warning" | "danger"> = {
  public: "success",
  restricted: "warning",
  hidden: "danger",
};

function getDiscoverabilityLabel(course: SaCourseRecord): { label: string; tone: "success" | "warning" | "neutral" | "danger" } {
  if (!course.marketAvailability || !course.visibility) {
    return { label: "Unknown (Not reported by API)", tone: "neutral" };
  }
  if (course.visibility === "hidden") {
    return { label: "Not Publicly Discoverable (Hidden)", tone: "danger" };
  }
  if (course.marketAvailability === "organization_only") {
    return { label: "Organization Only", tone: "neutral" };
  }
  if (course.visibility === "restricted") {
    return { label: "Not Publicly Discoverable (Restricted)", tone: "warning" };
  }
  if (course.status !== "published") {
    return { label: "Not Publicly Discoverable (Unpublished)", tone: "warning" };
  }
  return { label: "Publicly Discoverable", tone: "success" };
}

export function CoursesPage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";
  const canApprove = useSaPermission("courses", "approve");
  const canEdit = useSaPermission("courses", "edit");
  const pageSize = store.settings.preferences.rowsPerPage || 8;

  const [liveCourses, setLiveCourses] = useState<SaCourseRecord[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);

  const [search, setSearch] = useState("");
  const [orgFilter, setOrgFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [instructorFilter, setInstructorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | SaCourseStatus>("all");
  const [marketFilter, setMarketFilter] = useState<"all" | SaMarketAvailability | "unspecified">("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | SaCourseVisibility | "unspecified">("all");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedLive, setSelectedLive] = useState<SaCourseRecord | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [marketDraft, setMarketDraft] = useState<SaMarketAvailability>("organization_only");
  const [visibilityDraft, setVisibilityDraft] = useState<SaCourseVisibility>("restricted");
  const [marketError, setMarketError] = useState<string | null>(null);
  const [confirmMarketChange, setConfirmMarketChange] = useState(false);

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
      if (marketFilter === "unspecified" && c.marketAvailability) return false;
      if (marketFilter !== "all" && marketFilter !== "unspecified" && c.marketAvailability !== marketFilter) return false;
      if (visibilityFilter === "unspecified" && c.visibility) return false;
      if (visibilityFilter !== "all" && visibilityFilter !== "unspecified" && c.visibility !== visibilityFilter) return false;
      if (!q) return true;
      return (
        c.title.toLowerCase().includes(q) ||
        c.courseCode.toLowerCase().includes(q) ||
        c.instructorName.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q)
      );
    });
  }, [allCourses, search, orgFilter, categoryFilter, instructorFilter, statusFilter, marketFilter, visibilityFilter]);

  const selected = useMemo(
    () => selectedLive ?? store.courses.find((c) => c.id === selectedId) ?? null,
    [selectedLive, selectedId, store.courses]
  );

  const selectedEnrollments = useMemo(
    () => (selected && selected.source !== "live_api" ? store.enrollments.filter((e) => e.courseId === selected.id) : []),
    [selected, store.enrollments]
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
    setMarketDraft(crs.marketAvailability ?? (crs.organizationId ? "organization_only" : "marketplace_only"));
    setVisibilityDraft(crs.visibility ?? (crs.organizationId ? "restricted" : "public"));
    setMarketError(null);
  };

  const applyMarketSettings = () => {
    if (!selected || selected.source === "live_api") return;
    const res = saActions.updateCourseMarket(selected.id, marketDraft, visibilityDraft, actor);
    if (!res.ok) {
      setMarketError(res.error ?? "Could not update course market settings.");
    } else {
      setMarketError(null);
    }
    setConfirmMarketChange(false);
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

      <div className="sa-surface grid grid-cols-1 gap-3 p-4 md:grid-cols-4">
        <div className="relative md:col-span-2">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
          <input type="search" className="sa-input pl-9" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search title, ID, instructor..." />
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
        <select aria-label="Filter by market availability" className="sa-select" value={marketFilter} onChange={(e) => { setMarketFilter(e.target.value as "all" | SaMarketAvailability | "unspecified"); setPage(1); }}>
          <option value="all">All Markets</option>
          <option value="marketplace_only">Marketplace Only</option>
          <option value="organization_only">Organization Only</option>
          <option value="both">Both Markets</option>
          <option value="unspecified">Unspecified (Live)</option>
        </select>
        <select aria-label="Filter by visibility" className="sa-select" value={visibilityFilter} onChange={(e) => { setVisibilityFilter(e.target.value as "all" | SaCourseVisibility | "unspecified"); setPage(1); }}>
          <option value="all">All Visibility</option>
          <option value="public">Public</option>
          <option value="restricted">Restricted</option>
          <option value="hidden">Hidden</option>
          <option value="unspecified">Unspecified (Live)</option>
        </select>
      </div>

      {paged.length === 0 ? (
        <SaEmptyState icon={BookOpen} title="No courses match your filters" description="Clear search or dropdown filters to view all courses." />
      ) : (
        <div className="sa-surface space-y-3 p-4">
          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead>
                <tr><th>Course</th><th>Market & Visibility</th><th>Organization</th><th>Instructor</th><th>Enrollments</th><th>Status</th><th>Source</th><th className="text-right">Action</th></tr>
              </thead>
              <tbody>
                {paged.map((crs) => (
                  <tr key={crs.id}>
                    <td>
                      <p className="font-semibold text-slate-900">{crs.title}</p>
                      <p className="text-[11px] text-slate-500">{crs.courseCode} · {crs.category} · {crs.level}</p>
                    </td>
                    <td>
                      <div className="flex flex-col items-start gap-1">
                        {crs.marketAvailability ? (
                          <SaBadge tone={MARKET_TONES[crs.marketAvailability]}>
                            {MARKET_LABELS[crs.marketAvailability]}
                          </SaBadge>
                        ) : (
                          <SaBadge tone="neutral">Unspecified</SaBadge>
                        )}
                        {crs.visibility ? (
                          <SaBadge tone={VISIBILITY_TONES[crs.visibility]}>
                            {VISIBILITY_LABELS[crs.visibility]}
                          </SaBadge>
                        ) : (
                          <SaBadge tone="neutral">Unknown</SaBadge>
                        )}
                        {crs.visibility === "hidden" && (
                          <span className="text-[10px] font-semibold text-red-600">Not discoverable</span>
                        )}
                      </div>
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
        {selected && (() => {
          const discoverability = getDiscoverabilityLabel(selected);
          return (
          <div className="space-y-4 text-xs">
            <div className="flex flex-wrap gap-2">
              <SaStatusBadge status={selected.status} />
              {selected.marketAvailability && (
                <SaBadge tone={MARKET_TONES[selected.marketAvailability]}>
                  {MARKET_LABELS[selected.marketAvailability]}
                </SaBadge>
              )}
              {selected.visibility && (
                <SaBadge tone={VISIBILITY_TONES[selected.visibility]}>
                  {VISIBILITY_LABELS[selected.visibility]}
                </SaBadge>
              )}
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
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Market Availability</dt><dd className="font-medium text-slate-900">{selected.marketAvailability ? MARKET_LABELS[selected.marketAvailability] : "Unspecified (Live API)"}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Visibility</dt><dd className="font-medium text-slate-900">{selected.visibility ? VISIBILITY_LABELS[selected.visibility] : "Unspecified (Live API)"}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Discoverability</dt><dd><SaBadge tone={discoverability.tone}>{discoverability.label}</SaBadge></dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Enrollments</dt><dd className="font-semibold text-slate-900">{selected.enrollmentCount.toLocaleString()}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Publication</dt><dd className="capitalize font-medium text-slate-900">{selected.publicationStatus}</dd></div>
            </dl>
            {selected.marketAvailability === "both" && (
              <p className="rounded-lg border border-violet-200 bg-violet-50 px-3 py-2 text-[11px] text-violet-900">
                Single canonical course record shared across both Individual Marketplace and Organization Learning.
              </p>
            )}
            {selected.source === "live_api" ? (
              <SaNoticeBanner tone="info" title="Live Course Read-Only">
                Use Classic Admin → Instructor Management to review live backend course submissions. Market availability and visibility are not reported by this live endpoint.
              </SaNoticeBanner>
            ) : (
              <>
                {(canEdit || canApprove) && (
                  <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-bold text-slate-900">Market Availability & Visibility</h3>
                      <SaBadge tone={getDiscoverabilityLabel({ ...selected, marketAvailability: marketDraft, visibility: visibilityDraft }).tone}>
                        {getDiscoverabilityLabel({ ...selected, marketAvailability: marketDraft, visibility: visibilityDraft }).label}
                      </SaBadge>
                    </div>
                    {marketError && (
                      <div className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-[11px] text-red-700">{marketError}</div>
                    )}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      <div>
                        <label htmlFor="sa-course-market" className="mb-1 block font-semibold text-slate-700">Market Availability</label>
                        <select
                          id="sa-course-market"
                          className="sa-select"
                          value={marketDraft}
                          onChange={(e) => { setMarketDraft(e.target.value as SaMarketAvailability); setMarketError(null); }}
                        >
                          <option value="marketplace_only">Marketplace Only</option>
                          <option value="organization_only">Organization Only</option>
                          <option value="both">Both Markets</option>
                        </select>
                      </div>
                      <div>
                        <label htmlFor="sa-course-visibility" className="mb-1 block font-semibold text-slate-700">Visibility</label>
                        <select
                          id="sa-course-visibility"
                          className="sa-select"
                          value={visibilityDraft}
                          onChange={(e) => { setVisibilityDraft(e.target.value as SaCourseVisibility); setMarketError(null); }}
                        >
                          <option value="public">Public</option>
                          <option value="restricted">Restricted</option>
                          <option value="hidden">Hidden</option>
                        </select>
                      </div>
                    </div>
                    <div className="flex justify-end gap-1.5">
                      <SaButton
                        size="sm"
                        variant="outline"
                        disabled={
                          marketDraft === selected.marketAvailability &&
                          visibilityDraft === selected.visibility
                        }
                        onClick={() => {
                          setMarketDraft(selected.marketAvailability ?? "organization_only");
                          setVisibilityDraft(selected.visibility ?? "restricted");
                          setMarketError(null);
                        }}
                      >
                        Cancel
                      </SaButton>
                      <SaButton
                        size="sm"
                        disabled={
                          marketDraft === selected.marketAvailability &&
                          visibilityDraft === selected.visibility
                        }
                        onClick={() => {
                          if (marketDraft !== selected.marketAvailability) {
                            setConfirmMarketChange(true);
                          } else {
                            applyMarketSettings();
                          }
                        }}
                      >
                        Save Market Settings
                      </SaButton>
                    </div>
                  </div>
                )}
                <div>
                  <h3 className="mb-2 font-bold text-slate-900">Linked Enrollment Records (Read-Only)</h3>
                  {selectedEnrollments.length === 0 ? (
                    <p className="text-slate-500">No linked prototype enrollment records for this course.</p>
                  ) : (
                    <div className="space-y-1.5">
                      {selectedEnrollments.map((enr) => {
                        const effectiveAccess = saSelectors.getEffectiveEnrollmentAccessStatus(enr);
                        return (
                          <div key={enr.id} className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="font-semibold text-slate-900">{enr.studentName}</span>
                              <SaBadge tone={effectiveAccess === "active" ? "success" : effectiveAccess === "expired" ? "warning" : "danger"}>
                                Access: {effectiveAccess}
                              </SaBadge>
                            </div>
                            <div className="mt-1 flex flex-wrap gap-2 text-[11px] text-slate-600">
                              <SaBadge tone={enr.source === "individual_marketplace" ? "success" : "info"}>
                                {enr.source === "individual_marketplace" ? "Individual Marketplace" : "Organization Assigned"}
                              </SaBadge>
                              <span>Status: <strong className="capitalize">{enr.status}</strong></span>
                              <span>Progress: <strong>{enr.progressPct}%</strong></span>
                              {enr.accessExpiresAt && <span>Expires: <strong>{enr.accessExpiresAt}</strong></span>}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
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
          );
        })()}
      </SaDrawer>

      <SaConfirmDialog
        open={confirmMarketChange && Boolean(selected)}
        title="Confirm Market Availability Change"
        message={`Change "${selected?.title ?? ""}" market availability from "${selected?.marketAvailability?.replace(/_/g, " ") ?? "unspecified"}" to "${marketDraft.replace(/_/g, " ")}"? Existing enrollments and assignments will be preserved without duplication.`}
        confirmLabel="Confirm Change"
        onCancel={() => setConfirmMarketChange(false)}
        onConfirm={applyMarketSettings}
      />
    </div>
  );
}
