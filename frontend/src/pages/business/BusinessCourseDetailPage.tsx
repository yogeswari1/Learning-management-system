import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Clock,
  Loader2,
  Send,
  User,
  Users,
} from "lucide-react";
import { Link, useOutletContext, useParams } from "react-router-dom";

import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { PanelSkeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { getDemoBusinessCatalogCourses } from "@/data/businessPortalData";
import {
  createCourseAssignment,
  fetchBusinessCourseDetail,
  fetchCourseAssignments,
  fetchOrganizationMembers,
  fetchTeams,
  type BusinessCourseAssignmentRecord,
  type BusinessCourseSummary,
  type OrganizationMemberRecord,
  type TeamRecord,
  type WorkspaceContextResponse,
} from "@/lib/business-api";
import { cn } from "@/lib/utils";

export function BusinessCourseDetailPage() {
  const { courseId = "" } = useParams();
  const ctx = useOutletContext<WorkspaceContextResponse>();

  const [course, setCourse] = useState<BusinessCourseSummary | null>(null);
  const [assignments, setAssignments] = useState<BusinessCourseAssignmentRecord[]>([]);
  const [members, setMembers] = useState<OrganizationMemberRecord[]>([]);
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [targetType, setTargetType] = useState<"employee" | "team">("employee");
  const [assigneeUser, setAssigneeUser] = useState("");
  const [assigneeTeam, setAssigneeTeam] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [message, setMessage] = useState("");
  const [isMandatory, setIsMandatory] = useState(true);
  const [assigning, setAssigning] = useState(false);

  const loadDetail = useCallback(async () => {
    if (!courseId) return;
    setLoading(true);
    try {
      const detail = await fetchBusinessCourseDetail(courseId);
      setCourse(detail);
      if (ctx.can_manage) {
        const [aList, mList, tList] = await Promise.all([
          fetchCourseAssignments(),
          fetchOrganizationMembers(),
          fetchTeams(),
        ]);
        setAssignments(aList.filter((a) => a.course === detail.id));
        setMembers(mList);
        setTeams(tList);
      }
      setError(null);
    } catch (err) {
      const demoFallback = getDemoBusinessCatalogCourses().find(
        (d) => d.id === courseId
      );
      if (demoFallback) {
        setCourse({
          id: demoFallback.id,
          title: demoFallback.title,
          description: demoFallback.description,
          category_name: demoFallback.category,
          instructor_name: demoFallback.instructorName,
          thumbnail_url: demoFallback.thumbnailUrl,
          duration_minutes: demoFallback.durationMinutes,
          status: "published",
          enrollment_count: 0,
          org_assignment_count: 0,
          created_at: "",
        });
        setError(null);
      } else {
        setError(
          err instanceof Error ? err.message : "Failed to load course details."
        );
      }
    } finally {
      setLoading(false);
    }
  }, [courseId, ctx.can_manage]);

  useEffect(() => {
    void loadDetail();
  }, [loadDetail]);

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!course) return;
    setAssigning(true);
    setError(null);
    setFeedback(null);
    try {
      await createCourseAssignment({
        course: course.id,
        assignee_user: targetType === "employee" ? assigneeUser || null : null,
        assignee_team: targetType === "team" ? assigneeTeam || null : null,
        due_date: dueDate || null,
        message: message.trim(),
        is_mandatory: isMandatory,
      });
      setFeedback(`Assigned "${course.title}" successfully.`);
      setMessage("");
      setDueDate("");
      await loadDetail();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to assign course.");
    } finally {
      setAssigning(false);
    }
  };

  if (loading) {
    return <PanelSkeleton cards={2} label="Loading course details..." />;
  }

  if (error && !course) {
    return (
      <Card className="border-red-200 bg-red-50 p-6 text-sm text-red-700">
        {error}
      </Card>
    );
  }

  if (!course) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`HRX Business · ${course.category_name || "Course Detail"}`}
        title={course.title}
        description="Review course details, instructor information, and assign this course to employees or teams."
        actions={
          <Link
            to="/business/dashboard/courses"
            className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
          >
            <ArrowLeft className="size-3.5" />
            <span>Back to Courses</span>
          </Link>
        }
      />

      {feedback && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-[#16A34A]">
          {feedback}
        </div>
      )}
      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="overflow-hidden border-[#E2E8F0] bg-white lg:col-span-2">
          <div className="aspect-video w-full overflow-hidden bg-slate-900">
            <CourseThumbnail
              src={course.thumbnail_url ?? undefined}
              alt={course.title}
              className="h-full w-full object-cover"
            />
          </div>
          <CardHeader>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">{course.category_name || "General"}</Badge>
              <Badge variant="outline">Published</Badge>
              {(course.org_assignment_count ?? 0) > 0 && (
                <Badge variant="success">
                  {course.org_assignment_count} Org Assignment
                  {course.org_assignment_count === 1 ? "" : "s"}
                </Badge>
              )}
            </div>
            <CardTitle className="mt-2 text-xl">{course.title}</CardTitle>
            <CardDescription className="flex flex-wrap items-center gap-4 text-xs">
              <span className="inline-flex items-center gap-1">
                <User className="size-3.5" />
                {course.instructor_name || "HRX Faculty"}
              </span>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-3.5" />
                {Math.max(1, Math.round((course.duration_minutes || 60) / 60))}h (
                {course.duration_minutes} mins)
              </span>
              <span className="inline-flex items-center gap-1">
                <Users className="size-3.5" />
                {course.enrollment_count} platform enrollments
              </span>
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <h3 className="text-sm font-bold text-[#171717]">Course Overview</h3>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-relaxed text-[#475569]">
                {course.description || "Enterprise training curriculum."}
              </p>
            </div>

            {ctx.can_manage && (
              <div className="border-t border-[#E2E8F0] pt-4">
                <h3 className="text-sm font-bold text-[#171717]">
                  Organization Assignments ({assignments.length})
                </h3>
                {assignments.length === 0 ? (
                  <p className="mt-1 text-xs text-[#64748B]">
                    Not yet assigned to any employee or team in your organization.
                  </p>
                ) : (
                  <div className="mt-2 space-y-2">
                    {assignments.map((a) => (
                      <div
                        key={a.id}
                        className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                      >
                        <div>
                          <span className="font-semibold text-[#171717]">
                            {a.assignee_email
                              ? a.assignee_name || a.assignee_email
                              : `Team: ${a.team_name}`}
                          </span>
                          {a.due_date && (
                            <span className="ml-2 text-[#64748B]">Due: {a.due_date}</span>
                          )}
                        </div>
                        <Badge
                          variant={
                            a.completion_status === "completed"
                              ? "success"
                              : a.completion_status === "in_progress"
                                ? "brand"
                                : "warning"
                          }
                        >
                          {a.progress_percent}% · {a.completion_status.replace("_", " ")}
                        </Badge>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {ctx.can_manage && (
          <Card className="h-fit border-[#E2E8F0] bg-white">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BookOpen className="size-4 text-[#6D28D9]" />
                <span>Assign to Organization</span>
              </CardTitle>
              <CardDescription>
                Enroll an employee or team and optionally set a learning deadline.
              </CardDescription>
            </CardHeader>
            <form onSubmit={(e) => void handleAssignSubmit(e)}>
              <CardContent className="space-y-4">
                <div className="space-y-1">
                  <Label htmlFor="detail-target-type">Assign To</Label>
                  <Select
                    id="detail-target-type"
                    value={targetType}
                    onChange={(e) =>
                      setTargetType(e.target.value as "employee" | "team")
                    }
                  >
                    <option value="employee">Individual Employee</option>
                    <option value="team">Entire Team</option>
                  </Select>
                </div>

                <div className="space-y-1">
                  <Label htmlFor="detail-target">
                    {targetType === "employee" ? "Employee" : "Team"}
                  </Label>
                  {targetType === "employee" ? (
                    <Select
                      id="detail-target"
                      value={assigneeUser}
                      onChange={(e) => setAssigneeUser(e.target.value)}
                      required
                    >
                      <option value="">Select employee...</option>
                      {members.map((m) => (
                        <option key={m.user} value={m.user}>
                          {m.full_name || m.email} ({m.email})
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Select
                      id="detail-target"
                      value={assigneeTeam}
                      onChange={(e) => setAssigneeTeam(e.target.value)}
                      required
                    >
                      <option value="">Select team...</option>
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.member_count} members)
                        </option>
                      ))}
                    </Select>
                  )}
                </div>

                <div className="space-y-1">
                  <Label htmlFor="detail-due-date">Due Date (Optional)</Label>
                  <Input
                    id="detail-due-date"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>

                <div className="space-y-1">
                  <Label htmlFor="detail-message">Message (Optional)</Label>
                  <Textarea
                    id="detail-message"
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Add context or expectations..."
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-[#171717]">
                  <input
                    type="checkbox"
                    checked={isMandatory}
                    onChange={(e) => setIsMandatory(e.target.checked)}
                  />
                  <span>Mandatory training</span>
                </label>

                <Button type="submit" className="w-full" disabled={assigning}>
                  {assigning ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Send className="size-4" />
                  )}
                  <span>Confirm Assignment</span>
                </Button>

                <div className="flex items-center gap-2 rounded-lg bg-[#F5F3FF] px-3 py-2 text-[11px] text-[#5B21B6]">
                  <CheckCircle2 className="size-3.5 shrink-0" />
                  <span>Assigning automatically provisions course access.</span>
                </div>
              </CardContent>
            </form>
          </Card>
        )}
      </div>
    </div>
  );
}
