import { useEffect, useRef } from "react";
import { useEmployeeDashboard } from "@/hooks/useEmployeeDashboard";
import { authenticatedFetch } from "@/lib/api";

const HEARTBEAT_INTERVAL_MS = 30_000;

/**
 * Automatically tracks active learning time for authenticated organization employees
 * in the Course Player, pausing when the tab is hidden or the component unmounts.
 */
export function useEmployeeLearningTracker(courseId?: string, lessonId?: string) {
  const { isEmployee } = useEmployeeDashboard();
  const sessionIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!isEmployee || !courseId) return;

    let cancelled = false;

    const startSession = async () => {
      if (document.visibilityState !== "visible" || sessionIdRef.current) return;
      try {
        const res = await authenticatedFetch("/api/v1/organizations/employee/sessions/", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ course_id: courseId, lesson_id: lessonId ?? "" }),
        });
        if (res.ok && !cancelled) {
          const data = await res.json();
          sessionIdRef.current = data?.id ?? null;
        }
      } catch {
        // Ignore network errors so playback is never interrupted
      }
    };

    const endSession = async (action: "pause" | "end") => {
      const id = sessionIdRef.current;
      if (!id) return;
      sessionIdRef.current = null;
      try {
        await authenticatedFetch(`/api/v1/organizations/employee/sessions/${id}/`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action }),
        });
      } catch {
        // Ignore network errors
      }
    };

    void startSession();

    const interval = window.setInterval(() => {
      const id = sessionIdRef.current;
      if (!id || document.visibilityState !== "visible") return;
      void authenticatedFetch(`/api/v1/organizations/employee/sessions/${id}/`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "heartbeat" }),
      }).catch(() => {});
    }, HEARTBEAT_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        void endSession("pause");
      } else if (document.visibilityState === "visible") {
        void startSession();
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibility);
      void endSession("end");
    };
  }, [isEmployee, courseId, lessonId]);
}
