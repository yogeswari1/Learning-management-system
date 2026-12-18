import { useEffect, useState } from "react";
import { AlertCircle, Ban, Loader2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/useAuth";
import {
  cancelDemoEnrollment,
  isResourceDemoMode,
} from "@/data/demoPlatformStore";
import { ApiError } from "@/lib/api";
import {
  ENROLLMENTS_ENDPOINT,
  cancelEnrollment,
  type EnrollmentRecord,
} from "@/lib/enrollments-api";

interface CancelEnrollmentDialogProps {
  enrollment: EnrollmentRecord | null;
  isDemoMode?: boolean;
  onClose: () => void;
  onCancelled: (updated: EnrollmentRecord) => void;
}

export function CancelEnrollmentDialog({
  enrollment,
  isDemoMode = false,
  onClose,
  onCancelled,
}: CancelEnrollmentDialogProps) {
  const { user } = useAuth();
  const [reason, setReason] = useState("");
  const [isCancelling, setIsCancelling] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!enrollment) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isCancelling) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [enrollment, isCancelling, onClose]);

  if (!enrollment) {
    return null;
  }

  const handleConfirm = async () => {
    setErrorMessage(null);
    setIsCancelling(true);
    try {
      if (isDemoMode || isResourceDemoMode("enrollments")) {
        const updated = cancelDemoEnrollment(enrollment.id, reason, user?.email);
        if (!updated) {
          throw new Error("Enrollment record was not found in Demo Mode.");
        }
        setReason("");
        onCancelled(updated);
        return;
      }
      const updated = await cancelEnrollment(enrollment.id, {
        cancellation_reason: reason,
      });
      setReason("");
      onCancelled(updated);
    } catch (error) {
      if (error instanceof ApiError) {
        setErrorMessage(error.message);
      } else {
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to cancel enrollment."
        );
      }
    } finally {
      setIsCancelling(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cancel-enrollment-dialog-title"
    >
      <div
        className="fixed inset-0 bg-[#171717]/40 backdrop-blur-[2px]"
        onClick={() => {
          if (!isCancelling) {
            onClose();
          }
        }}
      />

      <Card className="relative z-10 w-full max-w-md gap-0 overflow-hidden py-0 shadow-xl">
        <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4">
          <div className="space-y-1">
            <CardTitle
              id="cancel-enrollment-dialog-title"
              className="flex items-center gap-2 text-base"
            >
              <Ban className="size-4 text-error" />
              <span>Cancel Enrollment</span>
            </CardTitle>
            <CardDescription className="text-xs">
              PATCH {ENROLLMENTS_ENDPOINT}
              {enrollment.id}/
            </CardDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isCancelling}
            aria-label="Close cancellation dialog"
            className="rounded-md p-1 text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        </CardHeader>

        <CardContent className="space-y-4 px-6 py-5 text-sm">
          <p className="text-foreground">
            Cancel enrollment for{" "}
            <span className="font-semibold">
              {enrollment.learner_name || enrollment.learner_email || "this learner"}
            </span>{" "}
            in{" "}
            <span className="font-semibold">
              {enrollment.course_title || "this course"}
            </span>
            ?
          </p>
          <p className="text-xs leading-relaxed text-muted-foreground">
            This sets the enrollment status to cancelled and revokes active course
            access for this assignment.
          </p>

          <div className="space-y-1.5">
            <label
              htmlFor="enrollment-cancellation-reason"
              className="text-xs font-medium text-foreground"
            >
              Cancellation Reason (optional)
            </label>
            <Textarea
              id="enrollment-cancellation-reason"
              rows={3}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Optional administrative note for audit records..."
              disabled={isCancelling}
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-lg border border-error/30 bg-error/10 px-3.5 py-2.5 text-xs text-error"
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
            disabled={isCancelling}
          >
            Keep Enrollment
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => void handleConfirm()}
            disabled={isCancelling}
          >
            {isCancelling ? (
              <>
                <Loader2 className="animate-spin" />
                <span>Cancelling...</span>
              </>
            ) : (
              <span>Confirm Cancel</span>
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
