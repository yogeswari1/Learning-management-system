import { useCallback, useMemo, type ReactNode } from "react";

import {
  LearnerDemoContext,
  type LearnerDemoContextValue,
  type LearnerDemoKpis,
} from "@/context/useLearnerDemo";
import {
  DEMO_LEARNER_EMAIL,
  DEMO_LEARNER_ID,
  addDemoCartCourse,
  clearDemoCart,
  createDemoEnrollment,
  markAllDemoNotificationsRead,
  markDemoNotificationRead,
  removeDemoCartCourse,
  removeDemoWishlist,
  resetDemoPlatformStore,
  submitDemoLearnerAssessmentAttempt,
  toggleDemoLearnerModuleComplete,
  toggleDemoWishlist,
  updateDemoLearnerPreferences,
  useDemoPlatformStore,
} from "@/data/demoPlatformStore";
import {
  buildModulesForCourse,
  computeEnrollmentStats,
  DEMO_WEEKLY_LEARNING_HOURS,
  INITIAL_LEARNER_PURCHASES,
  type LearnerDemoCertificate,
  type LearnerDemoEnrollment,
  type LearnerProfilePreferences,
} from "@/data/learnerDemoData";

/** Interactive client-side demo state container backed by centralized demoPlatformStore. */
export function LearnerDemoProvider({ children }: { children: ReactNode }) {
  const store = useDemoPlatformStore();

  const enrollments = useMemo<LearnerDemoEnrollment[]>(() => {
    const courseById = new Map(store.courses.map((c) => [c.id, c]));

    return store.enrollments
      .filter(
        (enr) =>
          (enr.learner_id === DEMO_LEARNER_ID ||
            enr.learner_email.toLowerCase() === DEMO_LEARNER_EMAIL) &&
          enr.status !== "cancelled"
      )
      .map((enr) => {
        const storedModules = store.learnerEnrollmentModules[enr.course_id];
        if (storedModules && storedModules.length > 0) {
          return {
            courseId: enr.course_id,
            enrolledAt: enr.enrolled_at.slice(0, 10),
            lastAccessedLabel:
              store.learnerEnrollmentAccessed[enr.course_id] ??
              "Enrolled via HRX Portal",
            modules: storedModules,
          };
        }

        const adminModules = store.modules
          .filter((m) => m.course_id === enr.course_id && m.status === "published")
          .sort((a, b) => a.order_index - b.order_index);

        const derivedModules =
          adminModules.length > 0
            ? adminModules.map((m, idx) => ({
                id: m.id,
                title: m.title,
                durationLabel: `${Math.max(
                  5,
                  Math.round((m.media_items[0]?.duration_seconds ?? 1800) / 60)
                )}m`,
                completed:
                  enr.status === "completed" ||
                  (enr.progress_percent > 0 &&
                    idx < Math.round((enr.progress_percent / 100) * adminModules.length)),
              }))
            : buildModulesForCourse(
                courseById.get(enr.course_id)?.title ?? enr.course_title,
                enr.status === "completed" ? 5 : 0
              );

        return {
          courseId: enr.course_id,
          enrolledAt: enr.enrolled_at.slice(0, 10),
          lastAccessedLabel:
            store.learnerEnrollmentAccessed[enr.course_id] ??
            "Enrolled via HRX Portal",
          modules: derivedModules,
        };
      });
  }, [
    store.courses,
    store.enrollments,
    store.learnerEnrollmentAccessed,
    store.learnerEnrollmentModules,
    store.modules,
  ]);

  const certificates = useMemo<LearnerDemoCertificate[]>(() => {
    const courseByTitle = new Map(
      store.courses.map((c) => [c.title.toLowerCase(), c])
    );

    return store.certificates
      .filter(
        (c) =>
          c.learner_email.toLowerCase() === DEMO_LEARNER_EMAIL ||
          c.id.startsWith("cert-demo-")
      )
      .filter((c) => c.learner_email.toLowerCase() === DEMO_LEARNER_EMAIL)
      .map((c) => {
        const matchedCourse = courseByTitle.get(c.course_title.toLowerCase());
        const statusLabel: LearnerDemoCertificate["status"] =
          c.status === "revoked"
            ? "Revoked"
            : c.status === "expired"
              ? "Expired"
              : c.certificate_code === "HRX-CERT-2026-PY-8841"
                ? "Verified"
                : "Issued";

        return {
          id: c.id,
          certificateCode: c.certificate_code,
          courseId: c.course_id ?? matchedCourse?.id ?? "",
          courseTitle: c.course_title,
          category: c.category ?? matchedCourse?.category ?? "General",
          issuedAt: c.issued_at.slice(0, 10),
          scorePct: c.score_pct ?? 100,
          status: statusLabel,
        };
      });
  }, [store.certificates, store.courses]);

  const wishlistIds = useMemo(() => {
    const publishedIds = new Set(
      store.courses.filter((c) => c.status === "published").map((c) => c.id)
    );
    return store.learnerWishlistIds.filter((id) => publishedIds.has(id));
  }, [store.courses, store.learnerWishlistIds]);

  const cartIds = useMemo(() => {
    const publishedIds = new Set(
      store.courses.filter((c) => c.status === "published").map((c) => c.id)
    );
    const activeEnrolledIds = new Set(enrollments.map((e) => e.courseId));
    return (store.learnerCartIds ?? []).filter(
      (id) => publishedIds.has(id) && !activeEnrolledIds.has(id)
    );
  }, [enrollments, store.courses, store.learnerCartIds]);

  const assessments = store.learnerAssessments;
  const notifications = store.learnerNotifications;
  const preferences: LearnerProfilePreferences = store.learnerPreferences;
  const purchases = INITIAL_LEARNER_PURCHASES;

  const enrollCourse = useCallback((courseId: string) => {
    try {
      createDemoEnrollment(
        { learnerId: DEMO_LEARNER_ID, courseId },
        DEMO_LEARNER_EMAIL,
        "Learner"
      );
    } catch {
      // Non-published / ineligible demo enrollment safely ignored
    }
  }, []);

  const toggleWishlist = useCallback((courseId: string) => {
    toggleDemoWishlist(courseId);
  }, []);

  const removeFromWishlist = useCallback((courseId: string) => {
    removeDemoWishlist(courseId);
  }, []);

  const addToCart = useCallback((courseId: string) => {
    return addDemoCartCourse(courseId);
  }, []);

  const removeFromCart = useCallback((courseId: string) => {
    removeDemoCartCourse(courseId);
  }, []);

  const clearCart = useCallback(() => {
    clearDemoCart();
  }, []);

  const toggleModuleComplete = useCallback(
    (courseId: string, moduleId: string) => {
      toggleDemoLearnerModuleComplete(courseId, moduleId);
    },
    []
  );

  const submitAssessmentAttempt = useCallback(
    (assessmentId: string, selectedAnswers: Record<string, number>) => {
      submitDemoLearnerAssessmentAttempt(assessmentId, selectedAnswers);
    },
    []
  );

  const markNotificationRead = useCallback((notificationId: string) => {
    markDemoNotificationRead(notificationId);
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    markAllDemoNotificationsRead();
  }, []);

  const updatePreferences = useCallback(
    (patch: Partial<LearnerProfilePreferences>) => {
      updateDemoLearnerPreferences(patch);
    },
    []
  );

  const resetDemoState = useCallback(() => {
    resetDemoPlatformStore();
  }, []);

  const kpis = useMemo<LearnerDemoKpis>(() => {
    let inProgressCourses = 0;
    let completedCourses = 0;
    let completedModulesTotal = 0;

    enrollments.forEach((item) => {
      const stats = computeEnrollmentStats(item);
      completedModulesTotal += stats.completedModules;
      if (stats.status === "completed") completedCourses += 1;
      else if (stats.status === "in_progress") inProgressCourses += 1;
    });

    const weeklySum = DEMO_WEEKLY_LEARNING_HOURS.reduce(
      (sum, d) => sum + d.hours,
      0
    );
    const extraModules = Math.max(0, completedModulesTotal - 11);
    const learningHours = Math.round((weeklySum + extraModules * 0.6) * 10) / 10;

    const allAttempts = assessments.flatMap((a) => a.attempts);
    const averageAssessmentScore =
      allAttempts.length > 0
        ? Math.round(
            allAttempts.reduce((sum, a) => sum + a.scorePct, 0) /
              allAttempts.length
          )
        : null;

    const activeCertsCount = certificates.filter(
      (c) => c.status === "Issued" || c.status === "Verified"
    ).length;

    return {
      enrolledCourses: enrollments.length,
      inProgressCourses,
      completedCourses,
      learningHours,
      averageAssessmentScore,
      certificatesEarned: activeCertsCount,
    };
  }, [enrollments, assessments, certificates]);

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const value = useMemo<LearnerDemoContextValue>(
    () => ({
      enrollments,
      wishlistIds,
      cartIds,
      assessments,
      certificates,
      purchases,
      notifications,
      preferences,
      kpis,
      unreadNotificationsCount,
      enrollCourse,
      toggleWishlist,
      removeFromWishlist,
      addToCart,
      removeFromCart,
      clearCart,
      toggleModuleComplete,
      submitAssessmentAttempt,
      markNotificationRead,
      markAllNotificationsRead,
      updatePreferences,
      resetDemoState,
    }),
    [
      enrollments,
      wishlistIds,
      cartIds,
      assessments,
      certificates,
      purchases,
      notifications,
      preferences,
      kpis,
      unreadNotificationsCount,
      enrollCourse,
      toggleWishlist,
      removeFromWishlist,
      addToCart,
      removeFromCart,
      clearCart,
      toggleModuleComplete,
      submitAssessmentAttempt,
      markNotificationRead,
      markAllNotificationsRead,
      updatePreferences,
      resetDemoState,
    ]
  );

  return (
    <LearnerDemoContext.Provider value={value}>
      {children}
    </LearnerDemoContext.Provider>
  );
}
