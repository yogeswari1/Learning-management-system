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
  deleteDemoCategory,
  isResourceDemoMode,
} from "@/data/demoPlatformStore";
import { ApiError } from "@/lib/api";
import {
  CATEGORIES_ENDPOINT,
  deleteCategory,
  type CategoryRecord,
} from "@/lib/categories-api";

interface DeleteCategoryDialogProps {
  category: CategoryRecord | null;
  isDemoMode?: boolean;
  onClose: () => void;
  onDeleted: (deletedId: string) => void;
}

export function DeleteCategoryDialog({
  category,
  isDemoMode = false,
  onClose,
  onDeleted,
}: DeleteCategoryDialogProps) {
  const { user } = useAuth();
  const [isDeleting, setIsDeleting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!category) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isDeleting) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [category, isDeleting, onClose]);

  if (!category) {
    return null;
  }

  const handleConfirmDelete = async () => {
    setErrorMessage(null);
    setIsDeleting(true);
    try {
      if (isDemoMode || isResourceDemoMode("categories")) {
        deleteDemoCategory(category.id, user?.email);
        onDeleted(category.id);
        return;
      }
      await deleteCategory(category.id);
      onDeleted(category.id);
    } catch (err) {
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
      } else if (err instanceof Error) {
        setErrorMessage(err.message);
      } else {
        setErrorMessage("Failed to delete category. Please try again.");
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
      aria-labelledby="delete-category-title"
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
            <CardTitle id="delete-category-title" className="text-base">
              Delete Category
            </CardTitle>
            <CardDescription className="text-xs">
              DELETE {CATEGORIES_ENDPOINT}
              {category.id}/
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
            Are you sure you want to delete{" "}
            <span className="font-semibold">{category.name}</span> (
            <code className="rounded bg-background px-1.5 py-0.5 font-mono text-xs">
              {category.slug}
            </code>
            )? This action cannot be undone.
          </p>

          {category.course_count !== null && category.course_count > 0 && (
            <div className="rounded-lg border border-warning/35 bg-warning-muted px-3.5 py-2.5 text-xs text-warning-foreground">
              This category currently references{" "}
              <span className="font-semibold">{category.course_count}</span>{" "}
              {category.course_count === 1 ? "course" : "courses"}. Deletion may
              be rejected by the backend if courses are still assigned.
            </div>
          )}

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
