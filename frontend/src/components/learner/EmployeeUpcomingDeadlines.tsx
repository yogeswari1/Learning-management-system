import { AlertTriangle, Calendar, CheckCircle2, Clock, PlayCircle } from "lucide-react";
import { Link } from "react-router-dom";

import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

export interface DeadlineCourseInput {
  id: string;
  course_id?: string;
  title: string;
  progress_pct: number;
  status: string;
  is_mandatory?: boolean;
  mandatory?: boolean;
  due_date: string | null;
}

export interface DeadlineAssignmentInput {
  id: string;
  title: string;
  courseTitle?: string;
  dueDateLabel?: string;
  due_date?: string | null;
  status: string;
}

export interface DeadlineAssessmentInput {
  id: string;
  title: string;
  courseTitle?: string;
  dueDateLabel?: string;
  due_date?: string | null;
  status: string;
}

interface EmployeeUpcomingDeadlinesProps {
  assignedCourses: DeadlineCourseInput[];
  assignments?: DeadlineAssignmentInput[];
  assessments?: DeadlineAssessmentInput[];
}

function getDaysRemaining(dueDate: string | null | undefined): number | null {
  if (!dueDate) return null;
  const due = new Date(`${dueDate}T00:00:00`);
  if (Number.isNaN(due.getTime())) return null;
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

export function EmployeeUpcomingDeadlines({
  assignedCourses,
  assignments = [],
  assessments = [],
}: EmployeeUpcomingDeadlinesProps) {
  // Deduplicate courses by courseId
  const seenCourseIds = new Set<string>();
  const unifiedItems: Array<{
    key: string;
    title: string;
    subtitle?: string;
    typeLabel: string;
    isMandatory: boolean;
    dueDate: string | null;
    daysLeft: number | null;
    isCompleted: boolean;
    isOverdue: boolean;
    isDueSoon: boolean;
    progressPct: number | null;
    computedStatus: "Completed" | "Overdue" | "In Progress" | "Pending";
    to: string;
    ctaLabel: string;
  }> = [];

  for (const c of assignedCourses) {
    const courseId = c.course_id || c.id;
    if (seenCourseIds.has(courseId)) continue;
    seenCourseIds.add(courseId);

    const isCompleted = c.status === "Completed" || (c.progress_pct ?? 0) >= 100;
    const daysLeft = getDaysRemaining(c.due_date);
    const isOverdue = !isCompleted && daysLeft !== null && daysLeft < 0;
    const isDueSoon = !isCompleted && daysLeft !== null && daysLeft >= 0 && daysLeft <= 3;
    const isMandatory = Boolean(c.is_mandatory ?? c.mandatory);

    unifiedItems.push({
      key: `course-${courseId}`,
      title: c.title,
      typeLabel: isMandatory ? "Mandatory Training" : "Assigned Course",
      isMandatory,
      dueDate: c.due_date,
      daysLeft,
      isCompleted,
      isOverdue,
      isDueSoon,
      progressPct: c.progress_pct ?? 0,
      computedStatus: isCompleted
        ? "Completed"
        : isOverdue
          ? "Overdue"
          : (c.progress_pct ?? 0) > 0
            ? "In Progress"
            : "Pending",
      to: `/learn/courses/${encodeURIComponent(courseId)}/play`,
      ctaLabel: (c.progress_pct ?? 0) > 0 ? "Continue Learning" : "Start Learning",
    });
  }

  for (const a of assignments) {
    const isCompleted = a.status === "graded" || a.status === "submitted";
    const dueStr = a.due_date ?? null;
    const daysLeft = getDaysRemaining(dueStr);
    const isOverdue = !isCompleted && (a.status === "overdue" || (daysLeft !== null && daysLeft < 0));
    const isDueSoon = !isCompleted && daysLeft !== null && daysLeft >= 0 && daysLeft <= 3;

    unifiedItems.push({
      key: `assignment-${a.id}`,
      title: a.title,
      subtitle: a.courseTitle,
      typeLabel: "Assignment",
      isMandatory: false,
      dueDate: dueStr ?? a.dueDateLabel ?? null,
      daysLeft,
      isCompleted,
      isOverdue,
      isDueSoon,
      progressPct: null,
      computedStatus: isCompleted ? "Completed" : isOverdue ? "Overdue" : "Pending",
      to: "/learn/assignments",
      ctaLabel: "View Assignment",
    });
  }

  for (const asmt of assessments) {
    const isCompleted = asmt.status === "passed";
    const dueStr = asmt.due_date ?? null;
    const daysLeft = getDaysRemaining(dueStr);
    const isOverdue = !isCompleted && daysLeft !== null && daysLeft < 0;
    const isDueSoon = !isCompleted && daysLeft !== null && daysLeft >= 0 && daysLeft <= 3;

    unifiedItems.push({
      key: `assessment-${asmt.id}`,
      title: asmt.title,
      subtitle: asmt.courseTitle,
      typeLabel: "Assessment",
      isMandatory: false,
      dueDate: dueStr ?? asmt.dueDateLabel ?? null,
      daysLeft,
      isCompleted,
      isOverdue,
      isDueSoon,
      progressPct: null,
      computedStatus: isCompleted ? "Completed" : isOverdue ? "Overdue" : "Pending",
      to: "/learn/assessments",
      ctaLabel: "Start Assessment",
    });
  }

  const completedCount = unifiedItems.filter((i) => i.isCompleted).length;
  const overdueCount = unifiedItems.filter((i) => i.isOverdue).length;
  const dueSoonCount = unifiedItems.filter((i) => i.isDueSoon).length;
  const pendingItems = unifiedItems
    .filter((i) => !i.isCompleted)
    .sort((a, b) => {
      if (a.daysLeft === null && b.daysLeft === null) return 0;
      if (a.daysLeft === null) return 1;
      if (b.daysLeft === null) return -1;
      return a.daysLeft - b.daysLeft;
    });

  return (
    <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717] dark:text-white">
            <Clock className="size-4 text-[#6D28D9]" />
            <span>Upcoming Deadlines</span>
          </CardTitle>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Unified pending courses, mandatory training, assessments, and assignments sorted by due date.
          </p>
        </div>
        <Link
          to="/learn/learning-calendar"
          className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
        >
          View All
        </Link>
      </CardHeader>

      <CardContent className="space-y-4">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-slate-800 dark:bg-slate-800/50">
            <p className="text-[11px] font-medium text-[#64748B]">Total Upcoming</p>
            <p className="mt-0.5 text-lg font-bold text-[#171717] dark:text-white">
              {pendingItems.length}
            </p>
          </div>
          <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 dark:border-amber-900/50 dark:bg-amber-950/30">
            <p className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
              Due Soon (≤3d)
            </p>
            <p className="mt-0.5 text-lg font-bold text-amber-900 dark:text-amber-200">
              {dueSoonCount}
            </p>
          </div>
          <div className="rounded-xl border border-red-200 bg-red-50/70 p-3 dark:border-red-900/50 dark:bg-red-950/30">
            <p className="text-[11px] font-medium text-red-700 dark:text-red-300">
              Overdue
            </p>
            <p className="mt-0.5 text-lg font-bold text-red-800 dark:text-red-200">
              {overdueCount}
            </p>
          </div>
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
            <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
              Completed
            </p>
            <p className="mt-0.5 text-lg font-bold text-emerald-800 dark:text-emerald-200">
              {completedCount}
            </p>
          </div>
        </div>

        {pendingItems.length === 0 ? (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
            <span>You have no pending deadlines. All assigned training is complete!</span>
          </div>
        ) : (
          <div className="space-y-2.5">
            {pendingItems.slice(0, 8).map((item) => (
              <div
                key={item.key}
                className={cn(
                  "flex flex-col justify-between gap-3 rounded-xl border p-3.5 sm:flex-row sm:items-center",
                  item.isOverdue
                    ? "border-red-300 bg-red-50/40 dark:border-red-900/60 dark:bg-red-950/20"
                    : item.isDueSoon
                      ? "border-amber-300 bg-amber-50/40 dark:border-amber-900/60 dark:bg-amber-950/20"
                      : "border-[#E2E8F0] bg-[#F8FAFC]/60 dark:border-slate-800 dark:bg-slate-800/30"
                )}
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={item.isMandatory ? "destructive" : "outline"}>
                      {item.typeLabel}
                    </Badge>
                    <Badge
                      variant={
                        item.computedStatus === "Overdue"
                          ? "destructive"
                          : item.computedStatus === "In Progress"
                            ? "brand"
                            : "outline"
                      }
                    >
                      {item.computedStatus}
                    </Badge>
                    <span className="flex items-center gap-1 text-[11px] font-medium text-[#64748B]">
                      <Calendar className="size-3" />
                      {item.dueDate ? item.dueDate : "No due date"}
                      {item.daysLeft !== null && (
                        <span
                          className={cn(
                            "ml-1 font-semibold",
                            item.isOverdue
                              ? "text-red-600"
                              : item.isDueSoon
                                ? "text-amber-600"
                                : "text-[#64748B]"
                          )}
                        >
                          (
                          {item.isOverdue
                            ? `${Math.abs(item.daysLeft)}d overdue`
                            : item.daysLeft === 0
                              ? "Due today"
                              : `${item.daysLeft}d left`}
                          )
                        </span>
                      )}
                    </span>
                  </div>

                  <p className="truncate text-sm font-bold text-[#171717] dark:text-white">
                    {item.title}
                  </p>
                  {item.subtitle && (
                    <p className="truncate text-[11px] text-[#64748B]">{item.subtitle}</p>
                  )}

                  {item.progressPct !== null && (
                    <div className="flex max-w-xs items-center gap-2">
                      <ProgressBar value={item.progressPct} />
                      <span className="shrink-0 text-[11px] font-bold text-[#171717] dark:text-white">
                        {item.progressPct}%
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {(item.isOverdue || item.isDueSoon) && (
                    <AlertTriangle
                      className={cn(
                        "hidden size-4 sm:block",
                        item.isOverdue ? "text-red-500" : "text-amber-500"
                      )}
                    />
                  )}
                  <Link
                    to={item.to}
                    className={cn(
                      buttonVariants({ variant: "default", size: "xs" }),
                      "gap-1.5"
                    )}
                  >
                    <PlayCircle className="size-3.5" />
                    {item.ctaLabel}
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
