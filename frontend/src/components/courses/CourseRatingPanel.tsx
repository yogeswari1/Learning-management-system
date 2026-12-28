import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import {
  fetchCourseReviews,
  createCourseReview,
  updateCourseReview,
  deleteCourseReview,
  type CourseReviewSummary,
} from "@/lib/subscriptions-api";

function ReviewStars({ value }: { value: number }) {
  return (
    <span
      className="text-xl text-amber-600"
      aria-label={`${value} out of 5`}
    >
      {"★".repeat(Math.floor(value))}
      {value % 1 ? "◐" : ""}
      {"☆".repeat(5 - Math.ceil(value))}
    </span>
  );
}

export function CourseRatingPanel({
  courseId,
  editable = false,
}: {
  courseId: string;
  editable?: boolean;
}) {
  const [summary, setSummary] =
    useState<CourseReviewSummary | null>(null);

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState(1);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let alive = true;

    setLoading(true);
    setError("");

    fetchCourseReviews(courseId)
      .then((data) => {
        if (alive) {
          setSummary(data);
        }
      })
      .catch((err) => {
        if (alive) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load reviews."
          );
        }
      })
      .finally(() => {
        if (alive) {
          setLoading(false);
        }
      });

    return () => {
      alive = false;
    };
  }, [courseId, reload]);

  const mine =
    summary?.my_review ??
    summary?.results.find((r) => r.is_mine);

  function start() {
    setRating(mine?.rating ?? 0);
    setComment(mine?.comment ?? "");
    setStep(1);
    setError("");
    setOpen(true);
  }

  async function save() {
    if (!rating) return;

    setBusy(true);
    setError("");

    try {
      if (mine) {
        await updateCourseReview(
          courseId,
          mine.id,
          rating,
          comment
        );
      } else {
        await createCourseReview(
          courseId,
          rating,
          comment
        );
      }

      setOpen(false);
      setReload((n) => n + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save review."
      );
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (
      !mine ||
      !window.confirm("Delete your rating and review?")
    ) {
      return;
    }

    setBusy(true);
    setError("");

    try {
      await deleteCourseReview(courseId, mine.id);

      setOpen(false);
      setReload((n) => n + 1);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to delete review."
      );
    } finally {
      setBusy(false);
    }
  }

  const writtenReviews =
    summary?.results.filter(
      (review) => review.comment?.trim()
    ) ?? [];

  return (
    <section className="space-y-5 rounded-lg border bg-white p-5">

      {/* Section heading */}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold">
          {editable
            ? "Ratings and reviews"
            : "Student feedback"}
        </h2>

        {editable && (
          <Button
            id="leave-rating-trigger"
            variant="outline"
            onClick={start}
          >
            {mine ? "Edit rating" : "Leave a rating"}
          </Button>
        )}
      </div>

      {/* Loading state */}

      {loading && (
        <p className="text-sm text-slate-500">
          Loading reviews...
        </p>
      )}

      {/* Error state */}

      {error && !open && (
        <p role="alert" className="text-red-700">
          {error}
        </p>
      )}

      {/* Rating summary */}

      {summary && (
        <>
          <div className="flex flex-col gap-6 sm:flex-row sm:items-center">

            {/* Average rating */}

            <div className="flex min-w-[125px] flex-col items-center gap-1">

              <strong className="text-4xl font-bold text-amber-700">
                {summary.average_rating?.toFixed(1) ?? "—"}
              </strong>

              {summary.reviews_count > 0 ? (
                <ReviewStars
                  value={summary.average_rating ?? 0}
                />
              ) : (
                <span className="text-xl text-amber-600">
                  ☆☆☆☆☆
                </span>
              )}

              <p className="text-sm text-slate-500">
                {summary.reviews_count} ratings
              </p>
            </div>

            {/* Rating distribution */}

            <div className="flex-1 space-y-2">

              {[5, 4, 3, 2, 1].map((n) => {

                const count =
                  (summary.distribution[n.toFixed(1)] ?? 0) +
                  (summary.distribution[(n + 0.5).toFixed(1)] ?? 0);

                const pct = summary.reviews_count
                  ? Math.round(
                      (count / summary.reviews_count) * 100
                    )
                  : 0;

                return (
                  <div
                    key={n}
                    className="flex items-center gap-2 text-sm"
                  >
                    <span className="w-7 text-amber-600">
                      {n}★
                    </span>

                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">

                      <div
                        className="h-full rounded-full bg-amber-500"
                        style={{ width: `${pct}%` }}
                      />

                    </div>

                    <span className="w-10 text-right text-slate-500">
                      {pct}%
                    </span>
                  </div>
                );
              })}

            </div>
          </div>

          {/* Empty reviews state */}

          {writtenReviews.length === 0 && (
            <div className="rounded-lg border border-dashed py-8 text-center">

              <p className="font-semibold text-slate-700">
                {summary.reviews_count === 0
                  ? "No reviews yet"
                  : "No written reviews yet"}
              </p>

              <p className="mt-1 text-sm text-slate-500">
                {summary.reviews_count === 0
                  ? "Be the first to share your learning experience."
                  : "Learners haven't added written feedback yet."}
              </p>

            </div>
          )}

          {/* Individual reviews */}

          {writtenReviews.map((review) => (
            <article
              key={review.id}
              className="space-y-2 border-t pt-4"
            >

              <div className="flex justify-between gap-3">

                <strong>
                  {review.reviewer_name}
                </strong>

                <time className="text-sm text-slate-500">
                  {new Date(
                    review.updated_at
                  ).toLocaleDateString()}
                </time>

              </div>

              <ReviewStars value={review.rating} />

              <p className="whitespace-pre-wrap text-slate-700">
                {review.comment}
              </p>

            </article>
          ))}

          {summary.reviews_count >
            summary.results.length && (
            <p className="text-sm text-slate-500">
              Showing the latest{" "}
              {summary.results.length} ratings.
            </p>
          )}
        </>
      )}

      {/* Rating popup */}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Course rating"
          onKeyDown={(e) => {
            if (e.key === "Escape" && !busy) {
              setOpen(false);
            }
          }}
        >

          <div className="w-full max-w-lg space-y-5 rounded-xl bg-white p-6 shadow-xl">

            <div className="flex justify-between">

              <h2 className="text-xl font-bold">
                {step === 1
                  ? "How would you rate this course?"
                  : "Tell us about your experience"}
              </h2>

              <button
                aria-label="Close"
                onClick={() => setOpen(false)}
                disabled={busy}
              >
                ✕
              </button>

            </div>

            {step === 1 ? (
              <>

                <p>Select a rating</p>

                <div className="grid grid-cols-3 gap-2 sm:grid-cols-5">

                  {Array.from(
                    { length: 9 },
                    (_, i) => (i + 2) / 2
                  ).map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-pressed={rating === n}
                      onClick={() => setRating(n)}
                      className={cn(
                        "rounded border p-2",
                        rating === n &&
                          "border-purple-700 bg-purple-50"
                      )}
                    >
                      <span className="text-amber-600">
                        {n} ★
                      </span>
                    </button>
                  ))}

                </div>

                <Button
                  className="w-full"
                  disabled={!rating}
                  onClick={() => setStep(2)}
                >
                  Next
                </Button>

              </>
            ) : (
              <>

                <textarea
                  className="min-h-32 w-full rounded border p-3"
                  maxLength={5000}
                  value={comment}
                  onChange={(e) =>
                    setComment(e.target.value)
                  }
                  placeholder="Share your learning experience (optional)"
                />

                <div className="flex justify-between">

                  <Button
                    variant="outline"
                    onClick={() => setStep(1)}
                  >
                    Back
                  </Button>

                  <Button
                    disabled={busy}
                    onClick={save}
                  >
                    {busy ? "Saving..." : "Save and Exit"}
                  </Button>

                </div>

              </>
            )}

            {error && (
              <p
                role="alert"
                className="text-red-700"
              >
                {error}
              </p>
            )}

            {mine && (
              <button
                className="text-sm text-red-700 underline"
                disabled={busy}
                onClick={remove}
              >
                Delete rating
              </button>
            )}

            <button
              className="w-full text-sm underline"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Ask me later
            </button>

          </div>
        </div>
      )}

    </section>
  );
}