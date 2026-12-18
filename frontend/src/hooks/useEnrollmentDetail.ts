import { useCallback, useEffect, useState } from "react";

import {
  isResourceDemoMode,
  markResourceBackendMode,
} from "@/data/demoPlatformStore";
import { getSampleEnrollmentById } from "@/data/sampleData/sampleDataService";
import { ApiError } from "@/lib/api";
import { type EnrollmentRecord, fetchEnrollmentById } from "@/lib/enrollments-api";

export type EnrollmentDetailLoadState =
  | "loading"
  | "ready"
  | "unavailable"
  | "error";

export interface UseEnrollmentDetailResult {
  enrollment: EnrollmentRecord | null;
  setEnrollment: (record: EnrollmentRecord | null) => void;
  isSampleData: boolean;
  loadState: EnrollmentDetailLoadState;
  errorMessage: string | null;
  reload: () => void;
}

export function useEnrollmentDetail(
  enrollmentId: string | undefined
): UseEnrollmentDetailResult {
  const [enrollment, setEnrollment] = useState<EnrollmentRecord | null>(null);
  const [isSampleData, setIsSampleData] = useState(false);
  const [loadState, setLoadState] = useState<EnrollmentDetailLoadState>(
    enrollmentId ? "loading" : "error"
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(
    enrollmentId ? null : "Missing enrollment identifier."
  );
  const [reloadNonce, setReloadNonce] = useState(0);

  useEffect(() => {
    if (!enrollmentId) {
      return;
    }

    const controller = new AbortController();

    if (isResourceDemoMode("enrollments")) {
      const sample = getSampleEnrollmentById(enrollmentId);
      if (sample) {
        void Promise.resolve(sample).then((rec) => {
          if (!controller.signal.aborted) {
            setEnrollment(rec);
            setIsSampleData(true);
            setLoadState("ready");
            setErrorMessage(null);
          }
        });
        return () => {
          controller.abort();
        };
      }
    }

    fetchEnrollmentById(enrollmentId, controller.signal)
      .then((record) => {
        if (controller.signal.aborted) {
          return;
        }
        markResourceBackendMode("enrollments", "live");
        setEnrollment(record);
        setIsSampleData(false);
        setLoadState("ready");
        setErrorMessage(null);
      })
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          markResourceBackendMode("enrollments", "demo");
          const sample = getSampleEnrollmentById(enrollmentId);
          if (sample) {
            setEnrollment(sample);
            setIsSampleData(true);
            setLoadState("ready");
            setErrorMessage(null);
            return;
          }
          setIsSampleData(false);
          setLoadState("unavailable");
          setErrorMessage(
            error.message ||
              "Enrollment details endpoint returned 404 or enrollment was not found."
          );
          return;
        }
        setIsSampleData(false);
        setLoadState("error");
        setErrorMessage(
          error instanceof Error ? error.message : "Failed to load enrollment details."
        );
      });

    return () => {
      controller.abort();
    };
  }, [enrollmentId, reloadNonce]);

  const reload = useCallback(() => {
    if (!enrollmentId) {
      return;
    }
    if (isResourceDemoMode("enrollments")) {
      const sample = getSampleEnrollmentById(enrollmentId);
      if (sample) {
        setEnrollment(sample);
        setIsSampleData(true);
        setLoadState("ready");
        setErrorMessage(null);
        return;
      }
    }
    setLoadState("loading");
    setErrorMessage(null);
    setReloadNonce((n) => n + 1);
  }, [enrollmentId]);

  return {
    enrollment,
    setEnrollment,
    isSampleData,
    loadState,
    errorMessage,
    reload,
  };
}
