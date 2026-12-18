import { useCallback, useEffect, useState } from "react";

import {
  isResourceDemoMode,
  markResourceBackendMode,
} from "@/data/demoPlatformStore";
import { getSampleLearnerById } from "@/data/sampleData/sampleDataService";
import { ApiError } from "@/lib/api";
import {
  fetchLearnerById,
  fetchLearnerEnrollments,
  type LearnerEnrollmentItem,
  type LearnerRecord,
} from "@/lib/learners-api";

export type LearnerDetailLoadState =
  | "loading"
  | "ready"
  | "unavailable"
  | "error";

export type EnrollmentsLoadState = "idle" | "loading" | "ready" | "unavailable";

export function useLearnerDetail(learnerId: string) {
  const [loadState, setLoadState] = useState<LearnerDetailLoadState>(() =>
    learnerId ? "loading" : "error"
  );
  const [learner, setLearner] = useState<LearnerRecord | null>(null);
  const [isSampleData, setIsSampleData] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    learnerId ? null : "Missing learner ID."
  );

  const [enrollmentsState, setEnrollmentsState] =
    useState<EnrollmentsLoadState>("idle");
  const [enrollments, setEnrollments] = useState<LearnerEnrollmentItem[]>([]);
  const [enrollmentsError, setEnrollmentsError] = useState<string | null>(null);

  const resolveWithEnrollments = useCallback(
    async (data: LearnerRecord, signal?: AbortSignal, sample = false) => {
      setLearner(data);
      setIsSampleData(sample);
      setErrorMessage(null);
      setLoadState("ready");

      if (data.enrollments !== null) {
        setEnrollments(data.enrollments);
        setEnrollmentsError(null);
        setEnrollmentsState("ready");
        return;
      }

      setEnrollmentsState("loading");
      setEnrollmentsError(null);
      try {
        const list = await fetchLearnerEnrollments(data.id, signal);
        if (!signal?.aborted) {
          setEnrollments(list);
          setEnrollmentsState("ready");
        }
      } catch (err) {
        if (err instanceof DOMException && err.name === "AbortError") {
          return;
        }
        if (!signal?.aborted) {
          setEnrollments([]);
          setEnrollmentsError(
            err instanceof Error
              ? err.message
              : "Enrollment history is unavailable."
          );
          setEnrollmentsState("unavailable");
        }
      }
    },
    []
  );

  const applyFailure = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 404) {
        markResourceBackendMode("learners", "demo");
        const sample = getSampleLearnerById(learnerId);
        if (sample) {
          void resolveWithEnrollments(sample, undefined, true);
          return;
        }
      }
      setLearner(null);
      setIsSampleData(false);
      setEnrollments([]);
      setEnrollmentsState("idle");
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
        setLoadState(err.status === 404 ? "unavailable" : "error");
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to load learner details."
        );
        setLoadState("unavailable");
      }
    },
    [learnerId, resolveWithEnrollments]
  );

  useEffect(() => {
    if (!learnerId) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    if (isResourceDemoMode("learners")) {
      const sample = getSampleLearnerById(learnerId);
      if (sample) {
        void Promise.resolve(sample).then((rec) => {
          if (!cancelled && !controller.signal.aborted) {
            void resolveWithEnrollments(rec, controller.signal, true);
          }
        });
        return () => {
          cancelled = true;
          controller.abort();
        };
      }
    }

    fetchLearnerById(learnerId, controller.signal)
      .then((data) => {
        if (!cancelled && !controller.signal.aborted) {
          markResourceBackendMode("learners", "live");
          return resolveWithEnrollments(data, controller.signal);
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
  }, [learnerId, resolveWithEnrollments, applyFailure]);

  const reload = useCallback(async () => {
    if (!learnerId) {
      setLoadState("error");
      setErrorMessage("Missing learner ID.");
      return;
    }

    if (isResourceDemoMode("learners")) {
      const sample = getSampleLearnerById(learnerId);
      if (sample) {
        await resolveWithEnrollments(sample, undefined, true);
        return;
      }
    }

    setLoadState("loading");
    setErrorMessage(null);

    try {
      const data = await fetchLearnerById(learnerId);
      await resolveWithEnrollments(data);
    } catch (err) {
      applyFailure(err);
    }
  }, [learnerId, resolveWithEnrollments, applyFailure]);

  return {
    loadState,
    learner,
    isSampleData,
    errorMessage,
    enrollmentsState,
    enrollments,
    enrollmentsError,
    reload,
  };
}
