import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { CourseForm } from "@/components/courses/CourseForm";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/context/useAuth";
import {
  createDemoCourse,
  isResourceDemoMode,
  markResourceBackendMode,
} from "@/data/demoPlatformStore";
import { ApiError } from "@/lib/api";
import { createCourse, type CourseMutationPayload } from "@/lib/courses-api";
import { cn } from "@/lib/utils";

export function CourseCreatePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleCreate = async (payload: CourseMutationPayload) => {
    if (isResourceDemoMode("courses")) {
      const created = createDemoCourse(payload, user?.email);
      navigate(`/courses/${encodeURIComponent(created.id)}`, {
        replace: true,
        state: { demoNotice: `Created "${created.title}" in Demo Mode.` },
      });
      return;
    }

    try {
      const created = await createCourse(payload);
      markResourceBackendMode("courses", "live");
      navigate(`/courses/${encodeURIComponent(created.id)}`, { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        markResourceBackendMode("courses", "demo");
        const created = createDemoCourse(payload, user?.email);
        navigate(`/courses/${encodeURIComponent(created.id)}`, {
          replace: true,
          state: { demoNotice: `Created "${created.title}" in Demo Mode.` },
        });
        return;
      }
      throw err;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-[#6D28D9] uppercase">
            HRX LMS · Course Management
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            Add New Course
          </h1>
          <p className="text-sm text-muted-foreground">
            Define course metadata, category, pricing, thumbnail, and lifecycle
            status.
          </p>
        </div>

        <Link
          to="/courses"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "w-fit"
          )}
        >
          <ArrowLeft className="text-[#6D28D9]" />
          <span>Back to Courses</span>
        </Link>
      </div>

      <CourseForm mode="create" cancelTo="/courses" onSubmit={handleCreate} />
    </div>
  );
}
