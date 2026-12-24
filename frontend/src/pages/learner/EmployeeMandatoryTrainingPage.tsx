import { AlertTriangle, Bell, Calendar, CheckCircle2, PlayCircle, ShieldAlert } from "lucide-react";
import { Link } from "react-router-dom";

import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { useEmployeeDashboard } from "@/hooks/useEmployeeDashboard";
import { cn } from "@/lib/utils";

export function EmployeeMandatoryTrainingPage() {
  const { organization, mandatoryTraining, loading } = useEmployeeDashboard();

  const pendingCount = mandatoryTraining.filter((m) => m.status !== "Completed").length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Mandatory Training"
        description={
          organization
            ? `Compulsory compliance and role-required training for ${organization.name}.`
            : "Compulsory company training assignments."
        }
        badge="Required"
      />

      {pendingCount > 0 && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-amber-900">
          <Bell className="mt-0.5 size-5 shrink-0 text-amber-600" />
          <div className="text-xs sm:text-sm">
            <p className="font-bold">
              Reminder: You have {pendingCount} pending mandatory training{" "}
              {pendingCount === 1 ? "course" : "courses"}.
            </p>
            <p className="mt-0.5 text-amber-800">
              Complete all mandatory courses before their due dates to remain compliant.
            </p>
          </div>
        </div>
      )}

      {loading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white"
            />
          ))}
        </div>
      ) : mandatoryTraining.length === 0 ? (
        <EmptyState
          icon={ShieldAlert}
          title="No mandatory training assigned"
          description="You currently have no compulsory training modules assigned."
        />
      ) : (
        <div className="space-y-4">
          {mandatoryTraining.map((item) => (
            <div
              key={item.assignment_id || item.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs sm:flex-row sm:items-center"
            >
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="destructive">Mandatory</Badge>
                  <Badge
                    variant={
                      item.status === "Completed"
                        ? "success"
                        : item.status === "In Progress"
                          ? "brand"
                          : "outline"
                    }
                  >
                    {item.status === "Completed" ? (
                      <span className="flex items-center gap-1">
                        <CheckCircle2 className="size-3" />
                        Completed
                      </span>
                    ) : (
                      item.status
                    )}
                  </Badge>
                  {item.due_date && (
                    <span className="flex items-center gap-1 text-xs font-semibold text-[#B45309]">
                      <Calendar className="size-3.5" />
                      Due {item.due_date}
                    </span>
                  )}
                </div>

                <h3 className="text-base font-bold text-[#171717]">
                  {item.title}
                </h3>

                <div className="max-w-md space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[#64748B]">Completion</span>
                    <span className="font-bold text-[#171717]">
                      {item.progress_pct}%
                    </span>
                  </div>
                  <ProgressBar value={item.progress_pct} />
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {item.status !== "Completed" && (
                  <AlertTriangle className="hidden size-4 text-amber-500 sm:block" />
                )}
                <Link
                  to={`/learn/courses/${encodeURIComponent(item.course_id || item.id)}/play`}
                  className={cn(
                    buttonVariants({
                      variant: item.status === "Completed" ? "outline" : "default",
                      size: "sm",
                    }),
                    "gap-1.5"
                  )}
                >
                  <PlayCircle className="size-4" />
                  {item.status === "Completed"
                    ? "Review"
                    : item.progress_pct > 0
                      ? "Continue Training"
                      : "Start Training"}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
