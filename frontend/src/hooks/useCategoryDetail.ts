import { useCallback, useEffect, useState } from "react";

import {
  isResourceDemoMode,
  markResourceBackendMode,
} from "@/data/demoPlatformStore";
import { getSampleCategoryById } from "@/data/sampleData/sampleDataService";
import { ApiError } from "@/lib/api";
import { fetchCategoryById, type CategoryRecord } from "@/lib/categories-api";

export type CategoryDetailLoadState =
  | "loading"
  | "ready"
  | "unavailable"
  | "error";

export function useCategoryDetail(categoryId: string) {
  const [loadState, setLoadState] = useState<CategoryDetailLoadState>(() =>
    categoryId ? "loading" : "error"
  );
  const [category, setCategory] = useState<CategoryRecord | null>(null);
  const [isSampleData, setIsSampleData] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(() =>
    categoryId ? null : "Missing category ID."
  );

  const applySuccess = useCallback((data: CategoryRecord, sample = false) => {
    setCategory(data);
    setIsSampleData(sample);
    setErrorMessage(null);
    setLoadState("ready");
  }, []);

  const applyFailure = useCallback(
    (err: unknown) => {
      if (err instanceof ApiError && err.status === 404) {
        markResourceBackendMode("categories", "demo");
        const sample = getSampleCategoryById(categoryId);
        if (sample) {
          applySuccess(sample, true);
          return;
        }
      }
      setCategory(null);
      setIsSampleData(false);
      if (err instanceof ApiError) {
        setErrorMessage(err.message);
        setLoadState(err.status === 404 ? "unavailable" : "error");
      } else {
        setErrorMessage(
          err instanceof Error ? err.message : "Failed to load category details."
        );
        setLoadState("unavailable");
      }
    },
    [categoryId, applySuccess]
  );

  useEffect(() => {
    if (!categoryId) {
      return;
    }

    const controller = new AbortController();
    let cancelled = false;

    if (isResourceDemoMode("categories")) {
      const sample = getSampleCategoryById(categoryId);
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

    fetchCategoryById(categoryId, controller.signal)
      .then((data) => {
        if (!cancelled && !controller.signal.aborted) {
          markResourceBackendMode("categories", "live");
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
  }, [categoryId, applySuccess, applyFailure]);

  const reload = useCallback(async () => {
    if (!categoryId) {
      setLoadState("error");
      setErrorMessage("Missing category ID.");
      return;
    }

    setLoadState("loading");
    setErrorMessage(null);

    try {
      const data = await fetchCategoryById(categoryId);
      applySuccess(data);
    } catch (err) {
      applyFailure(err);
    }
  }, [categoryId, applySuccess, applyFailure]);

  return { loadState, category, isSampleData, errorMessage, reload };
}
