import { ArrowLeft } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

import { ModuleForm } from "@/components/modules/ModuleForm";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/context/useAuth";
import {
  createDemoModule,
  isResourceDemoMode,
  markResourceBackendMode,
} from "@/data/demoPlatformStore";
import { ApiError } from "@/lib/api";
import { createModule, type ModuleMutationPayload } from "@/lib/modules-api";
import { cn } from "@/lib/utils";

export function ModuleCreatePage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const defaultCourseId = searchParams.get("courseId") ?? "";

  const handleCreate = async (payload: ModuleMutationPayload) => {
    if (isResourceDemoMode("modules")) {
      const created = createDemoModule(payload, user?.email);
      navigate(`/modules-media/${encodeURIComponent(created.id)}`, {
        replace: true,
        state: { demoNotice: `Created module "${created.title}" in Demo Mode.` },
      });
      return;
    }

    try {
      const created = await createModule(payload);
      markResourceBackendMode("modules", "live");
      navigate(`/modules-media/${encodeURIComponent(created.id)}`, {
        replace: true,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        markResourceBackendMode("modules", "demo");
        const created = createDemoModule(payload, user?.email);
        navigate(`/modules-media/${encodeURIComponent(created.id)}`, {
          replace: true,
          state: {
            demoNotice: `Created module "${created.title}" in Demo Mode.`,
          },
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
          <ArrowLeft className="text-[#6D28D9]" />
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
