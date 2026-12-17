import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { ModuleForm } from "@/components/modules/ModuleForm";
import { buttonVariants } from "@/components/ui/button";
import { createModule, type ModuleMutationPayload } from "@/lib/modules-api";
import { cn } from "@/lib/utils";

export function ModuleCreatePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const defaultCourseId = searchParams.get("courseId") ?? "";

  const handleCreate = async (payload: ModuleMutationPayload) => {
    const created = await createModule(payload);
    navigate(`/modules-media/${encodeURIComponent(created.id)}`, {
      replace: true,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-teal uppercase">
            HRX LMS · Modules &amp; Media
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            Add Module
          </h1>
          <p className="text-sm text-muted-foreground">
            Create a curriculum module under a course with ordered media assets.
          </p>
        </div>

        <Link
          to="/modules-media"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "w-fit"
          )}
        >
          <ArrowLeft className="text-teal" />
          <span>Back to Modules &amp; Media</span>
        </Link>
      </div>

      <ModuleForm
        mode="create"
        defaultCourseId={defaultCourseId}
        cancelTo="/modules-media"
        onSubmit={handleCreate}
      />
    </div>
  );
}
