import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { CategoryForm } from "@/components/categories/CategoryForm";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/context/useAuth";
import {
  createDemoCategory,
  isResourceDemoMode,
  markResourceBackendMode,
} from "@/data/demoPlatformStore";
import { ApiError } from "@/lib/api";
import {
  createCategory,
  type CategoryMutationPayload,
} from "@/lib/categories-api";
import { cn } from "@/lib/utils";

export function CategoryCreatePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleCreate = async (payload: CategoryMutationPayload) => {
    if (isResourceDemoMode("categories")) {
      const created = createDemoCategory(payload, user?.email);
      navigate("/categories", {
        replace: true,
        state: { demoNotice: `Created category "${created.name}" in Demo Mode.` },
      });
      return;
    }

    try {
      await createCategory(payload);
      markResourceBackendMode("categories", "live");
      navigate("/categories", { replace: true });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        markResourceBackendMode("categories", "demo");
        const created = createDemoCategory(payload, user?.email);
        navigate("/categories", {
          replace: true,
          state: { demoNotice: `Created category "${created.name}" in Demo Mode.` },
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
            HRX LMS · Categories
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            Add New Category
          </h1>
          <p className="text-sm text-muted-foreground">
            Create a taxonomy category for organizing enterprise courses.
          </p>
        </div>

        <Link
          to="/categories"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "w-fit"
          )}
        >
          <ArrowLeft className="text-[#6D28D9]" />
          <span>Back to Categories</span>
        </Link>
      </div>

      <CategoryForm
        mode="create"
        cancelTo="/categories"
        onSubmit={handleCreate}
      />
    </div>
  );
}
