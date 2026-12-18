import { useCallback, useEffect, useState } from "react";

import {
  isResourceDemoMode,
  markResourceBackendMode,
} from "@/data/demoPlatformStore";
import { getSampleModuleById } from "@/data/sampleData/sampleDataService";
import { ApiError } from "@/lib/api";
import { fetchModuleById, type CourseModuleRecord } from "@/lib/modules-api";

export type ModuleDetailLoadState =
  | "loading"
  | "ready"
  | "unavailable"
  | "error";

export function useModuleDetail(moduleId: string) {
  const [loadState, setLoadState] = useState<ModuleDetailLoadState>(() =>
    moduleId ? "loading" : "error"
  );
  const [moduleRecord, setModuleRecord] = useState<CourseModuleRecord | null>(
    null
  );
  const [isSampleData, setIsSampleData] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    moduleId ? null : "Missing module ID."
  );

  const applySuccess = useCallback((data: CourseModuleRecord, sample = false) => {
    setModuleRecord(data);
    setIsSampleData(sample);
    setErrorMessage(null);
    setLoadState("ready");
  }, []);

  const applyFailure = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 404) {
        markResourceBackendMode("modules", "demo");
        const sample = getSampleModuleById(moduleId);
        if (sample) {
          applySuccess(sample, true);
          return;
        }
      }
      setModuleRecord(null);
      setIsSampleData(false);
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
        setLoadState(err.status === 404 ? "unavailable" : "error");
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to load module details."
        );
        setLoadState("unavailable");
      }
    },
    [moduleId, applySuccess]
  );

  useEffect(() => {
    if (!moduleId) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    if (isResourceDemoMode("modules")) {
      const sample = getSampleModuleById(moduleId);
      if (sample) {
        void Promise.resolve(sample).then((rec) => {
          if (!cancelled && !controller.signal.aborted) {
            applySuccess(rec, true);
          }
        });
        return () => {
          cancelled = true;
          controller.abort();
        };
      }
    }

    fetchModuleById(moduleId, controller.signal)
      .then((data) => {
        if (!cancelled && !controller.signal.aborted) {
          markResourceBackendMode("modules", "live");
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
  }, [moduleId, applySuccess, applyFailure]);

  const reload = useCallback(async () => {
    if (!moduleId) {
      setLoadState("error");
      setErrorMessage("Missing module ID.");
      return;
    }

    setLoadState("loading");
    setErrorMessage(null);

    try {
      const data = await fetchModuleById(moduleId);
      applySuccess(data);
    } catch (err) {
      applyFailure(err);
    }
  }, [moduleId, applySuccess, applyFailure]);

  return { loadState, moduleRecord, isSampleData, errorMessage, reload };
}
