import { useEffect, useMemo, useState } from "react";
import { BookOpen, CheckCircle2, Eye, RefreshCw, Search, XCircle } from "lucide-react";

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
  fetchAdminEnrollments,
  fetchCourseReviews,
  reviewCourseAction,
  updateAdminEnrollment,
  updateLiveCourse,
  type SaCourseReviewAction,
  type SaLiveEnrollment,
} from "@/super-admin/services/superAdminApi";
import {
  pushSaToast,
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type {
  SaCourseRecord,
  SaCourseStatus,
  SaCourseVisibility,
  SaMarketAvailability,
} from "@/super-admin/types";
import { formatCurrency } from "@/super-admin/utils/currency";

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
  const store = useSaStore();
  const canApprove = useSaPermission("courses", "approve");
  const canEdit = useSaPermission("courses", "edit");
  const pageSize = store.settings.preferences.rowsPerPage || 8;

  const [activeTab, setActiveTab] = useState<"courses" | "enrollments">("courses");
  const [liveCourses, setLiveCourses] = useState<SaCourseRecord[]>([]);
  const [loadingLive, setLoadingLive] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [submittingAction, setSubmittingAction] = useState<SaCourseReviewAction | null>(null);
  const [savingMarket, setSavingMarket] = useState(false);
  const [editMarket, setEditMarket] = useState<SaMarketAvailability>("both");
  const [editVisibility, setEditVisibility] = useState<SaCourseVisibility>("public");

  const [enrollments, setEnrollments] = useState<SaLiveEnrollment[]>([]);
  const [enrError, setEnrError] = useState<string | null>(null);
  const [enrSearch, setEnrSearch] = useState("");
  const [enrStatus, setEnrStatus] = useState<"all" | "active" | "completed" | "cancelled">("all");
  const [updatingEnrId, setUpdatingEnrId] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [orgFilter, setOrgFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [instructorFilter, setInstructorFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState<"all" | SaCourseStatus>("all");
  const [marketFilter, setMarketFilter] = useState<"all" | SaMarketAvailability | "unspecified">("all");
  const [visibilityFilter, setVisibilityFilter] = useState<"all" | SaCourseVisibility | "unspecified">("all");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [reviewNotes, setReviewNotes] = useState("");
  const [reviewError, setReviewError] = useState<string | null>(null);

  const loadLive = async () => {
    setLoadingLive(true);
    setLoadError(null);
    const [res, enrRes] = await Promise.all([fetchCourseReviews(), fetchAdminEnrollments()]);
    if (res.ok) {
      setLiveCourses(res.data ?? []);
    } else {
      setLiveCourses([]);
      setLoadError(res.error ?? "Failed to load live course reviews.");
    }
    if (enrRes.ok) {
      setEnrollments(enrRes.data ?? []);
      setEnrError(null);
    } else {
      setEnrollments([]);
      setEnrError(enrRes.error ?? "Failed to load enrollments.");
    }
    setLoadingLive(false);
  };

  useEffect(() => {
    let active = true;
    void fetchCourseReviews().then((res) => {
      if (!active) return;
      if (res.ok) {
        setLiveCourses(res.data ?? []);
        setLoadError(null);
      } else {
        setLiveCourses([]);
        setLoadError(res.error ?? "Failed to load live course reviews.");
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (activeTab !== "enrollments") return;
    let active = true;
    void fetchAdminEnrollments().then((res) => {
      if (!active) return;
      if (res.ok) {
        setEnrollments(res.data ?? []);
        setEnrError(null);
      } else {
        setEnrollments([]);
        setEnrError(res.error ?? "Failed to load enrollments.");
      }
    });
    return () => {
      active = false;
    };
  }, [activeTab]);

  const filteredEnrollments = useMemo(() => {
    const q = enrSearch.trim().toLowerCase();
    return enrollments.filter((e) => {
      if (enrStatus !== "all" && e.status !== enrStatus) return false;
      if (!q) return true;
      return (
        e.learnerName.toLowerCase().includes(q) ||
        e.learnerEmail.toLowerCase().includes(q) ||
        e.courseTitle.toLowerCase().includes(q)
      );
    });
  }, [enrollments, enrSearch, enrStatus]);

  const handleEnrollmentStatus = async (
    enr: SaLiveEnrollment,
    nextStatus: "active" | "completed" | "cancelled"
  ) => {
    setUpdatingEnrId(enr.id);
    const res = await updateAdminEnrollment(enr.id, {
      status: nextStatus,
      progress_percent: nextStatus === "completed" ? 100 : enr.progressPercent,
    });
    if (!res.ok) {
      pushSaToast({ type: "error", title: "Enrollment update failed", message: res.error ?? "Error" });
      setUpdatingEnrId(null);
      return;
    }
    pushSaToast({
      type: nextStatus === "cancelled" ? "warning" : "success",
      title: `Enrollment ${nextStatus}`,
      message: `${enr.learnerEmail} · ${enr.courseTitle}`,
    });
    const refreshed = await fetchAdminEnrollments();
    if (refreshed.ok) {
      setEnrollments(refreshed.data ?? []);
      setEnrError(null);
    }
    setUpdatingEnrId(null);
  };

  const allCourses = liveCourses;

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
    () => (selectedId ? allCourses.find((c) => c.id === selectedId) ?? null : null),
    [selectedId, allCourses]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const paged = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const openCourse = (crs: SaCourseRecord) => {
    setSelectedId(crs.id);
    setReviewNotes(crs.reviewNotes ?? "");
    setEditMarket(crs.marketAvailability ?? "both");
    setEditVisibility(crs.visibility ?? "public");
    setReviewError(null);
  };

  const handleSaveMarketSettings = async () => {
    if (!selected) return;
    setSavingMarket(true);
    setReviewError(null);
    const res = await updateLiveCourse(selected.id, {
      market_availability: editMarket,
      visibility: editVisibility,
    });
    if (!res.ok) {
      setReviewError(res.error ?? "Failed to update market & visibility settings.");
      setSavingMarket(false);
      return;
    }
    pushSaToast({
      type: "success",
      title: "Course availability updated",
      message: `${selected.title} → ${MARKET_LABELS[editMarket]} / ${VISIBILITY_LABELS[editVisibility]}`,
    });
    const refreshed = await fetchCourseReviews();
    if (refreshed.ok) {
      setLiveCourses(refreshed.data ?? []);
    }
    setSavingMarket(false);
  };

  const handleReviewAction = async (action: SaCourseReviewAction) => {
    if (!selected) return;
    if (action === "reject" && reviewNotes.trim().length < 5) {
      setReviewError("Please provide rejection feedback (at least 5 characters).");
      return;
    }
    setSubmittingAction(action);
    setReviewError(null);
    const res = await reviewCourseAction(selected.id, action, reviewNotes);
    if (!res.ok) {
      setReviewError(res.error ?? "Failed to submit review action.");
      setSubmittingAction(null);
      return;
    }
    pushSaToast({
      type: action === "reject" ? "warning" : "success",
      title: `Course review: ${action.replace(/_/g, " ")}`,
      message: selected.title,
    });
    const refreshed = await fetchCourseReviews();
    if (refreshed.ok) {
      setLiveCourses(refreshed.data ?? []);
      setLoadError(null);
    } else {
      setLoadError(refreshed.error ?? "Review saved, but failed to refresh live queue.");
    }
    setSubmittingAction(null);
    setSelectedId(null);
  };

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Course Governance"
        description="Live backend course review queue backed by /api/v1/admin/course-reviews/. Actions persist directly to PostgreSQL and refetch live state."
        actions={
          <SaButton variant="outline" onClick={() => void loadLive()} disabled={loadingLive}>
            <RefreshCw className={`size-3.5 ${loadingLive ? "animate-spin" : ""}`} /> Sync Live Courses
          </SaButton>
        }
      />

      {loadError ? (
        <SaNoticeBanner tone="warning" title="Live Course Review API Unavailable">
          {loadError}
        </SaNoticeBanner>
      ) : (
        <SaNoticeBanner tone="success" title="Live Backend Course Reviews">
          Showing {liveCourses.length} live Django course(s) from /api/v1/admin/course-reviews/. All review actions write directly to the backend and refresh from PostgreSQL.
        </SaNoticeBanner>
      )}

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setActiveTab("courses")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
            activeTab === "courses"
              ? "bg-indigo-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Course Queue ({allCourses.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("enrollments")}
          className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
            activeTab === "enrollments"
              ? "bg-indigo-600 text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          Enrollments & Access ({enrollments.length})
        </button>
      </div>

      {activeTab === "enrollments" ? (
        <div className="space-y-4">
          {enrError && (
            <SaNoticeBanner tone="warning" title="Live Enrollments API Unavailable">
              {enrError}
            </SaNoticeBanner>
          )}
          <div className="sa-surface grid grid-cols-1 gap-3 p-4 md:grid-cols-3">
            <div className="relative md:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                className="sa-input pl-9"
                value={enrSearch}
                onChange={(e) => setEnrSearch(e.target.value)}
                placeholder="Search learner name, email, or course..."
              />
            </div>
            <select
              aria-label="Filter enrollments by status"
              className="sa-select"
              value={enrStatus}
              onChange={(e) => setEnrStatus(e.target.value as "all" | "active" | "completed" | "cancelled")}
            >
              <option value="all">All Statuses</option>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Revoked / Cancelled</option>
            </select>
          </div>
          {filteredEnrollments.length === 0 ? (
            <SaEmptyState icon={BookOpen} title="No enrollments found" description="No live enrollment records match your filter." />
          ) : (
            <div className="sa-surface p-4">
              <div className="sa-table-wrap">
                <table className="sa-table">
                  <thead>
                    <tr>
                      <th>Learner</th>
                      <th>Course</th>
                      <th>Progress</th>
                      <th>Amount Paid</th>
                      <th>Status</th>
                      <th className="text-right">Access Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredEnrollments.map((enr) => (
                      <tr key={enr.id}>
                        <td>
                          <p className="font-semibold text-slate-900">{enr.learnerName}</p>
                          <p className="text-[11px] text-slate-500">{enr.learnerEmail}</p>
                        </td>
                        <td className="font-medium text-slate-800">{enr.courseTitle}</td>
                        <td>{enr.progressPercent}%</td>
                        <td>{formatCurrency(enr.amountPaid, "INR")}</td>
                        <td><SaStatusBadge status={enr.status} /></td>
                        <td className="text-right">
                          <div className="flex justify-end gap-1.5">
                            {enr.status !== "active" && (
                              <SaButton
                                size="sm"
                                variant="outline"
                                disabled={updatingEnrId === enr.id}
                                onClick={() => void handleEnrollmentStatus(enr, "active")}
                              >
                                Restore
                              </SaButton>
                            )}
                            {enr.status === "active" && (
                              <SaButton
                                size="sm"
                                variant="outline"
                                disabled={updatingEnrId === enr.id}
                                onClick={() => void handleEnrollmentStatus(enr, "completed")}
                              >
                                Complete
                              </SaButton>
                            )}
                            {enr.status !== "cancelled" && (
                              <SaButton
                                size="sm"
                                variant="danger"
                                disabled={updatingEnrId === enr.id}
                                onClick={() => void handleEnrollmentStatus(enr, "cancelled")}
                              >
                                Revoke
                              </SaButton>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      ) : (
      <>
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
      </>
      )}

      <SaDrawer
        open={Boolean(selected)}
        title={selected?.title ?? ""}
        subtitle={`${selected?.courseCode ?? ""} · ${selected?.organizationName ?? ""}`}
        onClose={() => { setSelectedId(null); setReviewError(null); }}
        footer={
          selected && (canApprove || canEdit) ? (
            <>
              <SaButton variant="outline" onClick={() => { setSelectedId(null); setReviewError(null); }}>
                Close
              </SaButton>
              <SaButton
                variant="danger"
                disabled={submittingAction !== null}
                onClick={() => void handleReviewAction("reject")}
              >
                <XCircle className="size-3.5" /> {submittingAction === "reject" ? "Rejecting..." : "Reject"}
              </SaButton>
              {selected.status !== "under_review" && selected.status !== "published" && (
                <SaButton
                  variant="outline"
                  disabled={submittingAction !== null}
                  onClick={() => void handleReviewAction("start_review")}
                >
                  {submittingAction === "start_review" ? "Starting..." : "Start Review"}
                </SaButton>
              )}
              {selected.status !== "published" && (
                <SaButton
                  variant="outline"
                  disabled={submittingAction !== null}
                  onClick={() => void handleReviewAction("approve")}
                >
                  {submittingAction === "approve" ? "Approving..." : "Approve"}
                </SaButton>
              )}
              {selected.status !== "published" && (
                <SaButton
                  disabled={submittingAction !== null}
                  onClick={() => void handleReviewAction("publish")}
                >
                  <CheckCircle2 className="size-3.5" /> {submittingAction === "publish" ? "Publishing..." : "Publish"}
                </SaButton>
              )}
            </>
          ) : (
            <SaButton variant="outline" onClick={() => { setSelectedId(null); setReviewError(null); }}>Close</SaButton>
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
            {selected.rejectionReason && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-amber-900">
                <p className="font-bold">Rejection / Review Feedback</p>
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
            <div>
              <label htmlFor="sa-course-review-notes" className="mb-1 block font-semibold text-slate-700">Review Notes (minimum 5 characters when rejecting)</label>
              <textarea
                id="sa-course-review-notes"
                rows={3}
                className="sa-textarea"
                value={reviewNotes}
                onChange={(e) => { setReviewNotes(e.target.value); setReviewError(null); }}
                placeholder="Explain start_review, approval, publish, or rejection decision..."
              />
              {reviewError && <p role="alert" className="mt-1 font-medium text-red-600">{reviewError}</p>}
            </div>
            {(canEdit || canApprove) && (
              <div className="space-y-2.5 rounded-xl border border-indigo-200 bg-indigo-50/40 p-3.5">
                <p className="font-bold text-slate-900">Dual-Market Availability & Visibility (Live)</p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <div>
                    <label htmlFor="sa-course-market-select" className="mb-1 block font-semibold text-slate-700">Market Availability</label>
                    <select
                      id="sa-course-market-select"
                      className="sa-select"
                      value={editMarket}
                      onChange={(e) => setEditMarket(e.target.value as SaMarketAvailability)}
                    >
                      <option value="marketplace_only">Marketplace Only</option>
                      <option value="organization_only">Organization Only</option>
                      <option value="both">Both Markets</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="sa-course-visibility-select" className="mb-1 block font-semibold text-slate-700">Catalog Visibility</label>
                    <select
                      id="sa-course-visibility-select"
                      className="sa-select"
                      value={editVisibility}
                      onChange={(e) => setEditVisibility(e.target.value as SaCourseVisibility)}
                    >
                      <option value="public">Public</option>
                      <option value="restricted">Restricted</option>
                      <option value="hidden">Hidden</option>
                    </select>
                  </div>
                </div>
                <SaButton
                  size="sm"
                  variant="outline"
                  disabled={savingMarket}
                  onClick={() => void handleSaveMarketSettings()}
                >
                  {savingMarket ? "Saving..." : "Save Market & Visibility"}
                </SaButton>
              </div>
            )}
            <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-[11px] text-slate-600">
              Review actions persist to PostgreSQL via <code>/api/v1/admin/course-reviews/</code> and market/visibility settings persist via <code>PATCH /api/v1/admin/lms/courses/&lt;id&gt;/</code> with backend audit logs.
            </p>
          </div>
          );
        })()}
      </SaDrawer>
    </div>
  );
}
