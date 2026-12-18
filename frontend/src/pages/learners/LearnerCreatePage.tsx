import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { LearnerCreateForm } from "@/components/learners/LearnerCreateForm";
import { buttonVariants } from "@/components/ui/button";
import { useAuth } from "@/context/useAuth";
import {
  createDemoLearner,
  isResourceDemoMode,
  markResourceBackendMode,
} from "@/data/demoPlatformStore";
import { ApiError } from "@/lib/api";
import {
  createLearner,
  type CreateLearnerPayload,
} from "@/lib/learners-api";
import { cn } from "@/lib/utils";

export function LearnerCreatePage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const handleCreate = async (payload: CreateLearnerPayload) => {
    if (isResourceDemoMode("learners")) {
      const created = createDemoLearner(payload, user?.email);
      navigate(`/learners/${encodeURIComponent(created.id)}`, {
        replace: true,
        state: {
          demoNotice: `Created learner "${created.full_name}" in Demo Mode.`,
        },
      });
      return;
    }

    try {
      const created = await createLearner(payload);
      markResourceBackendMode("learners", "live");
      navigate(`/learners/${encodeURIComponent(created.id)}`, {
        replace: true,
      });
    } catch (err) {
      if (err instanceof ApiError && err.status === 404) {
        markResourceBackendMode("learners", "demo");
        const created = createDemoLearner(payload, user?.email);
        navigate(`/learners/${encodeURIComponent(created.id)}`, {
          replace: true,
          state: {
            demoNotice: `Created learner "${created.full_name}" in Demo Mode.`,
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
            HRX LMS · Learner Directory
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            Add Learner
          </h1>
          <p className="text-sm text-muted-foreground">
            Manually provision a learner profile via the Super Admin workflow.
          </p>
        </div>

        <Link
          to="/learners"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "w-fit"
          )}
        >
          <ArrowLeft className="text-[#6D28D9]" />
          <span>Back to Learners</span>
        </Link>
      </div>

      <LearnerCreateForm cancelTo="/learners" onSubmit={handleCreate} />
    </div>
  );
}
