import { useEffect, useState } from "react";
import { AlertCircle, Loader2, ShieldAlert, UserCheck, UserX, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useAuth } from "@/context/useAuth";
import {
  isResourceDemoMode,
  updateDemoLearnerStatus,
} from "@/data/demoPlatformStore";
import { ApiError } from "@/lib/api";
import {
  LEARNERS_ENDPOINT,
  updateLearnerStatus,
  type LearnerRecord,
  type LearnerStatus,
} from "@/lib/learners-api";

export interface LearnerStatusActionTarget {
  learner: LearnerRecord;
  nextStatus: LearnerStatus;
}

interface LearnerStatusConfirmDialogProps {
  target: LearnerStatusActionTarget | null;
  isDemoMode?: boolean;
  onClose: () => void;
  onUpdated: (updated: LearnerRecord) => void;
}

const ACTION_CONFIG: Record<
  LearnerStatus,
  {
    title: string;
    confirmLabel: string;
    description: string;
    barClass: string;
    buttonVariant: "default" | "outline" | "destructive";
  }
> = {
  active: {
    title: "Activate Learner Account",
    confirmLabel: "Confirm Activate",
    description:
      "This restores portal access so the learner can sign in and resume assigned courses.",
    barClass: "bg-success",
    buttonVariant: "default",
  },
  inactive: {
    title: "Deactivate Learner Account",
    confirmLabel: "Confirm Deactivate",
    description:
      "This marks the learner account inactive and prevents new sign-ins until reactivated.",
    barClass: "bg-warning",
    buttonVariant: "outline",
  },
  suspended: {
    title: "Suspend Learner Account",
    confirmLabel: "Confirm Suspend",
    description:
      "This immediately suspends the learner account and blocks portal access.",
    barClass: "bg-error",
    buttonVariant: "destructive",
  },
};

export function LearnerStatusConfirmDialog({
  target,
  isDemoMode = false,
  onClose,
  onUpdated,
}: LearnerStatusConfirmDialogProps) {
  const { user } = useAuth();
  const [isUpdating, setIsUpdating] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!target) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isUpdating) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [target, isUpdating, onClose]);

  if (!target) {
    return null;
  }

  const { learner, nextStatus } = target;
  const config = ACTION_CONFIG[nextStatus];
  const ActionIcon =
    nextStatus === "active"
      ? UserCheck
      : nextStatus === "suspended"
        ? ShieldAlert
        : UserX;

  const handleConfirm = async () => {
    setErrorMessage(null);
    setIsUpdating(true);
    try {
      if (isDemoMode || isResourceDemoMode("learners")) {
        const updated = updateDemoLearnerStatus(
          learner.id,
          nextStatus,
          user?.email
        );
        if (!updated) {
          throw new Error("Learner record was not found in Demo Mode.");
        }
        onUpdated(updated);
        return;
      }
      const updated = await updateLearnerStatus(learner.id, nextStatus);
      onUpdated(updated);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Failed to update learner account status.");
      }
    } finally {
      setIsUpdating(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="learner-status-dialog-title"
    >
      <div
        className="fixed inset-0 bg-[#171717]/40 backdrop-blur-[2px]"
        onClick={() => {
          if (!isUpdating) {
            onClose();
          }
        }}
      />

      <Card className="relative z-10 w-full max-w-md gap-0 overflow-hidden py-0 shadow-xl">

        <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-border px-6 py-4">
          <div className="space-y-1">
            <CardTitle
              id="learner-status-dialog-title"
              className="flex items-center gap-2 text-base"
            >
              <ActionIcon className="size-4 text-[#6D28D9]" />
              <span>{config.title}</span>
            </CardTitle>
            <CardDescription className="text-xs">
              PATCH {LEARNERS_ENDPOINT}
              {learner.id}/
            </CardDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isUpdating}
            aria-label="Close confirmation dialog"
            className="rounded-md p-1 text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        </CardHeader>

        <CardContent className="space-y-4 px-6 py-5 text-sm">
          <p className="text-foreground">
            Update account status for{" "}
            <span className="font-semibold">{learner.full_name}</span> (
            <span className="font-mono text-xs">{learner.email}</span>) to{" "}
            <span className="font-semibold capitalize">{nextStatus}</span>?
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            {config.description}
          </p>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-error/30 bg-error-muted px-3.5 py-2.5 text-xs text-error-foreground"
            >
              <AlertCircle className="mt-0.5 size-4 shrink-0 text-error" />
              <span>{errorMessage}</span>
            </div>
          )}
        </CardContent>

        <CardFooter className="flex items-center justify-end gap-2.5 border-t border-border bg-background/70 px-6 py-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={onClose}
            disabled={isUpdating}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant={config.buttonVariant}
            size="sm"
            onClick={() => void handleConfirm()}
            disabled={isUpdating}
          >
            {isUpdating ? (
              <>
                <Loader2 className="animate-spin" />
                <span>Updating...</span>
              </>
            ) : (
              <span>{config.confirmLabel}</span>
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
