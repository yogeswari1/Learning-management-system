import { useEffect, useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Layers,
  Save,
  Send,
} from "lucide-react";

import { CourseStatusBadge } from "@/components/courses/CourseStatusBadge";
import { PageHeader } from "@/components/shared/PageHeader";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InstructorSecondaryNavigation } from "@/pages/instructor/InstructorSecondaryNavigation";
import {
  createInstructorCourse,
  fetchInstructorCourses,
  submitInstructorCourseForReview,
  updateInstructorCourse,
  type InstructorCourseRecord,
} from "@/lib/instructors-api";

const DOMAIN_OPTIONS = [
  "Development",
  "Business",
  "Finance & Accounting",
  "IT & Software",
  "Office Productivity",
  "Personal Development",
  "Design",
  "Marketing",
  "Health & Fitness",
  "Music",
];

const LEVEL_OPTIONS: Array<"Beginner" | "Intermediate" | "Advanced"> = [
  "Beginner",
  "Intermediate",
  "Advanced",
];

export function InstructorCourseWizardPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const isEditing = Boolean(id);

  const [existingCourse, setExistingCourse] =
    useState<InstructorCourseRecord | null>(null);
  const [loading, setLoading] = useState(isEditing);
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [title, setTitle] = useState("");
  const [subtitle, setSubtitle] = useState("");
  const [domain, setDomain] = useState("Development");
  const [category, setCategory] = useState("Web Development");
  const [level, setLevel] = useState<"Beginner" | "Intermediate" | "Advanced">(
    "Beginner"
  );
  const [price, setPrice] = useState("49.00");
  const [durationLabel, setDurationLabel] = useState("8 hours");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [outcomesText, setOutcomesText] = useState("");
  const [description, setDescription] = useState("");

  useEffect(() => {
    if (!id) return;
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const res = await fetchInstructorCourses();
        const found = res.results.find((c) => c.id === id) ?? null;
        if (!found) {
          if (active) setError("Requested instructor course was not found.");
          return;
        }
        if (active) {
          setExistingCourse(found);
          setTitle(found.title);
          setSubtitle(found.subtitle);
          setDomain(found.domain);
          setCategory(found.category);
          setLevel(found.level);
          setPrice(String(found.price));
          setDurationLabel(found.duration_label);
          setThumbnailUrl(found.thumbnail_url);
          setOutcomesText((found.learning_outcomes ?? []).join("\n"));
          setDescription(found.description);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error ? err.message : "Failed to load course details."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [id]);

  function buildPayload() {
    const numericPrice = Number.parseFloat(price);
    const outcomes = outcomesText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    return {
      title: title.trim(),
      subtitle: subtitle.trim(),
      domain: domain.trim(),
      category: category.trim(),
      level,
      price: Number.isFinite(numericPrice) && numericPrice >= 0 ? numericPrice : 0,
      duration_label: durationLabel.trim(),
      thumbnail_url: thumbnailUrl.trim(),
      learning_outcomes: outcomes,
      description: description.trim(),
    };
  }

  async function handleSaveDraft(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setFeedback(null);
    const numericPrice = Number.parseFloat(price);
    if (!title.trim() || !category.trim() || !description.trim()) {
      setError("Course title, category, and full description are required.");
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice < 0) {
      setError("Course price must be a non-negative number.");
      return;
    }
    if (
      thumbnailUrl.trim() &&
      !/^https?:\/\/\S+$/i.test(thumbnailUrl.trim())
    ) {
      setError("Course thumbnail URL must start with http:// or https://.");
      return;
    }

    setSaving(true);
    try {
      const payload = buildPayload();
      if (isEditing && id) {
        const updated = await updateInstructorCourse(id, payload);
        setExistingCourse(updated);
        setFeedback("Course draft saved successfully.");
      } else {
        const created = await createInstructorCourse(payload);
        setExistingCourse(created);
        setFeedback(
          "Draft created. Next, add curriculum modules & lectures before submitting for review."
        );
        navigate(`/instructor/courses/${created.id}/edit`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save course.");
    } finally {
      setSaving(false);
    }
  }

  async function handleSubmitForReview() {
    if (!existingCourse) return;
    setError(null);
    setFeedback(null);
    setSubmitting(true);
    try {
      const saved = await updateInstructorCourse(existingCourse.id, buildPayload());
      const submitted = await submitInstructorCourseForReview(saved.id);
      setExistingCourse(submitted);
      setFeedback(
        "Submitted for Super Admin review. Publishing happens automatically or via Admin release after approval."
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to submit course for review."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Course Authoring"
        title={isEditing ? "Edit Course Draft" : "Create New Course"}
        description="Build your course metadata, outline learning outcomes, and save drafts before Super Admin approval review."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/instructor/courses"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
                <ArrowLeft className="mr-1.5 h-3.5 w-3.5" />
                Back to Courses
            </Link>
            {existingCourse && (
              <Link
                to={`/instructor/courses/${existingCourse.id}/curriculum`}
                className={buttonVariants({ variant: "outline", size: "sm" })}
              >
                  <Layers className="mr-1.5 h-3.5 w-3.5" />
                  Curriculum Builder
              </Link>
            )}
          </div>
        }
      />
      <InstructorSecondaryNavigation section="courses" />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="p-6 text-sm text-[#64748B]">
            Loading course draft...
          </CardContent>
        </Card>
      ) : (
        <form onSubmit={handleSaveDraft} className="space-y-5">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between pb-3">
              <div>
                <CardTitle className="text-base font-bold text-[#171717]">
                  Course Details & Pricing
                </CardTitle>
                <p className="text-xs text-[#64748B]">
                  Draft changes remain private until approved and published by Super Admin.
                </p>
              </div>
              {existingCourse && (
                <CourseStatusBadge status={existingCourse.status} />
              )}
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-[#171717]">
                  Course Title *
                </label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g., Enterprise React & TypeScript Architecture"
                  required
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-[#171717]">
                  Subtitle
                </label>
                <Input
                  value={subtitle}
                  onChange={(e) => setSubtitle(e.target.value)}
                  placeholder="Concise promise of what learners achieve"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">
                  Primary Domain *
                </label>
                <select
                  value={domain}
                  onChange={(e) => setDomain(e.target.value)}
                  className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm text-[#171717] focus:border-[#6D28D9] focus:outline-none"
                >
                  {DOMAIN_OPTIONS.map((dom) => (
                    <option key={dom} value={dom}>
                      {dom}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">
                  Subcategory / Topic *
                </label>
                <Input
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  placeholder="e.g., Web Development, Python, DevOps"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">
                  Skill Level
                </label>
                <select
                  value={level}
                  onChange={(e) =>
                    setLevel(
                      e.target.value as "Beginner" | "Intermediate" | "Advanced"
                    )
                  }
                  className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm text-[#171717] focus:border-[#6D28D9] focus:outline-none"
                >
                  {LEVEL_OPTIONS.map((lvl) => (
                    <option key={lvl} value={lvl}>
                      {lvl}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">
                  Price (USD)
                </label>
                <Input
                  type="number"
                  min="0"
                  step="0.01"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">
                  Estimated Duration
                </label>
                <Input
                  value={durationLabel}
                  onChange={(e) => setDurationLabel(e.target.value)}
                  placeholder="e.g., 12.5 hours"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-[#171717]">
                  Course Thumbnail URL
                </label>
                <Input
                  value={thumbnailUrl}
                  onChange={(e) => setThumbnailUrl(e.target.value)}
                  placeholder="https://..."
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-[#171717]">
                  Description *
                </label>
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the target audience, prerequisites, and practical projects covered."
                  className="w-full rounded-md border border-[#E2E8F0] bg-white p-3 text-sm text-[#171717] focus:border-[#6D28D9] focus:outline-none"
                  required
                />
              </div>

              <div className="space-y-1.5 sm:col-span-2">
                <label className="text-xs font-semibold text-[#171717]">
                  Learning Outcomes (one per line)
                </label>
                <textarea
                  rows={3}
                  value={outcomesText}
                  onChange={(e) => setOutcomesText(e.target.value)}
                  placeholder={
                    "Architect scalable TypeScript web applications\nWrite reliable integration and component tests"
                  }
                  className="w-full rounded-md border border-[#E2E8F0] bg-white p-3 text-sm text-[#171717] focus:border-[#6D28D9] focus:outline-none"
                />
              </div>
            </CardContent>
          </Card>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <Button
              type="submit"
              disabled={saving}
              variant="outline"
              className="border-[#CBD5E1]"
            >
              <Save className="mr-1.5 h-4 w-4" />
              {saving ? "Saving..." : isEditing ? "Save Changes" : "Save as Draft"}
            </Button>

            {existingCourse &&
              (existingCourse.status === "draft" ||
                existingCourse.status === "rejected") && (
                <Button
                  type="button"
                  disabled={submitting}
                  onClick={handleSubmitForReview}
                  className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                >
                  <Send className="mr-1.5 h-4 w-4" />
                  {submitting ? "Submitting..." : "Submit for Admin Review"}
                </Button>
              )}
          </div>
        </form>
      )}
    </div>
  );
}
