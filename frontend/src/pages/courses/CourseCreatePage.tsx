import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { CourseForm } from "@/components/courses/CourseForm";
import { buttonVariants } from "@/components/ui/button";
import { createCourse, type CourseMutationPayload } from "@/lib/courses-api";
import { cn } from "@/lib/utils";

export function CourseCreatePage() {
  const navigate = useNavigate();

  const handleCreate = async (payload: CourseMutationPayload) => {
    const created = await createCourse(payload);
    navigate(`/courses/${encodeURIComponent(created.id)}`, { replace: true });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-teal uppercase">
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
          <ArrowLeft className="text-teal" />
          <span>Back to Courses</span>
        </Link>
      </div>

      <CourseForm mode="create" cancelTo="/courses" onSubmit={handleCreate} />
    </div>
  );
}
