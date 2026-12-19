import { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  Ban,
  BookCheck,
  CheckCircle2,
  Eye,
  FileText,
  GraduationCap,
  History,
  PlayCircle,
  Search,
  ShieldAlert,
  UserCheck,
  X,
  XCircle,
} from "lucide-react";

import { CourseStatusBadge } from "@/components/courses/CourseStatusBadge";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import {
  approveInstructorApplication,
  fetchAdminCourseReviews,
  fetchAdminInstructorApplications,
  fetchAdminInstructorProfiles,
  fetchBackendAuditLogs,
  rejectInstructorApplication,
  reviewAdminCourse,
  updateInstructorProfileStatus,
  type BackendAuditLogItem,
  type InstructorApplicationRecord,
  type InstructorCourseRecord,
  type InstructorProfileRecord,
} from "@/lib/instructors-api";

type ActiveTab = "applications" | "instructors" | "courses" | "audit";

export function InstructorManagementPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("applications");
  const [applications, setApplications] = useState<InstructorApplicationRecord[]>(
    []
  );
  const [profiles, setProfiles] = useState<InstructorProfileRecord[]>([]);
  const [courses, setCourses] = useState<InstructorCourseRecord[]>([]);
  const [auditLogs, setAuditLogs] = useState<BackendAuditLogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [selectedApplication, setSelectedApplication] =
    useState<InstructorApplicationRecord | null>(null);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>(
    {}
  );
  const [courseNotes, setCourseNotes] = useState<Record<string, string>>({});

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [appRes, profRes, courseRes, auditRes] = await Promise.all([
        fetchAdminInstructorApplications("all", ""),
        fetchAdminInstructorProfiles(),
        fetchAdminCourseReviews(),
        fetchBackendAuditLogs(),
      ]);
      setApplications(appRes.results ?? []);
      setProfiles(profRes.results ?? []);
      setCourses(courseRes.results ?? []);
      setAuditLogs(auditRes.results ?? []);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load Super Admin instructor management data."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  const filteredApplications = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((app) => {
      if (statusFilter !== "all" && app.status !== statusFilter) return false;
      if (!q) return true;
      return (
        app.full_name.toLowerCase().includes(q) ||
        app.email.toLowerCase().includes(q) ||
        app.area_of_expertise.toLowerCase().includes(q)
      );
    });
  }, [applications, search, statusFilter]);

  const pendingCount = applications.filter((a) => a.status === "pending").length;
  const activeInstructors = profiles.filter((p) => p.status === "active").length;
  const pendingCoursesCount = courses.filter(
    (c) => c.status === "submitted" || c.status === "under_review"
  ).length;

  const kpis: KpiMetricItem[] = [
    {
      id: "pending-apps",
      label: "Pending Applications",
      value: loading ? "—" : String(pendingCount),
      caption: "Instructor requests awaiting review",
      icon: GraduationCap,
      isAvailable: true,
      loading,
      tone: "warning",
    },
    {
      id: "active-instructors",
      label: "Active Instructors",
      value: loading ? "—" : String(activeInstructors),
      caption: "Verified educators with portal access",
      icon: UserCheck,
      isAvailable: true,
      loading,
      tone: "success",
    },
    {
      id: "courses-to-review",
      label: "Courses In Review",
      value: loading ? "—" : String(pendingCoursesCount),
      caption: "Submitted courses awaiting admin publish",
      icon: BookCheck,
      isAvailable: true,
      loading,
      tone: "brand",
    },
    {
      id: "audit-events",
      label: "Governance Events",
      value: loading ? "—" : String(auditLogs.length),
      caption: "Recorded backend audit trail entries",
      icon: History,
      isAvailable: true,
      loading,
      tone: "neutral",
    },
  ];

  async function handleApproveApp(appId: string) {
    setBusyId(appId);
    setError(null);
    setFeedback(null);
    try {
      await approveInstructorApplication(appId);
      setFeedback("Instructor application approved and portal access granted.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to approve.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleRejectApp(appId: string) {
    const reason = (rejectReasons[appId] ?? "").trim();
    if (!reason) {
      setError("Please enter a rejection reason before rejecting an application.");
      return;
    }
    setBusyId(appId);
    setError(null);
    setFeedback(null);
    try {
      await rejectInstructorApplication(appId, reason);
      setFeedback("Application rejected with recorded feedback.");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to reject.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleProfileStatus(
    profileId: string,
    status: "active" | "suspended" | "deactivated"
  ) {
    setBusyId(profileId);
    setError(null);
    setFeedback(null);
    try {
      await updateInstructorProfileStatus(profileId, status);
      setFeedback(`Instructor status updated to ${status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleCourseReview(
    courseId: string,
    action: "start_review" | "approve" | "publish" | "reject"
  ) {
    const notes = (courseNotes[courseId] ?? "").trim();
    if (action === "reject" && !notes) {
      setError("Please provide review notes explaining why the course was rejected.");
      return;
    }
    setBusyId(courseId);
    setError(null);
    setFeedback(null);
    try {
      const updated = await reviewAdminCourse(courseId, action, notes);
      setFeedback(`Course "${updated.title}" updated to ${updated.status}.`);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Course review action failed.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Instructor Governance"
        title="Instructor Applications & Course Reviews"
        description="Review onboarding applications, manage instructor account status, approve submitted courses, and inspect backend audit logs."
      />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      <KpiCardGrid items={kpis} columns={4} ariaLabel="Instructor management KPIs" />

      {/* Section tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E2E8F0] pb-2">
        {(
          [
            { id: "applications", label: `Applications (${applications.length})` },
            { id: "instructors", label: `Approved Instructors (${profiles.length})` },
            { id: "courses", label: `Submitted Courses (${courses.length})` },
            { id: "audit", label: `Backend Audit Logs (${auditLogs.length})` },
          ] as Array<{ id: ActiveTab; label: string }>
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
              activeTab === tab.id
                ? "bg-[#6D28D9] text-white"
                : "bg-white text-[#475569] hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Applications Tab */}
      {activeTab === "applications" && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search applicants..."
                className="bg-white pl-9"
              />
            </div>
            <div className="flex flex-wrap gap-1.5">
              {["all", "pending", "approved", "rejected"].map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium capitalize ${
                    statusFilter === st
                      ? "border-[#6D28D9] bg-[#6D28D9] text-white"
                      : "border-[#E2E8F0] bg-white text-[#475569]"
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          </div>

          {filteredApplications.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-[#64748B]">
                No instructor applications match this filter.
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-3">
              {filteredApplications.map((app) => (
                <Card key={app.id}>
                  <CardContent className="space-y-3 p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-[#171717]">
                            {app.full_name}
                          </h3>
                          <Badge
                            variant={
                              app.status === "approved"
                                ? "success"
                                : app.status === "rejected"
                                  ? "destructive"
                                  : "warning"
                            }
                            className="capitalize"
                          >
                            {app.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-[#64748B]">
                          {app.email} · Expertise: <strong>{app.area_of_expertise}</strong>
                        </p>
                        <p className="text-xs text-[#475569]">{app.biography}</p>
                        {app.rejection_reason && (
                          <p className="text-xs text-red-600">
                            Rejection reason: {app.rejection_reason}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setSelectedApplication(app)}
                        >
                          <Eye className="mr-1.5 h-3.5 w-3.5" />
                          Inspect
                        </Button>
                        {app.status === "pending" && (
                          <Button
                            type="button"
                            size="sm"
                            disabled={busyId === app.id}
                            onClick={() => handleApproveApp(app.id)}
                            className="bg-[#16A34A] text-white hover:bg-[#15803D]"
                          >
                            <CheckCircle2 className="mr-1.5 h-3.5 w-3.5" />
                            Approve
                          </Button>
                        )}
                      </div>
                    </div>

                    {app.status === "pending" && (
                      <div className="flex flex-col gap-2 border-t border-[#E2E8F0] pt-3 sm:flex-row">
                        <Input
                          value={rejectReasons[app.id] ?? ""}
                          onChange={(e) =>
                            setRejectReasons((prev) => ({
                              ...prev,
                              [app.id]: e.target.value,
                            }))
                          }
                          placeholder="Reason for rejection (required if rejecting)..."
                          className="flex-1"
                        />
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busyId === app.id}
                          onClick={() => handleRejectApp(app.id)}
                          className="border-red-200 text-red-700 hover:bg-red-50"
                        >
                          <XCircle className="mr-1.5 h-3.5 w-3.5" />
                          Reject
                        </Button>
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Approved Instructors Directory */}
      {activeTab === "instructors" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold text-[#171717]">
              Approved Instructor Accounts
            </CardTitle>
          </CardHeader>
          <CardContent>
            {profiles.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#64748B]">
                No approved instructor profiles yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {profiles.map((prof) => (
                  <div
                    key={prof.id}
                    className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-bold text-[#171717]">
                          {prof.full_name}
                        </p>
                        <Badge
                          variant={
                            prof.status === "active"
                              ? "success"
                              : prof.status === "suspended"
                                ? "warning"
                                : "destructive"
                          }
                          className="capitalize"
                        >
                          {prof.status}
                        </Badge>
                      </div>
                      <p className="text-xs text-[#64748B]">
                        {prof.email} · {prof.area_of_expertise}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {prof.status !== "active" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === prof.id}
                          onClick={() => handleProfileStatus(prof.id, "active")}
                        >
                          Reactivate
                        </Button>
                      )}
                      {prof.status !== "suspended" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === prof.id}
                          onClick={() =>
                            handleProfileStatus(prof.id, "suspended")
                          }
                          className="border-amber-200 text-amber-800 hover:bg-amber-50"
                        >
                          <ShieldAlert className="mr-1 h-3.5 w-3.5" />
                          Suspend
                        </Button>
                      )}
                      {prof.status !== "deactivated" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === prof.id}
                          onClick={() =>
                            handleProfileStatus(prof.id, "deactivated")
                          }
                          className="border-red-200 text-red-700 hover:bg-red-50"
                        >
                          <Ban className="mr-1 h-3.5 w-3.5" />
                          Deactivate
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Course Review Queue */}
      {activeTab === "courses" && (
        <div className="space-y-3">
          {courses.length === 0 ? (
            <Card>
              <CardContent className="p-8 text-center text-xs text-[#64748B]">
                No instructor-submitted courses in the review queue yet.
              </CardContent>
            </Card>
          ) : (
            courses.map((course) => (
              <Card key={course.id}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-[#171717]">
                          {course.title}
                        </h3>
                        <CourseStatusBadge status={course.status} />
                      </div>
                      <p className="text-xs text-[#64748B]">
                        Instructor: {course.instructor_name} ({course.instructor_email}) ·{" "}
                        {course.domain} / {course.category} · ${Number(course.price).toFixed(2)}
                      </p>
                      <p className="mt-1 text-xs text-[#475569]">{course.description}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1.5">
                      {course.status === "submitted" && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === course.id}
                          onClick={() => handleCourseReview(course.id, "start_review")}
                        >
                          Start Review
                        </Button>
                      )}
                      {(course.status === "submitted" ||
                        course.status === "under_review") && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          disabled={busyId === course.id}
                          onClick={() => handleCourseReview(course.id, "approve")}
                        >
                          Approve
                        </Button>
                      )}
                      {course.status !== "published" && (
                        <Button
                          type="button"
                          size="sm"
                          disabled={busyId === course.id}
                          onClick={() => handleCourseReview(course.id, "publish")}
                          className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                        >
                          <PlayCircle className="mr-1 h-3.5 w-3.5" />
                          Publish Live
                        </Button>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 border-t border-[#E2E8F0] pt-3 sm:flex-row">
                    <Input
                      value={courseNotes[course.id] ?? course.review_notes ?? ""}
                      onChange={(e) =>
                        setCourseNotes((prev) => ({
                          ...prev,
                          [course.id]: e.target.value,
                        }))
                      }
                      placeholder="Review feedback notes (required for rejection)..."
                      className="flex-1"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={busyId === course.id}
                      onClick={() => handleCourseReview(course.id, "reject")}
                      className="border-red-200 text-red-700 hover:bg-red-50"
                    >
                      Reject Course
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))
          )}
        </div>
      )}

      {/* Backend Audit Logs Tab */}
      {activeTab === "audit" && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base font-bold text-[#171717]">
              Platform Governance & Portal Audit Trail
            </CardTitle>
          </CardHeader>
          <CardContent>
            {auditLogs.length === 0 ? (
              <p className="py-6 text-center text-xs text-[#64748B]">
                No audit events logged yet.
              </p>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="flex flex-col justify-between gap-2 py-2.5 text-xs sm:flex-row sm:items-center"
                  >
                    <div>
                      <p className="font-semibold text-[#171717]">{log.summary}</p>
                      <p className="text-[#64748B]">
                        Actor: {log.actor_email || "System"} · Action: {log.action}
                      </p>
                    </div>
                    <Badge variant="outline" className="w-fit capitalize">
                      {log.portal.replace("_", " ")}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Applicant Profile & Documents Modal */}
      {selectedApplication && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Instructor application inspection"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h2 className="text-base font-bold text-[#171717]">
                  {selectedApplication.full_name}
                </h2>
                <p className="text-xs text-[#64748B]">{selectedApplication.email}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close modal"
                onClick={() => setSelectedApplication(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <dl className="mt-4 space-y-3 text-xs">
              <div>
                <dt className="font-semibold text-[#64748B]">Area of Expertise</dt>
                <dd className="mt-0.5 text-[#171717]">
                  {selectedApplication.area_of_expertise}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#64748B]">Professional Experience</dt>
                <dd className="mt-0.5 text-[#171717]">
                  {selectedApplication.professional_experience}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#64748B]">Teaching Experience</dt>
                <dd className="mt-0.5 text-[#171717]">
                  {selectedApplication.teaching_experience}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-[#64748B]">Biography</dt>
                <dd className="mt-0.5 text-[#171717]">{selectedApplication.biography}</dd>
              </div>
              <div>
                <dt className="font-semibold text-[#64748B]">Portfolio / Documents</dt>
                <dd className="mt-1 space-y-1 text-[#171717]">
                  <p>Portfolio: {selectedApplication.portfolio_url || "Not provided"}</p>
                  <p className="flex items-center gap-1">
                    <FileText className="h-3.5 w-3.5 text-[#6D28D9]" />
                    Resume: {selectedApplication.resume_file_name || "Not attached"}
                  </p>
                  <p>Photo: {selectedApplication.profile_photo_name || "Not attached"}</p>
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}
