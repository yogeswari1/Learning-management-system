import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Loader2,
  Plus,
  Users,
  XCircle,
} from "lucide-react";

import {
  assignTeamCourse,
  fetchEligibleTeamCourses,
  fetchSeatSummary,
  fetchTeamCourseAssignments,
  fetchTeamMembers,
  revokeTeamCourse,
  type EligibleTeamCourse,
  type TeamCourseAssignment,
  type TeamMember,
  type TeamSeatSummary,
} from "@/lib/team-plan-api";

function formatDate(value: string | null) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function LearnerTeamCoursesPage() {
  const [summary, setSummary] = useState<TeamSeatSummary | null>(null);
  const [courses, setCourses] = useState<EligibleTeamCourse[]>([]);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [assignments, setAssignments] = useState<TeamCourseAssignment[]>([]);

  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [selectedMemberId, setSelectedMemberId] = useState("");

  const [loading, setLoading] = useState(true);
  const [assigning, setAssigning] = useState(false);
  const [busyId, setBusyId] = useState("");
  const [confirmRevoke, setConfirmRevoke] = useState<TeamCourseAssignment | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadAll = useCallback(async () => {
    setError("");
    try {
      const [seatData, courseData, memberData, assignData] = await Promise.all([
        fetchSeatSummary(),
        fetchEligibleTeamCourses(),
        fetchTeamMembers({ status: "active" }),
        fetchTeamCourseAssignments(),
      ]);
      setSummary(seatData);
      setCourses(courseData);
      setMembers(memberData);
      setAssignments(assignData);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load team courses.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  async function handleAssign(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedCourseId || !selectedMemberId) return;

    setAssigning(true);
    setError("");
    setSuccess("");
    try {
      const res = await assignTeamCourse({
        course_id: selectedCourseId,
        membership_id: selectedMemberId,
      });
      setSuccess(res.detail);
      setSelectedCourseId("");
      setSelectedMemberId("");
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to assign course.");
    } finally {
      setAssigning(false);
    }
  }

  async function handleConfirmRevoke() {
    if (!confirmRevoke) return;
    setBusyId(confirmRevoke.id);
    setError("");
    setSuccess("");
    try {
      const res = await revokeTeamCourse(confirmRevoke.id);
      setSuccess(res.detail);
      setConfirmRevoke(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to revoke course assignment.");
    } finally {
      setBusyId("");
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
        <div className="h-32 animate-pulse rounded-3xl bg-slate-200" />
        <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  const canManage =
    summary?.my_role === "owner" || summary?.my_role === "admin";

  if (!summary || !canManage) {
    return (
      <div className="mx-auto max-w-4xl p-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <BookOpen className="mx-auto h-10 w-10 text-violet-700" />
          <h1 className="mt-4 text-xl font-bold text-slate-900">Team Course Access</h1>
          <p className="mt-2 text-sm text-slate-500">
            {error || "Only organization owners and admins can assign Team Plan courses."}
          </p>
          <Link
            to="/learn/team-plan"
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to My Team Plan
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
      <section className="rounded-3xl bg-gradient-to-br from-[#32105f] via-[#58209b] to-[#7c3aed] p-6 text-white shadow-lg md:p-8">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div>
            <Link
              to="/learn/team-plan"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-violet-200 hover:text-white"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to My Team Plan
            </Link>
            <h1 className="mt-2 text-2xl font-bold md:text-3xl">Team Courses</h1>
            <p className="mt-1 text-sm text-violet-100">
              Assign eligible published courses to active members of {summary.organization_name}.
            </p>
          </div>

          <Link
            to="/learn/team-members"
            className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-4 py-2.5 text-sm font-semibold text-white hover:bg-white/20"
          >
            <Users className="h-4 w-4" />
            Manage Members
          </Link>
        </div>
      </section>

      {!summary.is_subscription_active && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
          <span>
            Course assignment requires an active Team Plan subscription. Expired subscriptions automatically block Team Plan course access without removing individual purchases.
          </span>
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

      {/* Assignment Form */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Assign an eligible course</h2>
        <p className="mt-1 text-sm text-slate-500">
          Only published courses marked eligible for subscription/team plans appear below. Individually purchased enrollments are always preserved.
        </p>

        <form onSubmit={handleAssign} className="mt-5 grid gap-4 md:grid-cols-[1fr_1fr_auto] md:items-end">
          <div>
            <label className="text-sm font-semibold text-slate-700">Eligible course</label>
            <select
              required
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-600"
            >
              <option value="">Select a course...</option>
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title} ({course.category})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-sm font-semibold text-slate-700">Active member</label>
            <select
              required
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm outline-none focus:border-violet-600"
            >
              <option value="">Select a member...</option>
              {members.map((member) => (
                <option key={member.id} value={member.id}>
                  {member.full_name} ({member.email})
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={!summary.is_subscription_active || assigning || !selectedCourseId || !selectedMemberId}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {assigning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
            Assign course
          </button>
        </form>
      </section>

      {/* Assignments List */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-lg font-bold text-slate-900">Course assignments</h2>
        <div className="mt-5 overflow-x-auto">
          {assignments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 py-10 text-center">
              <BookOpen className="mx-auto h-10 w-10 text-slate-400" />
              <p className="mt-3 font-semibold text-slate-800">No courses assigned yet</p>
              <p className="mt-1 text-sm text-slate-500">
                Assign eligible courses to active members above.
              </p>
            </div>
          ) : (
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-3 pr-4">Course</th>
                  <th className="px-4 py-3">Member</th>
                  <th className="px-4 py-3">Access Source</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Assigned</th>
                  <th className="py-3 pl-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/60">
                    <td className="py-3.5 pr-4">
                      <p className="font-semibold text-slate-900">{item.course_title}</p>
                      <p className="text-xs text-slate-500">{item.course_category}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-medium text-slate-900">{item.member_name}</p>
                      <p className="text-xs text-slate-500">{item.member_email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                        item.enrollment_access_source === "team"
                          ? "bg-violet-50 text-violet-700"
                          : "bg-emerald-50 text-emerald-700"
                      }`}>
                        {item.enrollment_access_source === "team"
                          ? "Team Plan"
                          : "Individual (Protected)"}
                      </span>
                    </td>
                    <td className="px-4 py-3.5">
                      <span className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${
                        item.status === "active"
                          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                          : "border-slate-200 bg-slate-100 text-slate-600"
                      }`}>
                        {item.status}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{formatDate(item.created_at)}</td>
                    <td className="py-3.5 pl-4 text-right">
                      {item.status === "active" ? (
                        <button
                          type="button"
                          onClick={() => setConfirmRevoke(item)}
                          disabled={busyId === item.id}
                          className="inline-flex items-center gap-1 rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                          Revoke
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">Revoked</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>

      {confirmRevoke && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <h2 className="text-lg font-bold text-slate-900">Revoke course access?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Revoke <strong>{confirmRevoke.course_title}</strong> from{" "}
              <strong>{confirmRevoke.member_name}</strong>? If they purchased this course
              individually, their individual access will be preserved.
            </p>
            <div className="mt-5 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmRevoke(null)}
                className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Keep access
              </button>
              <button
                type="button"
                disabled={busyId === confirmRevoke.id}
                onClick={() => void handleConfirmRevoke()}
                className="inline-flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50"
              >
                {busyId === confirmRevoke.id && <Loader2 className="h-4 w-4 animate-spin" />}
                Revoke access
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
