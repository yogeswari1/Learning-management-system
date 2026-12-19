import { createContext, useContext } from "react";

import type {
  LearnerDemoAssessment,
  LearnerDemoCertificate,
  LearnerDemoEnrollment,
  LearnerDemoNotification,
  LearnerDemoPurchase,
  LearnerProfilePreferences,
} from "@/data/learnerDemoData";

export interface LearnerDemoKpis {
  enrolledCourses: number;
  inProgressCourses: number;
  completedCourses: number;
  learningHours: number;
  averageAssessmentScore: number | null;
  certificatesEarned: number;
}

export interface LearnerDemoContextValue {
  enrollments: LearnerDemoEnrollment[];
  wishlistIds: string[];
  cartIds: string[];
  assessments: LearnerDemoAssessment[];
  certificates: LearnerDemoCertificate[];
  purchases: LearnerDemoPurchase[];
  notifications: LearnerDemoNotification[];
  preferences: LearnerProfilePreferences;
  kpis: LearnerDemoKpis;
  unreadNotificationsCount: number;
  enrollCourse: (courseId: string) => void;
  toggleWishlist: (courseId: string) => void;
  removeFromWishlist: (courseId: string) => void;
  addToCart: (courseId: string) => { added: boolean; reason?: string };
  removeFromCart: (courseId: string) => void;
  clearCart: () => void;
  toggleModuleComplete: (courseId: string, moduleId: string) => void;
  submitAssessmentAttempt: (
    assessmentId: string,
    selectedAnswers: Record<string, number>
  ) => void;
  markNotificationRead: (notificationId: string) => void;
  markAllNotificationsRead: () => void;
  updatePreferences: (patch: Partial<LearnerProfilePreferences>) => void;
  resetDemoState: () => void;
}

export const LearnerDemoContext = createContext<
  LearnerDemoContextValue | undefined
>(undefined);

export function useLearnerDemo(): LearnerDemoContextValue {
  const ctx = useContext(LearnerDemoContext);
  if (!ctx) {
    throw new Error(
      "useLearnerDemo must be used within a LearnerDemoProvider."
    );
  }
  return ctx;
}
