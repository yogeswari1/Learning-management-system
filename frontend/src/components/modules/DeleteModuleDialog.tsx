import { useEffect, useState } from "react";
import { AlertCircle, Loader2, Trash2, X } from "lucide-react";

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
  deleteDemoModule,
  isResourceDemoMode,
} from "@/data/demoPlatformStore";
import { ApiError } from "@/lib/api";
import {
  MODULES_ENDPOINT,
  deleteModule,
  type CourseModuleRecord,
} from "@/lib/modules-api";

interface DeleteModuleDialogProps {
  moduleRecord: CourseModuleRecord | null;
  isDemoMode?: boolean;
  onClose: () => void;
  onDeleted: (deletedId: string) => void;
}

export function DeleteModuleDialog({
  moduleRecord,
  isDemoMode = false,
  onClose,
  onDeleted,
}: DeleteModuleDialogProps) {
  const { user } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!moduleRecord) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isDeleting) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [moduleRecord, isDeleting, onClose]);

  if (!moduleRecord) {
    return null;
  }

  const handleConfirmDelete = async () => {
    setErrorMessage(null);
    setIsDeleting(true);
    try {
      if (isDemoMode || isResourceDemoMode("modules")) {
        deleteDemoModule(moduleRecord.id, user?.email);
        onDeleted(moduleRecord.id);
        return;
      }
      await deleteModule(moduleRecord.id);
      onDeleted(moduleRecord.id);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Failed to delete module. Please try again.");
      }
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-module-title"
    >
      <div
        className="fixed inset-0 bg-[#171717]/40 backdrop-blur-[2px]"
        onClick={() => {
          if (!isDeleting) {
            onClose();
          }
        }}
      />

      <Card className="relative z-10 w-full max-w-md gap-0 overflow-hidden py-0 shadow-xl">
        <CardHeader className="flex flex-row items-start justify-between gap-3 border-b border-[#E2E8F0] px-6 py-4">
          <div className="space-y-1">
            <CardTitle id="delete-module-title" className="text-base">
              Delete Module
            </CardTitle>
            <CardDescription className="text-xs">
              DELETE {MODULES_ENDPOINT}
              {moduleRecord.id}/
            </CardDescription>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isDeleting}
            aria-label="Close confirmation dialog"
            className="rounded-md p-1 text-muted-foreground hover:bg-background hover:text-foreground disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        </CardHeader>

        <CardContent className="space-y-4 px-6 py-5 text-sm">
          <p className="text-foreground">
            Are you sure you want to delete module{" "}
            <span className="font-semibold">{moduleRecord.title}</span> from{" "}
            <span className="font-semibold">{moduleRecord.course_title}</span>?
            This removes the module and its attached media metadata.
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
            disabled={isDeleting}
          >
            Cancel
          </Button>
          <Button
            type="button"
            variant="destructive"
            size="sm"
            onClick={() => void handleConfirmDelete()}
            disabled={isDeleting}
          >
            {isDeleting ? (
              <>
                <Loader2 className="animate-spin" />
                <span>Deleting...</span>
              </>
            ) : (
              <>
                <Trash2 />
                <span>Confirm Delete</span>
              </>
            )}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
