import { useEffect, useState, type FormEvent } from "react";
import { Star } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Button } from "@/components/ui/button";
import { useEmployeeDashboard } from "@/hooks/useEmployeeDashboard";
import { authenticatedFetch } from "@/lib/api";

interface FeedbackItem {
  id: string;
  course_id: string;
  course_title: string;
  rating: number;
  comment: string;
  created_at: string;
}

export function EmployeeCourseFeedbackPage() {
  const { assignedCourses } = useEmployeeDashboard();
  const [feedbacks, setFeedbacks] = useState<FeedbackItem[]>([]);
  const [courseId, setCourseId] = useState("");
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [saving, setSaving] = useState(false);

  const loadFeedback = () => {
    authenticatedFetch("/api/v1/organizations/employee/feedback/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.results && setFeedbacks(d.results));
  };

  useEffect(() => {
    loadFeedback();
  }, []);

  useEffect(() => {
    if (!courseId && assignedCourses.length > 0) {
      setCourseId(assignedCourses[0].course_id);
    }
  }, [assignedCourses, courseId]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!courseId) return;
    setSaving(true);
    try {
      const res = await authenticatedFetch("/api/v1/organizations/employee/feedback/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ course_id: courseId, rating, comment: comment.trim() }),
      });
      if (res.ok) {
        setComment("");
        loadFeedback();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Course Feedback"
        description="Rate completed or active courses and share feedback with your organization."
        badge="My Activity"
      />

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="text-sm font-bold text-[#171717] dark:text-white">
          Submit Course Rating
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <select
            value={courseId}
            onChange={(e) => setCourseId(e.target.value)}
            className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
          >
            {assignedCourses.map((c) => (
              <option key={c.course_id} value={c.course_id}>
                {c.title}
              </option>
            ))}
          </select>
          <select
            value={rating}
            onChange={(e) => setRating(Number(e.target.value))}
            className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-3 text-xs font-medium dark:border-slate-700 dark:bg-slate-800"
          >
            {[5, 4, 3, 2, 1].map((r) => (
              <option key={r} value={r}>
                {r} Star{r > 1 ? "s" : ""}
              </option>
            ))}
          </select>
        </div>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          rows={3}
          placeholder="Share what you learned or how this course can be improved..."
          className="w-full rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs outline-none focus:border-[#6D28D9] dark:border-slate-700 dark:bg-slate-800"
        />
        <Button type="submit" size="sm" disabled={saving || !courseId}>
          Submit Feedback
        </Button>
      </form>

      <div className="space-y-3">
        {feedbacks.map((f) => (
          <div
            key={f.id}
            className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#171717] dark:text-white">
                {f.course_title}
              </p>
              <span className="flex items-center gap-1 text-xs font-bold text-amber-500">
                <Star className="size-3.5 fill-current" />
                {f.rating}/5
              </span>
            </div>
            {f.comment && (
              <p className="mt-1.5 text-xs text-[#334155] dark:text-slate-300">
                {f.comment}
              </p>
            )}
            <p className="mt-1.5 text-[11px] text-[#64748B]">Submitted {f.created_at}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
