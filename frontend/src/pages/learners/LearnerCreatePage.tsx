import { ArrowLeft } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { LearnerCreateForm } from "@/components/learners/LearnerCreateForm";
import { buttonVariants } from "@/components/ui/button";
import {
  createLearner,
  type CreateLearnerPayload,
} from "@/lib/learners-api";
import { cn } from "@/lib/utils";

export function LearnerCreatePage() {
  const navigate = useNavigate();

  const handleCreate = async (payload: CreateLearnerPayload) => {
    const created = await createLearner(payload);
    navigate(`/learners/${encodeURIComponent(created.id)}`, {
      replace: true,
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-teal uppercase">
            HRX LMS · Learner Directory
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            Add Learner
          </h1>
          <p className="text-sm text-muted-foreground">
            Manually provision a learner profile through the Super Admin API.
          </p>
        </div>

        <Link
          to="/learners"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "w-fit"
          )}
        >
          <ArrowLeft className="text-teal" />
          <span>Back to Learners</span>
        </Link>
      </div>

      <LearnerCreateForm cancelTo="/learners" onSubmit={handleCreate} />
    </div>
  );
}
