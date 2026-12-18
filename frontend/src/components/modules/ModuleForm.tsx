import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  AlertTriangle,
  Film,
  Loader2,
  Plus,
  Trash2,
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
import {
  isResourceDemoMode,
  useDemoPlatformStore,
} from "@/data/demoPlatformStore";
import { ApiError } from "@/lib/api";
import {
  COURSES_ENDPOINT,
  fetchCourses,
  type CourseRecord,
} from "@/lib/courses-api";
import { formatDuration, formatFileSize } from "@/lib/formatters";
import {
  MODULES_ENDPOINT,
  type CourseModuleRecord,
  type MediaType,
  type ModuleMutationPayload,
  type ModuleStatus,
} from "@/lib/modules-api";
import { cn } from "@/lib/utils";

interface MediaDraftItem {
  title: string;
  media_type: MediaType;
  url: string;
  duration_seconds: string;
  file_size_bytes: string;
}

interface MediaFieldErrors {
  title?: string;
  url?: string;
  duration_seconds?: string;
  file_size_bytes?: string;
}

interface FormErrors {
  course_id?: string;
  title?: string;
  order_index?: string;
  media?: Record<number, MediaFieldErrors>;
}

interface ModuleFormProps {
  mode: "create" | "edit";
  initialValues?: CourseModuleRecord;
  defaultCourseId?: string;
  cancelTo: string;
  onSubmit: (payload: ModuleMutationPayload) => Promise<void>;
}

function createEmptyMediaDraft(): MediaDraftItem {
  return {
    title: "",
    media_type: "video",
    url: "",
    duration_seconds: "",
    file_size_bytes: "",
  };
}

