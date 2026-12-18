import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { ManualEnrollmentForm } from "@/components/enrollments/ManualEnrollmentForm";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ENROLLMENTS_ENDPOINT, type EnrollmentRecord } from "@/lib/enrollments-api";
import { cn } from "@/lib/utils";

export function EnrollmentCreatePage() {
  const navigate = useNavigate();

  const handleSuccess = (created: EnrollmentRecord, isDemo = false) => {
    const state = isDemo
      ? {
          demoNotice: `Enrolled ${created.learner_name} in "${created.course_title}" in Demo Mode.`,
        }
      : undefined;
    if (created.id) {
      navigate(`/enrollments/${encodeURIComponent(created.id)}`, {
        replace: true,
        state,
      });
      return;
    }
    navigate("/enrollments", { replace: true, state });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-[#6D28D9] uppercase">
            HRX LMS · Manual Enrollment
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            Enroll Learner in Course
          </h1>
          <p className="text-sm text-muted-foreground">
            Manually assign an existing learner to an active course via{" "}
            <code className="rounded bg-secondary px-1.5 py-0.5 font-mono text-xs text-foreground">
              POST {ENROLLMENTS_ENDPOINT}
            </code>
            .
          </p>
        </div>

        <Link
          to="/enrollments"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          <ArrowLeft className="text-[#6D28D9]" />
          <span>Back to Enrollments</span>
        </Link>
      </div>

      <Card>
        <CardHeader className="border-b border-border/80">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="text-base">Enrollment Assignment</CardTitle>
              <CardDescription>
                Select an existing learner and course, or provide valid IDs if directory
                endpoints are not yet deployed.
              </CardDescription>
            </div>
            <Badge variant="outline" className="font-mono text-[11px]">
              POST {ENROLLMENTS_ENDPOINT}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="pt-6">
          <ManualEnrollmentForm onSuccess={handleSuccess} />
        </CardContent>
      </Card>
    </div>
  );
}
