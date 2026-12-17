import { useCallback, useEffect, useState } from "react";

import { getSampleCourseById } from "@/data/sampleData/sampleDataService";
import { ApiError } from "@/lib/api";
import { fetchCourseById, type CourseRecord } from "@/lib/courses-api";

export type CourseDetailLoadState = "loading" | "ready" | "unavailable" | "error";

export function useCourseDetail(courseId: string) {
  const [loadState, setLoadState] = useState<CourseDetailLoadState>(() =>
    courseId ? "loading" : "error"
  );
  const [course, setCourse] = useState<CourseRecord | null>(null);
  const [isSampleData, setIsSampleData] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    courseId ? null : "Missing course ID."
  );

  const applySuccess = useCallback((data: CourseRecord, sample = false) => {
    setCourse(data);
    setIsSampleData(sample);
    setErrorMessage(null);
    setLoadState("ready");
  }, []);

  const applyFailure = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 404) {
        const sample = getSampleCourseById(courseId);
        if (sample) {
          applySuccess(sample, true);
          return;
        }
      }
      setCourse(null);
      setIsSampleData(false);
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
        setLoadState(err.status === 404 ? "unavailable" : "error");
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to load course details."
        );
        setLoadState("unavailable");
      }
    },
    [courseId, applySuccess]
  );

  useEffect(() => {
    if (!courseId) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    fetchCourseById(courseId, controller.signal)
      .then((data) => {
        if (!cancelled && !controller.signal.aborted) {
          applySuccess(data);
        }
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!cancelled && !controller.signal.aborted) {
          applyFailure(err);
        }
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [courseId, applySuccess, applyFailure]);

  const reload = useCallback(async () => {
    if (!courseId) {
      setLoadState("error");
      setErrorMessage("Missing course ID.");
      return;
    }

    setLoadState("loading");
    setErrorMessage(null);

    try {
      const data = await fetchCourseById(courseId);
      applySuccess(data);
    } catch (err) {
      applyFailure(err);
    }
  }, [courseId, applySuccess, applyFailure]);

  return { loadState, course, isSampleData, errorMessage, reload };
}