export function ModuleForm({
  mode,
  initialValues,
  defaultCourseId = "",
  cancelTo,
  onSubmit,
}: ModuleFormProps) {
  const [courseId, setCourseId] = useState(
    initialValues?.course_id ?? defaultCourseId
  );
  const [title, setTitle] = useState(initialValues?.title ?? "");
  const [description, setDescription] = useState(
    initialValues?.description ?? ""
  );
  const [orderIndex, setOrderIndex] = useState(
    initialValues ? String(initialValues.order_index) : "1"
  );
  const [status, setStatus] = useState<ModuleStatus>(
    initialValues?.status ?? "draft"
  );

  const [mediaItems, setMediaItems] = useState<MediaDraftItem[]>(() =>
    initialValues && initialValues.media_items.length > 0
      ? initialValues.media_items.map((m) => ({
          title: m.title,
          media_type: m.media_type,
          url: m.url,
          duration_seconds:
            m.duration_seconds !== null ? String(m.duration_seconds) : "",
          file_size_bytes:
            m.file_size_bytes !== null ? String(m.file_size_bytes) : "",
        }))
      : [createEmptyMediaDraft()]
  );

  const { courses: demoStoreCourses } = useDemoPlatformStore();
  const [courses, setCourses] = useState<CourseRecord[]>(() =>
    isResourceDemoMode("courses") || isResourceDemoMode("modules")
      ? demoStoreCourses
      : []
  );
  const [coursesAvailable, setCoursesAvailable] = useState(false);
  const [coursesLoaded, setCoursesLoaded] = useState(
    () => isResourceDemoMode("courses") || isResourceDemoMode("modules")
  );

  const [errors, setErrors] = useState<FormErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitStatusCode, setSubmitStatusCode] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (isResourceDemoMode("courses") || isResourceDemoMode("modules")) {
      return;
    }
    const controller = new AbortController();
    fetchCourses({ page: 1, pageSize: 100 }, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setCourses(res.results);
          setCoursesAvailable(true);
          setCoursesLoaded(true);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setCourses(demoStoreCourses);
          setCoursesAvailable(false);
          setCoursesLoaded(true);
        }
      });
    return () => controller.abort();
  }, [demoStoreCourses]);

  const updateMediaField = (
    index: number,
    field: keyof MediaDraftItem,
    value: string
  ) => {
    setMediaItems((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, [field]: value } : item))
    );
    setErrors((prev) => {
      if (!prev.media?.[index]) {
        return prev;
      }
      const nextMedia = { ...prev.media };
      nextMedia[index] = { ...nextMedia[index], [field]: undefined };
      return { ...prev, media: nextMedia };
    });
  };

  const handleAddMediaItem = () => {
    setMediaItems((prev) => [...prev, createEmptyMediaDraft()]);
  };

  const handleRemoveMediaItem = (index: number) => {
    setMediaItems((prev) => prev.filter((_, idx) => idx !== index));
  };

  const validate = (): FormErrors => {
    const next: FormErrors = {};

    if (!courseId.trim()) {
      next.course_id = "Course assignment is required.";
    }
    if (title.trim().length < 2) {
      next.title = "Module title must be at least 2 characters.";
    }

    const parsedOrder = Number.parseInt(orderIndex, 10);
    if (!Number.isFinite(parsedOrder) || parsedOrder < 1) {
      next.order_index = "Order must be a positive integer (1 or higher).";
    }

    const mediaErrors: Record<number, MediaFieldErrors> = {};
    mediaItems.forEach((item, idx) => {
      const itemErr: MediaFieldErrors = {};
      if (!item.title.trim()) {
        itemErr.title = "Media title is required.";
      }
      if (!item.url.trim()) {
        itemErr.url = "Media URL is required.";
      } else if (!/^https?:\/\/.+/i.test(item.url.trim())) {
        itemErr.url = "Media URL must start with http:// or https://.";
      }

      if (item.duration_seconds.trim()) {
        const dur = Number(item.duration_seconds);
        if (!Number.isFinite(dur) || dur < 0) {
          itemErr.duration_seconds = "Duration must be 0 or greater.";
        }
      }

      if (item.file_size_bytes.trim()) {
        const size = Number(item.file_size_bytes);
        if (!Number.isFinite(size) || size < 0) {
          itemErr.file_size_bytes = "File size must be 0 or greater.";
        }
      }

      if (Object.keys(itemErr).length > 0) {
        mediaErrors[idx] = itemErr;
      }
    });

    if (Object.keys(mediaErrors).length > 0) {
      next.media = mediaErrors;
    }

    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setSubmitStatusCode(null);

    const validationErrors = validate();
    setErrors(validationErrors);
    if (
      validationErrors.course_id ||
      validationErrors.title ||
      validationErrors.order_index ||
      validationErrors.media
    ) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        course_id: courseId.trim(),
        title: title.trim(),
        description: description.trim(),
        order_index: Number.parseInt(orderIndex, 10),
        status,
        media_items: mediaItems.map((m) => ({
          title: m.title.trim(),
          media_type: m.media_type,
          url: m.url.trim(),
          duration_seconds: m.duration_seconds.trim()
            ? Math.round(Number(m.duration_seconds))
            : null,
          file_size_bytes: m.file_size_bytes.trim()
            ? Math.round(Number(m.file_size_bytes))
            : null,
        })),
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitStatusCode(err.status);
        setSubmitError(err.message);
      } else if (err instanceof Error) {
        setSubmitError(err.message);
      } else {
        setSubmitError("Unable to save module. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
        <CardTitle className="text-base font-bold text-[#171717]">
          {mode === "create"
            ? "Module & Media Configuration"
            : "Update Module & Media"}
        </CardTitle>
        <CardDescription className="text-xs text-[#64748B]">
          {mode === "create"
            ? `Submits via POST ${MODULES_ENDPOINT}`
            : `Submits via PATCH ${MODULES_ENDPOINT}${initialValues?.id ?? ":id"}/`}
        </CardDescription>
      </CardHeader>

      <form onSubmit={(e) => void handleSubmit(e)} noValidate>
        <CardContent className="space-y-6 px-6 py-6">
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
                        ? `POST ${MODULES_ENDPOINT}`
                        : `PATCH ${MODULES_ENDPOINT}${initialValues?.id ?? ":id"}/`}
                    </code>{" "}
                    is not implemented yet.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Course, Order & Status Grid */}
          <div className="grid gap-5 md:grid-cols-3">
            <div className="space-y-2 md:col-span-1">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="module-course">Course</Label>
                <Link
                  to="/courses"
                  className="text-[11px] font-medium text-[#6D28D9] hover:underline"
                >
                  View Courses
                </Link>
              </div>
              {courses.length > 0 ? (
                <Select
                  id="module-course"
                  name="course_id"
                  value={courseId}
                  onChange={(e) => {
                    setCourseId(e.target.value);
                    if (errors.course_id) {
                      setErrors((prev) => ({ ...prev, course_id: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(errors.course_id)}
                  aria-describedby={
                    errors.course_id ? "module-course-error" : undefined
                  }
                  disabled={isSubmitting}
                >
                  <option value="">Select course...</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="module-course"
                  name="course_id"
                  placeholder="Enter Course ID"
                  value={courseId}
                  onChange={(e) => {
                    setCourseId(e.target.value);
                    if (errors.course_id) {
                      setErrors((prev) => ({ ...prev, course_id: undefined }));
                    }
                  }}
                  aria-invalid={Boolean(errors.course_id)}
                  aria-describedby={
                    errors.course_id ? "module-course-error" : undefined
                  }
                  disabled={isSubmitting}
                  required
                />
              )}
              {coursesLoaded && !coursesAvailable && (
                <p className="text-[11px] text-muted-foreground">
                  Courses API (<code>{COURSES_ENDPOINT}</code>) is unavailable;
                  enter Course ID manually.
                </p>
              )}
              {errors.course_id && (
                <p
                  id="module-course-error"
                  className="text-xs font-medium text-error"
                >
                  {errors.course_id}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="module-order">Module Order</Label>
              <Input
                id="module-order"
                name="order_index"
                type="number"
                min="1"
                step="1"
                value={orderIndex}
                onChange={(e) => {
                  setOrderIndex(e.target.value);
                  if (errors.order_index) {
                    setErrors((prev) => ({ ...prev, order_index: undefined }));
                  }
                }}
                aria-invalid={Boolean(errors.order_index)}
                aria-describedby={
                  errors.order_index ? "module-order-error" : undefined
                }
                disabled={isSubmitting}
                required
              />
              {errors.order_index && (
                <p
                  id="module-order-error"
                  className="text-xs font-medium text-error"
                >
                  {errors.order_index}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="module-status">Status</Label>
              <Select
                id="module-status"
                name="status"
                value={status}
                onChange={(e) => setStatus(e.target.value as ModuleStatus)}
                disabled={isSubmitting}
              >
                <option value="draft">Draft</option>
                <option value="published">Published</option>
              </Select>
            </div>
          </div>

          {/* Module Title */}
          <div className="space-y-2">
            <Label htmlFor="module-title">Module Title</Label>
            <Input
              id="module-title"
              name="title"
              placeholder="e.g. Zero Trust Network Fundamentals"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (errors.title) {
                  setErrors((prev) => ({ ...prev, title: undefined }));
                }
              }}
              aria-invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? "module-title-error" : undefined}
              disabled={isSubmitting}
              required
            />
            {errors.title && (
              <p
                id="module-title-error"
                className="text-xs font-medium text-error"
              >
                {errors.title}
              </p>
            )}
          </div>

          {/* Description */}
          <div className="space-y-2">
            <Label htmlFor="module-description">Module Description</Label>
            <Textarea
              id="module-description"
              name="description"
              placeholder="Describe the curriculum unit and learning objectives..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={isSubmitting}
            />
          </div>

          {/* Media Assets Metadata */}
          <div className="space-y-4 rounded-xl border border-border bg-background/60 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Film className="size-4 text-teal" />
                <div>
                  <h2 className="text-sm font-semibold text-foreground">
                    Media Assets Metadata
                  </h2>
                  <p className="text-xs text-muted-foreground">
                    Attach video, PDF, document, audio, SCORM, or link metadata.
                  </p>
                </div>
              </div>

              <Button
                type="button"
                variant="outline"
                size="xs"
                onClick={handleAddMediaItem}
                disabled={isSubmitting}
              >
                <Plus className="text-teal" />
                <span>Add Media Item</span>
              </Button>
            </div>

            <div className="space-y-4">
              {mediaItems.map((item, idx) => {
                const itemErr = errors.media?.[idx];
                const previewDur = item.duration_seconds.trim()
                  ? formatDuration(Number(item.duration_seconds))
                  : null;
                const previewSize = item.file_size_bytes.trim()
                  ? formatFileSize(Number(item.file_size_bytes))
                  : null;

                return (
                  <div
                    key={idx}
                    className="space-y-4 rounded-lg border border-border bg-card p-4"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold tracking-wider text-muted-foreground uppercase">
                        Media Asset #{idx + 1}
                      </span>
                      {mediaItems.length > 1 && (
                        <Button
                          type="button"
                          variant="ghost"
                          size="xs"
                          onClick={() => handleRemoveMediaItem(idx)}
                          disabled={isSubmitting}
                          aria-label={`Remove media asset ${idx + 1}`}
                          className="text-error hover:bg-error-muted hover:text-error-foreground"
                        >
                          <Trash2 />
                          <span>Remove</span>
                        </Button>
                      )}
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor={`media-title-${idx}`}>
                          Media Title
                        </Label>
                        <Input
                          id={`media-title-${idx}`}
                          placeholder="e.g. Module 1 Walkthrough Video"
                          value={item.title}
                          onChange={(e) =>
                            updateMediaField(idx, "title", e.target.value)
                          }
                          aria-invalid={Boolean(itemErr?.title)}
                          disabled={isSubmitting}
                          required
                        />
                        {itemErr?.title && (
                          <p className="text-xs font-medium text-error">
                            {itemErr.title}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor={`media-type-${idx}`}>Media Type</Label>
                        <Select
                          id={`media-type-${idx}`}
                          value={item.media_type}
                          onChange={(e) =>
                            updateMediaField(
                              idx,
                              "media_type",
                              e.target.value as MediaType
                            )
                          }
                          disabled={isSubmitting}
                        >
                          <option value="video">Video</option>
                          <option value="pdf">PDF</option>
                          <option value="document">Document</option>
                          <option value="audio">Audio</option>
                          <option value="scorm">SCORM</option>
                          <option value="link">External Link</option>
                        </Select>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor={`media-url-${idx}`}>Media URL</Label>
                      <Input
                        id={`media-url-${idx}`}
                        type="url"
                        placeholder="https://cdn.example.com/media/lesson-1.mp4"
                        value={item.url}
                        onChange={(e) =>
                          updateMediaField(idx, "url", e.target.value)
                        }
                        aria-invalid={Boolean(itemErr?.url)}
                        disabled={isSubmitting}
                        required
                      />
                      {itemErr?.url && (
                        <p className="text-xs font-medium text-error">
                          {itemErr.url}
                        </p>
                      )}
                    </div>

                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="space-y-1.5">
                        <Label htmlFor={`media-duration-${idx}`}>
                          Duration (seconds)
                        </Label>
                        <Input
                          id={`media-duration-${idx}`}
                          type="number"
                          min="0"
                          step="1"
                          placeholder="e.g. 540"
                          value={item.duration_seconds}
                          onChange={(e) =>
                            updateMediaField(
                              idx,
                              "duration_seconds",
                              e.target.value
                            )
                          }
                          aria-invalid={Boolean(itemErr?.duration_seconds)}
                          disabled={isSubmitting}
                        />
                        {previewDur && previewDur !== "—" && (
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            Formatted: {previewDur}
                          </p>
                        )}
                        {itemErr?.duration_seconds && (
                          <p className="text-xs font-medium text-error">
                            {itemErr.duration_seconds}
                          </p>
                        )}
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor={`media-size-${idx}`}>
                          File Size (bytes)
                        </Label>
                        <Input
                          id={`media-size-${idx}`}
                          type="number"
                          min="0"
                          step="1"
                          placeholder="e.g. 26214400"
                          value={item.file_size_bytes}
                          onChange={(e) =>
                            updateMediaField(
                              idx,
                              "file_size_bytes",
                              e.target.value
                            )
                          }
                          aria-invalid={Boolean(itemErr?.file_size_bytes)}
                          disabled={isSubmitting}
                        />
                        {previewSize && previewSize !== "—" && (
                          <p className="text-[11px] text-muted-foreground tabular-nums">
                            Formatted: {previewSize}
                          </p>
                        )}
                        {itemErr?.file_size_bytes && (
                          <p className="text-xs font-medium text-error">
                            {itemErr.file_size_bytes}
                          </p>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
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
                  {mode === "create" ? "Creating Module..." : "Saving Changes..."}
                </span>
              </>
            ) : (
              <span>
                {mode === "create" ? "Create Module" : "Save Changes"}
              </span>
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
