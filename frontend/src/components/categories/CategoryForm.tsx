import { useState, type FormEvent } from "react";
import { AlertCircle, AlertTriangle, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import {
  CATEGORIES_ENDPOINT,
  slugifyCategoryName,
  type CategoryMutationPayload,
  type CategoryRecord,
  type CategoryStatus,
} from "@/lib/categories-api";
import { cn } from "@/lib/utils";

interface CategoryFormProps {
  mode: "create" | "edit";
  initialValues?: CategoryRecord;
  cancelTo: string;
  onSubmit: (payload: CategoryMutationPayload) => Promise<void>;
}

interface FieldErrors {
  name?: string;
  slug?: string;
  description?: string;
}

const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function CategoryForm({
  mode,
  initialValues,
  cancelTo,
  onSubmit,
}: CategoryFormProps) {
  const [name, setName] = useState(initialValues?.name ?? "");
  const [slug, setSlug] = useState(initialValues?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(Boolean(initialValues?.slug));
  const [description, setDescription] = useState(
    initialValues?.description ?? ""
  );
  const [status, setStatus] = useState<CategoryStatus>(
    initialValues?.status ?? "active"
  );

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitStatusCode, setSubmitStatusCode] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleNameChange = (nextName: string) => {
    setName(nextName);
    if (!slugTouched) {
      setSlug(slugifyCategoryName(nextName));
    }
    if (errors.name) {
      setErrors((prev) => ({ ...prev, name: undefined }));
    }
  };

  const handleSlugChange = (nextSlug: string) => {
    setSlugTouched(true);
    setSlug(nextSlug.toLowerCase());
    if (errors.slug) {
      setErrors((prev) => ({ ...prev, slug: undefined }));
    }
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (name.trim().length < 2) {
      next.name = "Category name must be at least 2 characters.";
    }
    const trimmedSlug = slug.trim();
    if (trimmedSlug && !SLUG_PATTERN.test(trimmedSlug)) {
      next.slug =
        "Slug must contain only lowercase letters, numbers, and hyphens.";
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setSubmitStatusCode(null);

    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        name: name.trim(),
        slug: slug.trim() || undefined,
        description: description.trim(),
        status,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitStatusCode(err.status);
        setSubmitError(err.message);
      } else if (err instanceof Error) {
        setSubmitError(err.message);
      } else {
        setSubmitError("Unable to save category. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <div aria-hidden="true" className="h-1 w-full bg-teal" />

      <CardHeader className="border-b border-border bg-background/60 px-6 py-4">
        <CardTitle className="text-base">
          {mode === "create" ? "Category Details" : "Update Category Details"}
        </CardTitle>
        <CardDescription className="text-xs">
          {mode === "create"
            ? `Submits via POST ${CATEGORIES_ENDPOINT}`
            : `Submits via PATCH ${CATEGORIES_ENDPOINT}${initialValues?.id ?? ":id"}/`}
        </CardDescription>
      </CardHeader>

      <form onSubmit={(e) => void handleSubmit(e)} noValidate>
        <CardContent className="space-y-5 px-6 py-6">
          {submitError && (
            <div
              role="alert"
              className={cn(
                "flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm",
                submitStatusCode === 404
                  ? "border-warning/35 bg-warning-muted text-warning-foreground"
                  : "border-error/30 bg-error-muted text-error-foreground"
              )}
            >
              {submitStatusCode === 404 ? (
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
              ) : (
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-error" />
              )}
              <div className="space-y-1">
                <p className="font-medium">{submitError}</p>
                {submitStatusCode === 404 && (
                  <p className="text-xs">
                    Backend endpoint{" "}
                    <code className="rounded bg-card/80 px-1 py-0.5 font-mono text-[11px] text-foreground">
                      {mode === "create"
                        ? `POST ${CATEGORIES_ENDPOINT}`
                        : `PATCH ${CATEGORIES_ENDPOINT}${initialValues?.id ?? ":id"}/`}
                    </code>{" "}
                    is not implemented yet.
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="category-name">Category Name</Label>
              <Input
                id="category-name"
                name="name"
                placeholder="e.g. Cloud Security"
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                aria-invalid={Boolean(errors.name)}
                aria-describedby={
                  errors.name ? "category-name-error" : undefined
                }
                disabled={isSubmitting}
                required
              />
              {errors.name && (
                <p
                  id="category-name-error"
                  className="text-xs font-medium text-error"
                >
                  {errors.name}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="category-slug">Slug</Label>
              <Input
                id="category-slug"
                name="slug"
                placeholder="cloud-security"
                value={slug}
                onChange={(e) => handleSlugChange(e.target.value)}
                aria-invalid={Boolean(errors.slug)}
                aria-describedby={
                  errors.slug ? "category-slug-error" : undefined
                }
                disabled={isSubmitting}
                className="font-mono"
              />
              {errors.slug ? (
                <p
                  id="category-slug-error"
                  className="text-xs font-medium text-error"
                >
                  {errors.slug}
                </p>
              ) : (
                <p className="text-[11px] text-muted-foreground">
                  URL-safe identifier auto-generated from category name.
                </p>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="category-description">Description</Label>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {description.length} characters
              </span>
            </div>
            <Textarea
              id="category-description"
              name="description"
              placeholder="Describe the courses grouped under this taxonomy category..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          <div className="max-w-xs space-y-2">
            <Label htmlFor="category-status">Status</Label>
            <Select
              id="category-status"
              name="status"
              value={status}
              onChange={(e) => setStatus(e.target.value as CategoryStatus)}
              disabled={isSubmitting}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border bg-background/70 px-6 py-4">
          <Link
            to={cancelTo}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Cancel
          </Link>
          <Button type="submit" size="sm" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" />
                <span>
                  {mode === "create"
                    ? "Creating Category..."
                    : "Saving Changes..."}
                </span>
              </>
            ) : (
              <span>
                {mode === "create" ? "Create Category" : "Save Changes"}
              </span>
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
