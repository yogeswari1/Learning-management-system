import {
  AlertTriangle,
  ArrowLeft,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";

import { CategoryForm } from "@/components/categories/CategoryForm";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { useCategoryDetail } from "@/hooks/useCategoryDetail";
import {
  CATEGORIES_ENDPOINT,
  updateCategory,
  type CategoryMutationPayload,
} from "@/lib/categories-api";
import { cn } from "@/lib/utils";

export function CategoryEditPage() {
  const { categoryId = "" } = useParams<{ categoryId: string }>();
  const navigate = useNavigate();
  const { loadState, category, errorMessage, reload } =
    useCategoryDetail(categoryId);

  const handleUpdate = async (payload: CategoryMutationPayload) => {
    await updateCategory(categoryId, payload);
    navigate("/categories", { replace: true });
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-teal uppercase">
            HRX LMS · Categories
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
            Edit Category
          </h1>
          <p className="text-sm text-muted-foreground">
            Update category name, slug, description, or active status.
          </p>
        </div>

        <Link
          to="/categories"
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "w-fit"
          )}
        >
          <ArrowLeft className="text-teal" />
          <span>Back to Categories</span>
        </Link>
      </div>

      {loadState === "loading" && (
        <Card>
          <CardContent className="flex min-h-48 items-center justify-center py-12 text-sm text-muted-foreground">
            Loading category record...
          </CardContent>
        </Card>
      )}

      {loadState === "unavailable" && (
        <Card className="border-warning/35 bg-warning-muted/70">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-warning-foreground">
              <AlertTriangle className="size-4 shrink-0 text-warning" />
              <span>Category Record Unavailable (404)</span>
            </CardTitle>
            <CardDescription className="text-warning-foreground/90">
              {errorMessage}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-warning-foreground/90">
            <span className="font-semibold">Expected Endpoint:</span>{" "}
            <code className="rounded bg-card/85 px-1.5 py-0.5 font-mono text-[11px] text-foreground">
              GET / PATCH {CATEGORIES_ENDPOINT}
              {categoryId}/
            </code>
          </CardContent>
        </Card>
      )}

      {loadState === "error" && (
        <Card className="border-error/35 bg-error-muted">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base text-error-foreground">
              <XCircle className="size-4 shrink-0 text-error" />
              <span>Unable to Load Category</span>
            </CardTitle>
            <CardDescription className="text-error-foreground/90">
              {errorMessage}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Button variant="outline" size="sm" onClick={() => void reload()}>
              <RefreshCw className="text-teal" />
              <span>Retry</span>
            </Button>
          </CardContent>
        </Card>
      )}

      {loadState === "ready" && category && (
        <CategoryForm
          mode="edit"
          initialValues={category}
          cancelTo="/categories"
          onSubmit={handleUpdate}
        />
      )}
    </div>
  );
}
