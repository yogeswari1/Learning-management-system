import { useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Image as ImageIcon,
  Loader2,
  Upload,
  X,
} from "lucide-react";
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
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import { ApiError } from "@/lib/api";
import {
  COURSE_CATEGORIES_ENDPOINT,
  COURSES_ENDPOINT,
  fetchCourseCategories,
  type CourseCategoryOption,
  type CourseMutationPayload,
  type CourseRecord,
  type CourseStatus,
} from "@/lib/courses-api";
import { cn } from "@/lib/utils";

interface CourseFormProps {
  mode: "create" | "edit";
  initialValues?: CourseRecord;
  cancelTo: string;
  onSubmit: (payload: CourseMutationPayload) => Promise<void>;
}

interface FieldErrors {
  title?: string;
  description?: string;
  category?: string;
  thumbnail_url?: string;
  price?: string;
}

export function CourseForm({
  mode,
  initialValues,
  cancelTo,
  onSubmit,
}: CourseFormProps) {
  const [title, setTitle] = useState(initialValues?.title ?? "");
  const [description, setDescription] = useState(
    initialValues?.description ?? ""
  );
  const [category, setCategory] = useState(
    initialValues?.category && initialValues.category !== "—"
      ? initialValues.category
      : ""
  );
  const [categoryId, setCategoryId] = useState<string>(
    initialValues?.category_id ?? ""
  );
  const [thumbnailUrl, setThumbnailUrl] = useState(
    initialValues?.thumbnail_url ?? ""
  );
  const [thumbnailFile, setThumbnailFile] = useState<File | null>(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState<string | null>(null);
  const [price, setPrice] = useState(
    initialValues ? String(initialValues.price) : "0"
  );
  const [status, setStatus] = useState<CourseStatus>(
    initialValues?.status ?? "draft"
  );

  const { categories: demoStoreCategories } = useDemoPlatformStore();
  const [categoriesAvailable, setCategoriesAvailable] = useState(false);
  const [categories, setCategories] = useState<CourseCategoryOption[]>([]);
  const [categoriesLoaded, setCategoriesLoaded] = useState(false);

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitStatusCode, setSubmitStatusCode] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    fetchCourseCategories(controller.signal).then((result) => {
      if (!controller.signal.aborted) {
        if (result.available) {
          setCategoriesAvailable(true);
          setCategories(result.categories);
        } else {
          setCategoriesAvailable(false);
          const demoOptions: CourseCategoryOption[] = demoStoreCategories
            .filter(
              (c) => c.status !== "inactive" || c.id === initialValues?.category_id
            )
            .map((c) => ({
              id: c.id,
              name: c.name,
              slug: c.slug,
              status: c.status,
            }));
          if (
            initialValues?.category &&
            initialValues.category !== "—" &&
            !demoOptions.some(
              (opt) =>
                opt.name.toLowerCase() === initialValues.category.toLowerCase()
            )
          ) {
            demoOptions.unshift({
              id: initialValues.category_id ?? initialValues.category,
              name: initialValues.category,
              status: "active",
            });
          }
          setCategories(demoOptions);
        }
        setCategoriesLoaded(true);
      }
    });
    return () => controller.abort();
  }, [demoStoreCategories, initialValues?.category, initialValues?.category_id]);

  useEffect(() => {
    return () => {
      if (filePreviewUrl) {
        URL.revokeObjectURL(filePreviewUrl);
      }
    };
  }, [filePreviewUrl]);

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
    }
    setThumbnailFile(file);
    setFilePreviewUrl(file ? URL.createObjectURL(file) : null);
    if (file) {
      setErrors((prev) => ({ ...prev, thumbnail_url: undefined }));
    }
  };

  const handleClearFile = () => {
    if (filePreviewUrl) {
      URL.revokeObjectURL(filePreviewUrl);
    }
    setThumbnailFile(null);
    setFilePreviewUrl(null);
  };

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (title.trim().length < 3) {
      next.title = "Course title must be at least 3 characters.";
    }
    if (!description.trim()) {
      next.description = "Course description is required.";
    }
    if (categoriesAvailable && categories.length > 0) {
      if (!categoryId && !category.trim()) {
        next.category = "Please select a category.";
      }
    } else if (!category.trim()) {
      next.category = "Category is required.";
    }

    const trimmedThumb = thumbnailUrl.trim();
    if (
      trimmedThumb &&
      !/^(https?:\/\/.+|data:image\/.+|\/.+)/i.test(trimmedThumb)
    ) {
      next.thumbnail_url = "Thumbnail URL must start with http:// or https://.";
    }

    const parsedPrice = Number.parseFloat(price);
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      next.price = "Price must be a valid non-negative number.";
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

    const selectedCategoryObj = categories.find((c) => c.id === categoryId);
    const resolvedCategory = selectedCategoryObj?.name ?? category.trim();

    setIsSubmitting(true);
    try {
      await onSubmit({
        title: title.trim(),
        description: description.trim(),
        category: resolvedCategory,
        category_id: categoryId || null,
        thumbnail_url: thumbnailFile ? null : thumbnailUrl.trim() || null,
        thumbnail_file: thumbnailFile,
        price: Number.parseFloat(price),
        status,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitStatusCode(err.status);
        setSubmitError(err.message);
      } else if (err instanceof Error) {
        setSubmitError(err.message);
      } else {
        setSubmitError("Unable to save course. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const activePreview = filePreviewUrl || thumbnailUrl.trim() || null;

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
        <CardTitle className="text-base font-bold text-[#171717]">
          {mode === "create" ? "Course Details" : "Update Course Details"}
        </CardTitle>
        <CardDescription className="text-xs text-[#64748B]">
          {mode === "create"
            ? `Submits via POST ${COURSES_ENDPOINT}`
            : `Submits via PATCH ${COURSES_ENDPOINT}${initialValues?.id ?? ":id"}/`}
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
                        ? `POST ${COURSES_ENDPOINT}`
                        : `PATCH ${COURSES_ENDPOINT}${initialValues?.id ?? ":id"}/`}
                    </code>{" "}
                    is not implemented yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Course Title */}
          <div className="space-y-2">
            <Label htmlFor="course-title">Course Title</Label>
            <Input
              id="course-title"
              name="title"
              placeholder="e.g. Enterprise Security Architecture"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) {
                  setErrors((prev) => ({ ...prev, title: undefined }));
                }
              }}
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? "course-title-error" : undefined}
              disabled={isSubmitting}
              required
            />
            {errors.title && (
              <p
                id="course-title-error"
                className="text-xs font-medium text-error"
              >
                {errors.title}
              </p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="course-description">Description</Label>
              <span className="text-[11px] text-muted-foreground tabular-nums">
                {description.length} characters
              </span>
            </div>
            <Textarea
              id="course-description"
              name="description"
              placeholder="Summarize learning outcomes, prerequisites, and target audience..."
              value={description}
              onChange={(e) => {
                setDescription(e.target.value);
                if (errors.description) {
                  setErrors((prev) => ({ ...prev, description: undefined }));
                }
              }}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={
                errors.description ? "course-description-error" : undefined
              }
              disabled={isSubmitting}
              required
            />
            {errors.description && (
              <p
                id="course-description-error"
                className="text-xs font-medium text-error"
              >
                {errors.description}
              </p>
            )}
          </div>

          {/* Category + Price + Status Grid */}
          <div className="grid gap-5 md:grid-cols-3">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="course-category">Category</Label>
                <Link
                  to="/categories"
                  className="text-[11px] font-medium text-[#6D28D9] hover:underline"
                >
                  Manage Categories
                </Link>
              </div>
              {categories.some(
                (cat) =>
                  cat.status !== "inactive" ||
                  cat.id === initialValues?.category_id ||
                  cat.name === initialValues?.category
              ) ? (
                <Select
                  id="course-category"
                  name="category"
                  value={
                    categoryId ||
                    categories.find(
                      (c) =>
                        c.name.toLowerCase() === category.trim().toLowerCase()
                    )?.id ||
                    ""
                  }
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setCategoryId(nextId);
                    const found = categories.find((c) => c.id === nextId);
                    if (found) {
                      setCategory(found.name);
                    }
                    if (errors.category) {
                      setErrors((prev) => ({ ...prev, category: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(errors.category)}
                  aria-describedby={
                    errors.category ? "course-category-error" : undefined
                  }
                  disabled={isSubmitting}
                >
                  <option value="">Select category...</option>
                  {categories
                    .filter(
                      (cat) =>
                        cat.status !== "inactive" ||
                        cat.id === initialValues?.category_id
                    )
                    .map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.status === "inactive"
                          ? `${cat.name} (Inactive)`
                          : cat.name}
                      </option>
                    ))}
                </Select>
              ) : (
                <Input
                  id="course-category"
                  name="category"
                  placeholder="Enter category name"
                  value={category}
                  onChange={(e) => {
                    setCategory(e.target.value);
                    if (errors.category) {
                      setErrors((prev) => ({ ...prev, category: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(errors.category)}
                  aria-describedby={
                    errors.category ? "course-category-error" : undefined
                  }
                  disabled={isSubmitting}
                  required
                />
              )}
              {categoriesLoaded && !categoriesAvailable && (
                <p className="text-[11px] text-muted-foreground">
                  Categories API (<code>{COURSE_CATEGORIES_ENDPOINT}</code>) is
                  unavailable; manual entry enabled.
                </p>
              )}
              {errors.category && (
                <p
                  id="course-category-error"
                  className="text-xs font-medium text-error"
                >
                  {errors.category}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="course-price">Price (USD)</Label>
              <Input
                id="course-price"
                name="price"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={price}
                onChange={(e) => {
                  setPrice(e.target.value);
                  if (errors.price) {
                    setErrors((prev) => ({ ...prev, price: undefined }));
                  }
                }}
                aria-invalid={Boolean(errors.price)}
                aria-describedby={
                  errors.price ? "course-price-error" : undefined
                }
                disabled={isSubmitting}
                required
              />
              {errors.price && (
                <p
                  id="course-price-error"
                  className="text-xs font-medium text-error"
                >
                  {errors.price}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="course-status">Status</Label>
              <Select
                id="course-status"
                name="status"
                value={status}
                onChange={(e) => setStatus(e.target.value as CourseStatus)}
                disabled={isSubmitting}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
                <option value="archived">Archived</option>
              </Select>
            </div>
          </div>

          {/* Thumbnail URL or Image Upload */}
          <div className="space-y-3 rounded-lg border border-border bg-background/60 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label htmlFor="course-thumbnail-url">Thumbnail</Label>
              <label
                htmlFor="course-thumbnail-file"
                className={cn(
                  buttonVariants({ variant: "outline", size: "xs" }),
                  "cursor-pointer"
                )}
              >
                <Upload className="text-teal" />
                <span>Upload Image</span>
                <input
                  id="course-thumbnail-file"
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  disabled={isSubmitting}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              {activePreview ? (
                <div className="relative size-20 shrink-0 overflow-hidden rounded-lg border border-border bg-card">
                  <img
                    src={activePreview}
                    alt="Course thumbnail preview"
                    className="size-full object-cover"
                  />
                </div>
              ) : (
                <div className="flex size-20 shrink-0 items-center justify-center rounded-lg border border-dashed border-border bg-card text-muted-foreground">
                  <ImageIcon className="size-5" />
                </div>
              )}

              <div className="flex-1 space-y-2">
                {thumbnailFile ? (
                  <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
                    <span className="truncate font-medium text-foreground">
                      Selected file: {thumbnailFile.name}
                    </span>
                    <button
                      type="button"
                      onClick={handleClearFile}
                      aria-label="Remove selected thumbnail file"
                      className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                    >
                      <X className="size-3.5" />
                    </button>
                  </div>
                ) : (
                  <Input
                    id="course-thumbnail-url"
                    name="thumbnail_url"
                    type="url"
                    placeholder="https://cdn.example.com/courses/thumbnail.png"
                    value={thumbnailUrl}
                    onChange={(e) => {
                      setThumbnailUrl(e.target.value);
                      if (errors.thumbnail_url) {
                        setErrors((prev) => ({
                          ...prev,
                          thumbnail_url: undefined,
                        }));
                      }
                    }}
                    aria-invalid={Boolean(errors.thumbnail_url)}
                    aria-describedby={
                      errors.thumbnail_url
                        ? "course-thumbnail-error"
                        : undefined
                    }
                    disabled={isSubmitting}
                  />
                )}
                {errors.thumbnail_url && (
                  <p
                    id="course-thumbnail-error"
                    className="text-xs font-medium text-error"
                  >
                    {errors.thumbnail_url}
                  </p>
                )}
                <p className="text-[11px] text-muted-foreground">
                  Provide an HTTPS image URL or upload an image file.
                </p>
              </div>
            </div>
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
                  {mode === "create" ? "Creating Course..." : "Saving Changes..."}
                </span>
              </>
            ) : (
              <span>{mode === "create" ? "Create Course" : "Save Changes"}</span>
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
