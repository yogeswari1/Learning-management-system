import { useCallback, useMemo, useState, type ReactNode } from "react";

import {
  LearnerDemoContext,
  type LearnerDemoContextValue,
  type LearnerDemoKpis,
} from "@/context/useLearnerDemo";
import {
  buildModulesForCourse,
  computeEnrollmentStats,
  DEMO_WEEKLY_LEARNING_HOURS,
  getCourseMetaById,
  INITIAL_LEARNER_ASSESSMENTS,
  INITIAL_LEARNER_CERTIFICATES,
  INITIAL_LEARNER_ENROLLMENTS,
  INITIAL_LEARNER_NOTIFICATIONS,
  INITIAL_LEARNER_PREFERENCES,
  INITIAL_LEARNER_PURCHASES,
  INITIAL_WISHLIST_IDS,
  type LearnerDemoAssessment,
  type LearnerDemoCertificate,
  type LearnerDemoEnrollment,
  type LearnerDemoNotification,
  type LearnerDemoPurchase,
  type LearnerProfilePreferences,
} from "@/data/learnerDemoData";

/** Interactive client-side demo state container strictly scoped to Learner Portal preview mode. */
export function LearnerDemoProvider({ children }: { children: ReactNode }) {
  const [enrollments, setEnrollments] = useState<LearnerDemoEnrollment[]>(
    () => INITIAL_LEARNER_ENROLLMENTS.map((e) => ({ ...e, modules: [...e.modules] }))
  );
  const [wishlistIds, setWishlistIds] = useState<string[]>(
    () => [...INITIAL_WISHLIST_IDS]
  );
  const [assessments, setAssessments] = useState<LearnerDemoAssessment[]>(
    () =>
      INITIAL_LEARNER_ASSESSMENTS.map((a) => ({
        ...a,
        questions: [...a.questions],
        attempts: [...a.attempts],
      }))
  );
  const [certificates, setCertificates] = useState<LearnerDemoCertificate[]>(
    () => [...INITIAL_LEARNER_CERTIFICATES]
  );
  const [purchases, setPurchases] = useState<LearnerDemoPurchase[]>(
    () => [...INITIAL_LEARNER_PURCHASES]
  );
  const [notifications, setNotifications] = useState<LearnerDemoNotification[]>(
    () => [...INITIAL_LEARNER_NOTIFICATIONS]
  );
  const [preferences, setPreferences] = useState<LearnerProfilePreferences>(
    () => ({ ...INITIAL_LEARNER_PREFERENCES })
  );

  const enrollCourse = useCallback((courseId: string) => {
    const course = getCourseMetaById(courseId);
    if (!course) return;

    setEnrollments((prev) => {
      if (prev.some((item) => item.courseId === courseId)) {
        return prev;
      }
      const next: LearnerDemoEnrollment = {
        courseId,
        enrolledAt: new Date().toISOString().slice(0, 10),
        lastAccessedLabel: "Enrolled just now",
        modules: buildModulesForCourse(course.title, 0),
      };
      return [next, ...prev];
    });

    setWishlistIds((prev) => prev.filter((id) => id !== courseId));

    setPurchases((prev) => {
      if (prev.some((item) => item.courseId === courseId)) {
        return prev;
      }
      const orderNum = `ORD-2026-${Math.floor(2000 + prev.length * 37)}`;
      return [
        {
          id: `pur-${courseId}`,
          orderNumber: orderNum,
          courseId,
          courseTitle: course.title,
          purchasedAt: new Date().toISOString().slice(0, 10),
          amount: course.price,
          currency: course.currency ?? "USD",
          paymentMethod: course.price === 0 ? "Free Demo Track" : "Demo Corporate Wallet",
          status: "Paid",
        },
        ...prev,
      ];
    });

    setNotifications((prev) => [
      {
        id: `notif-enroll-${courseId}-${Date.now()}`,
        title: `Enrolled: ${course.title}`,
        message: "Added to My Learning workspace in Demo Mode.",
        category: "Course",
        timeLabel: "Just now",
        read: false,
        actionPath: "/learn/my-learning",
      },
      ...prev,
    ]);
  }, []);

  const toggleWishlist = useCallback((courseId: string) => {
    setWishlistIds((prev) =>
      prev.includes(courseId)
        ? prev.filter((id) => id !== courseId)
        : [courseId, ...prev]
    );
  }, []);

  const removeFromWishlist = useCallback((courseId: string) => {
    setWishlistIds((prev) => prev.filter((id) => id !== courseId));
  }, []);

  const toggleModuleComplete = useCallback(
    (courseId: string, moduleId: string) => {
      setEnrollments((prev) =>
        prev.map((item) => {
          if (item.courseId !== courseId) return item;
          const nextModules = item.modules.map((mod) =>
            mod.id === moduleId ? { ...mod, completed: !mod.completed } : mod
          );
          const allDone =
            nextModules.length > 0 && nextModules.every((m) => m.completed);
          if (allDone) {
            const course = getCourseMetaById(courseId);
            if (course) {
              setCertificates((certPrev) => {
                if (certPrev.some((c) => c.courseId === courseId)) {
                  return certPrev;
                }
                return [
                  {
                    id: `cert-${courseId}`,
                    certificateCode: `HRX-CERT-2026-${courseId.slice(-4).toUpperCase()}`,
                    courseId,
                    courseTitle: course.title,
                    category: course.category,
                    issuedAt: new Date().toISOString().slice(0, 10),
                    scorePct: 100,
                    status: "Issued",
                  },
                  ...certPrev,
                ];
              });
            }
          }
          return {
            ...item,
            lastAccessedLabel: "Updated just now",
            modules: nextModules,
          };
        })
      );
    },
    []
  );

  const submitAssessmentAttempt = useCallback(
    (assessmentId: string, selectedAnswers: Record<string, number>) => {
      setAssessments((prev) =>
        prev.map((asm) => {
          if (asm.id !== assessmentId) return asm;
          const totalQuestions = asm.questions.length;
          const correctCount = asm.questions.reduce((acc, q) => {
            return selectedAnswers[q.id] === q.correctIndex ? acc + 1 : acc;
          }, 0);
          const scorePct =
            totalQuestions > 0
              ? Math.round((correctCount / totalQuestions) * 100)
              : 0;
          const passed = scorePct >= asm.passingScorePct;
          const attempt = {
            id: `att-${assessmentId}-${Date.now()}`,
            submittedAt: new Date().toISOString().slice(0, 16).replace("T", " "),
            scorePct,
            correctCount,
            totalQuestions,
            passed,
            selectedAnswers,
          };
          return {
            ...asm,
            status: passed ? "completed" : asm.status,
            attempts: [attempt, ...asm.attempts],
          };
        })
      );
    },
    []
  );

  const markNotificationRead = useCallback((notificationId: string) => {
    setNotifications((prev) =>
      prev.map((item) =>
        item.id === notificationId ? { ...item, read: true } : item
      )
    );
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })));
  }, []);

  const updatePreferences = useCallback(
    (patch: Partial<LearnerProfilePreferences>) => {
      setPreferences((prev) => ({ ...prev, ...patch }));
    },
    []
  );

  const resetDemoState = useCallback(() => {
    setEnrollments(
      INITIAL_LEARNER_ENROLLMENTS.map((e) => ({
        ...e,
        modules: [...e.modules],
      }))
    );
    setWishlistIds([...INITIAL_WISHLIST_IDS]);
    setAssessments(
      INITIAL_LEARNER_ASSESSMENTS.map((a) => ({
        ...a,
        questions: [...a.questions],
        attempts: [...a.attempts],
      }))
    );
    setCertificates([...INITIAL_LEARNER_CERTIFICATES]);
    setPurchases([...INITIAL_LEARNER_PURCHASES]);
    setNotifications([...INITIAL_LEARNER_NOTIFICATIONS]);
    setPreferences({ ...INITIAL_LEARNER_PREFERENCES });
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

    return {
      enrolledCourses: enrollments.length,
      inProgressCourses,
      completedCourses,
      learningHours,
      averageAssessmentScore,
      certificatesEarned: certificates.length,
    };
  }, [enrollments, assessments, certificates]);

  const unreadNotificationsCount = notifications.filter((n) => !n.read).length;

  const value = useMemo<LearnerDemoContextValue>(
    () => ({
      enrollments,
      wishlistIds,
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
