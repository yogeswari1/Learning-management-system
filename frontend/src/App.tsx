import { PaymentSettingsPage } from "@/super-admin/pages/PaymentSettingsPage";
import { TeamPaymentsPage } from "@/super-admin/pages/TeamPaymentsPage";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import {
  ProtectedRoute,
  SessionLoadingScreen,
} from "@/components/ProtectedRoute";
import { PublicLayout } from "@/components/landing/PublicLayout";
import { BusinessPublicLayout } from "@/components/business/BusinessPublicLayout";
import { BusinessWorkspaceLayout } from "@/components/business/BusinessWorkspaceLayout";
import { InstructorLayout } from "@/components/layout/InstructorLayout";
import { LearnerLayout } from "@/components/layout/LearnerLayout";
import { InstructorCoursesPage } from "@/pages/instructor/InstructorCoursesPage";
import { InstructorCourseWizardPage } from "@/pages/instructor/InstructorCourseWizardPage";
import { InstructorCurriculumPage } from "@/pages/instructor/InstructorCurriculumPage";
import { InstructorDashboardPage } from "@/pages/instructor/InstructorDashboardPage";
import { InstructorCommunityPage } from "@/pages/instructor/InstructorCommunityPage";
import { InstructorCommunityTopicPage } from "@/pages/instructor/InstructorCommunityTopicPage";
import { InstructorHelpSupportPage } from "@/pages/instructor/InstructorHelpSupportPage";
import { HelpCourseManagementPage } from "@/pages/instructor/help/HelpCourseManagementPage";
import { HelpSellingPromotionPage } from "@/pages/instructor/help/HelpSellingPromotionPage";
import { HelpInstructorPaymentsPage } from "@/pages/instructor/help/HelpInstructorPaymentsPage";
import { HelpCourseBuildingPage } from "@/pages/instructor/help/HelpCourseBuildingPage";
import { HelpTrustSafetyPage } from "@/pages/instructor/help/HelpTrustSafetyPage";
import { HelpAccountProfilePage } from "@/pages/instructor/help/HelpAccountProfilePage";
import { InstructorMarketInsightsPage } from "@/pages/instructor/InstructorMarketInsightsPage";
import { InstructorTeachingCenterArticlePage } from "@/pages/instructor/InstructorTeachingCenterArticlePage";
import { InstructorTeachingCenterPage } from "@/pages/instructor/InstructorTeachingCenterPage";
import { InstructorTeachingCenterTopicPage } from "@/pages/instructor/InstructorTeachingCenterTopicPage";
import { InstructorTestVideoPage } from "@/pages/instructor/InstructorTestVideoPage";
import { InstructorEquipmentAdvicePage } from "@/pages/instructor/InstructorEquipmentAdvicePage";
import { InstructorProductionLearnPage } from "@/pages/instructor/InstructorProductionLearnPage";
import { InstructorProductionCreatePage } from "@/pages/instructor/InstructorProductionCreatePage";
import { InstructorProductionToolsPage } from "@/pages/instructor/InstructorProductionToolsPage";
import { InstructorProductionTutorialsPage } from "@/pages/instructor/InstructorProductionTutorialsPage";
import { InstructorProductionTutorialDetailPage } from "@/pages/instructor/InstructorProductionTutorialDetailPage";
import { InstructorProductionReportsPage } from "@/pages/instructor/InstructorProductionReportsPage";
import { PricingPage } from "@/pages/public/PricingPage";
import { PublicCertificateVerificationPage } from "@/pages/public/PublicCertificateVerificationPage";
import {
  InstructorAnnouncementsPage,
  InstructorQuestionsPage,
  InstructorReviewsPage,
  InstructorStudentsPage,
} from "@/pages/instructor/InstructorEngagementPages";
import {
  InstructorAssessmentsPage,
  InstructorAssignmentsPage,
  InstructorPayoutSettingsPage,
  InstructorProfilePage,
  InstructorRevenuePage,
} from "@/pages/instructor/InstructorOperationsPages";
import {
  InstructorContentQualityPage,
  InstructorCourseBundlesPage,
  InstructorEngagementPage,
  InstructorMessagesPage,
  InstructorResourceDetailPage,
  InstructorResourcesPage,
  InstructorToolsPage,
  InstructorTrafficConversionPage,
} from "@/pages/instructor/InstructorWorkspacePages";
import { InstructorManagementPage } from "@/pages/instructors/InstructorManagementPage";
import { LearnerAssessmentsPage } from "@/pages/learner/LearnerAssessmentsPage";
import { LearnerAssignmentsPage } from "@/pages/learner/LearnerAssignmentsPage";
import { LearnerAttendancePage } from "@/pages/learner/LearnerAttendancePage";
import { LearnerCartPage } from "@/pages/learner/LearnerCartPage";
import { LearnerCertificatesPage } from "@/pages/learner/LearnerCertificatesPage";
import { LearnerCourseDetailsPage } from "@/pages/learner/LearnerCourseDetailsPage";
import { LearnerCoursePlayerPage } from "@/pages/learner/LearnerCoursePlayerPage";
import { LearnerDashboardPage } from "@/pages/learner/LearnerDashboardPage";
import { LearnerExploreCoursesPage } from "@/pages/learner/LearnerExploreCoursesPage";
import { LearnerMyLearningPage } from "@/pages/learner/LearnerMyLearningPage";
import { EmployeeMyCoursesPage } from "@/pages/learner/EmployeeMyCoursesPage";
import { EmployeeAssignedCoursesPage } from "@/pages/learner/EmployeeAssignedCoursesPage";
import { EmployeeMandatoryTrainingPage } from "@/pages/learner/EmployeeMandatoryTrainingPage";
import { EmployeeLearningPathsPage } from "@/pages/learner/EmployeeLearningPathsPage";
import { EmployeeSkillsAssessmentPage } from "@/pages/learner/EmployeeSkillsAssessmentPage";
import { EmployeeLearningGoalsPage } from "@/pages/learner/EmployeeLearningGoalsPage";
import { EmployeeLearningCalendarPage } from "@/pages/learner/EmployeeLearningCalendarPage";
import { EmployeeLearningCommunityPage } from "@/pages/learner/EmployeeLearningCommunityPage";
import { EmployeeLearningTranscriptPage } from "@/pages/learner/EmployeeLearningTranscriptPage";
import { EmployeeCourseFeedbackPage } from "@/pages/learner/EmployeeCourseFeedbackPage";
import { LearnerNotificationsPage } from "@/pages/learner/LearnerNotificationsPage";
import { LearnerProfilePage } from "@/pages/learner/LearnerProfilePage";
import { LearnerProgressPage } from "@/pages/learner/LearnerProgressPage";
import { LearnerPurchaseHistoryPage } from "@/pages/learner/LearnerPurchaseHistoryPage";
import { LearnerSettingsPage } from "@/pages/learner/LearnerSettingsPage";
import { LearnerWishlistPage } from "@/pages/learner/LearnerWishlistPage";
import { TeachWithHrxPage } from "@/pages/learner/TeachWithHrxPage";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { AuthProvider } from "@/context/AuthContext";
import { BusinessAuthProvider } from "@/context/BusinessAuthContext";
import { useAuth } from "@/context/useAuth";
import { DashboardOverviewPage } from "@/pages/DashboardOverviewPage";
import { LoginPage } from "@/pages/LoginPage";
import { AssessmentsPage } from "@/pages/assessments/AssessmentsPage";
import { QuestionBanksPage } from "@/pages/assessments/QuestionBanksPage";
import { AssignmentsPage } from "@/pages/assignments/AssignmentsPage";
import { AuditLogsPage } from "@/pages/audit/AuditLogsPage";
import { CategoriesListPage } from "@/pages/categories/CategoriesListPage";
import { CategoryCreatePage } from "@/pages/categories/CategoryCreatePage";
import { CategoryEditPage } from "@/pages/categories/CategoryEditPage";
import { CertificatesPage } from "@/pages/certificates/CertificatesPage";
import { BusinessAnalyticsPage } from "@/pages/business/BusinessAnalyticsPage";
import { BusinessAssignmentsPage } from "@/pages/business/BusinessAssignmentsPage";
import { BusinessCertificatesPage } from "@/pages/business/BusinessCertificatesPage";
import { BusinessCourseDetailPage } from "@/pages/business/BusinessCourseDetailPage";
import { BusinessCoursesPage } from "@/pages/business/BusinessCoursesPage";
import { BusinessDashboardPage } from "@/pages/business/BusinessDashboardPage";
import { BusinessGetStartedPage } from "@/pages/business/BusinessGetStartedPage";
import { BusinessInvitationAcceptPage } from "@/pages/business/BusinessInvitationAcceptPage";
import { BusinessLandingPage } from "@/pages/business/BusinessLandingPage";
import { BusinessLearningPathsPage } from "@/pages/business/BusinessLearningPathsPage";
import { BusinessMyLearningPage } from "@/pages/business/BusinessMyLearningPage";
import { BusinessPeoplePage } from "@/pages/business/BusinessPeoplePage";
import { BusinessPlansPage } from "@/pages/business/BusinessPlansPage";
import { BusinessPublicCatalogPage } from "@/pages/business/BusinessPublicCatalogPage";
import { BusinessPublicCourseDetailPage } from "@/pages/business/BusinessPublicCourseDetailPage";
import { BusinessQuizzesPage } from "@/pages/business/BusinessQuizzesPage";
import { BusinessResourcesPage } from "@/pages/business/BusinessResourcesPage";
import { BusinessSettingsPage } from "@/pages/business/BusinessSettingsPage";
import { BusinessSignInPage } from "@/pages/business/BusinessSignInPage";
import { BusinessSubscriptionPage } from "@/pages/business/BusinessSubscriptionPage";
import { BusinessTopicPage } from "@/pages/business/BusinessTopicPage";
import { CodingExercisesAdminPage } from "@/pages/coding-exercises/CodingExercisesAdminPage";
import { CourseCreatePage } from "@/pages/courses/CourseCreatePage";
import { CourseDetailsPage } from "@/pages/courses/CourseDetailsPage";
import { CourseEditPage } from "@/pages/courses/CourseEditPage";
import { CoursesListPage } from "@/pages/courses/CoursesListPage";
import { EnrollmentCreatePage } from "@/pages/enrollments/EnrollmentCreatePage";
import { EnrollmentDetailsPage } from "@/pages/enrollments/EnrollmentDetailsPage";
import { EnrollmentsListPage } from "@/pages/enrollments/EnrollmentsListPage";
import { LearnerCreatePage } from "@/pages/learners/LearnerCreatePage";
import { LearnerDetailsPage } from "@/pages/learners/LearnerDetailsPage";
import { LearnersListPage } from "@/pages/learners/LearnersListPage";
import { ModuleCreatePage } from "@/pages/modules/ModuleCreatePage";
import { ModuleDetailsPage } from "@/pages/modules/ModuleDetailsPage";
import { ModuleEditPage } from "@/pages/modules/ModuleEditPage";
import { ModulesListPage } from "@/pages/modules/ModulesListPage";
import { OrdersPaymentsPage } from "@/pages/orders/OrdersPaymentsPage";
import { ExploreCoursesPage } from "@/pages/public/ExploreCoursesPage";
import { LearnerCheckoutPage } from "@/pages/learner/LearnerCheckoutPage";
import { LearnerSubscriptionsPage } from "@/pages/learner/LearnerSubscriptionsPage";
import { TeamRegistrationPage } from "@/pages/public/TeamRegistrationPage";
import { LearnerTeamPlanPage } from "@/pages/learner/LearnerTeamPlanPage";
import { LearnerTeamMembersPage } from "@/pages/learner/LearnerTeamMembersPage";
import { LearnerTeamCoursesPage } from "@/pages/learner/LearnerTeamCoursesPage";
import { LearnerTeamAnalyticsPage } from "@/pages/learner/LearnerTeamAnalyticsPage";
import { LearnerTeamInvitationAcceptPage } from "@/pages/learner/LearnerTeamInvitationAcceptPage";
import {
  AboutPage,
  ContactPage,
  PrivacyPolicyPage,
  TermsPage,
} from "@/pages/public/InfoPages";
import { LandingPage } from "@/pages/public/LandingPage";
import { LearnerRegisterPage } from "@/pages/public/LearnerRegisterPage";
import { ReportsPage } from "@/pages/reports/ReportsPage";
import { SettingsPage } from "@/pages/settings/SettingsPage";
import {
  AboutPlatformPage as SaAboutPlatformPage,
  AcademicManagementPage as SaAcademicManagementPage,
  AdminProfilePage as SaAdminProfilePage,
  AnalyticsReportsPage as SaAnalyticsReportsPage,
  AnnouncementsPage as SaAnnouncementsPage,
  AuditLogsPage as SaAuditLogsPage,
  CertificatesPage as SaCertificatesPage,
  CoursesPage as SaCoursesPage,
  DataManagementPage as SaDataManagementPage,
  OrganizationsPage as SaOrganizationsPage,
  RolesPermissionsPage as SaRolesPermissionsPage,
  SecurityPage as SaSecurityPage,
  SubscriptionsPage as SaSubscriptionsPage,
  SuperAdminDashboardPage as SaDashboardPage,
  SuperAdminLayout,
  SupportPage as SaSupportPage,
  SystemSettingsPage as SaSystemSettingsPage,
  UsersPage as SaUsersPage,
  TeamPlanPricingPage as SaTeamPlanPricingPage,
} from "@/super-admin";

function HomeRouteShell() {
  const { isAuthenticated, isInitializing, portalRole, sessionNotice } = useAuth();

  if (isInitializing) {
    return <SessionLoadingScreen />;
  }
  if (sessionNotice && !isAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  if (isAuthenticated && portalRole === "learner") {
    return <Navigate to="/learn" replace />;
  }
  if (isAuthenticated && portalRole === "instructor") {
    return <Navigate to="/instructor" replace />;
  }
  if (isAuthenticated && portalRole === "super_admin") {
    return <Navigate to="/super-admin" replace />;
  }
  return <PublicLayout />;
}

function PricingRouteShell() {
  const { isAuthenticated, isInitializing, portalRole } = useAuth();

  if (isInitializing) {
    return <SessionLoadingScreen />;
  }

  if (isAuthenticated && portalRole === "learner") {
    return <LearnerLayout />;
  }

  return <PublicLayout />;
}
function HomeRouteIndex() {
  return <LandingPage />;
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/verify-certificate/:code" element={<PublicCertificateVerificationPage />} />
      <Route element={<PricingRouteShell />}>
        <Route path="/pricing" element={<PricingPage />} />
      </Route>

      {/* Root adapts between Public Landing Page (unauthenticated) and Super Admin Dashboard (authenticated) */}
      <Route path="/" element={<HomeRouteShell />}>
        <Route index element={<HomeRouteIndex />} />
      </Route>

      {/* Public Storefront & Learner Registration Routes */}
      <Route element={<PublicLayout />}>
        <Route path="/welcome" element={<LandingPage />} />
        <Route path="/explore" element={<ExploreCoursesPage />} />

        <Route path="/learn/register" element={<LearnerRegisterPage />} />
        <Route path="/team/register" element={<TeamRegistrationPage />} />
        <Route
          path="/learn/team-invitations/accept/:token"
          element={<LearnerTeamInvitationAcceptPage />}
        />
        <Route path="/about" element={<AboutPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/privacy" element={<PrivacyPolicyPage />} />
        <Route path="/terms" element={<TermsPage />} />
      </Route>

      {/* Completely Separate HRX Business Website Routes */}
      <Route element={<BusinessPublicLayout />}>
        <Route path="/business" element={<BusinessLandingPage />} />
        <Route
          path="/business/what-we-do"
          element={<BusinessTopicPage section="what-we-do" />}
        />
        <Route
          path="/business/what-we-do/:slug"
          element={<BusinessTopicPage section="what-we-do" />}
        />
        <Route
          path="/business/how-we-do-it"
          element={<BusinessTopicPage section="how-we-do-it" />}
        />
        <Route
          path="/business/how-we-do-it/:slug"
          element={<BusinessTopicPage section="how-we-do-it" />}
        />
        <Route
          path="/business/ai-transformations"
          element={<BusinessTopicPage section="ai-transformations" />}
        />
        <Route
          path="/business/ai-transformations/:slug"
          element={<BusinessTopicPage section="ai-transformations" />}
        />
        <Route path="/business/resources" element={<BusinessResourcesPage />} />
        <Route path="/business/resources/:slug" element={<BusinessResourcesPage />} />
        <Route path="/business/plans" element={<BusinessPlansPage />} />
        <Route path="/business/courses" element={<BusinessPublicCatalogPage />} />
        <Route
          path="/business/courses/:courseId"
          element={<BusinessPublicCourseDetailPage />}
        />
        <Route path="/business/sign-in" element={<BusinessSignInPage />} />
        <Route path="/business/get-started" element={<BusinessGetStartedPage />} />
        <Route
          path="/business/invitations/accept"
          element={<BusinessInvitationAcceptPage />}
        />
      </Route>

      {/* Protected HRX Business Organization Dashboard Routes */}
      <Route path="/business/dashboard" element={<BusinessWorkspaceLayout />}>
        <Route index element={<BusinessDashboardPage />} />
        <Route path="my-learning" element={<BusinessMyLearningPage />} />
        <Route path="assignments" element={<BusinessAssignmentsPage />} />
        <Route path="quizzes" element={<BusinessQuizzesPage />} />
        <Route path="certificates" element={<BusinessCertificatesPage />} />
        <Route path="courses" element={<BusinessCoursesPage />} />
        <Route path="courses/:courseId" element={<BusinessCourseDetailPage />} />
        <Route path="learning-paths" element={<BusinessLearningPathsPage />} />
        <Route path="people" element={<BusinessPeoplePage />} />
        <Route path="analytics" element={<BusinessAnalyticsPage />} />
        <Route path="settings" element={<BusinessSettingsPage />} />
        <Route path="subscription" element={<BusinessSubscriptionPage />} />
      </Route>
      <Route
        path="/business/workspace/*"
        element={<Navigate to="/business/dashboard" replace />}
      />

      {/* Protected Learner Portal Routes */}
      <Route element={<ProtectedRoute allowedRole="learner" />}>
      <Route element={<LearnerLayout />}>

          <Route path="/learn/team-plan" element={<LearnerTeamPlanPage />} />
          <Route path="/learn/team-members" element={<LearnerTeamMembersPage />} />
          <Route path="/learn/team-courses" element={<LearnerTeamCoursesPage />} />
          <Route path="/learn/team-analytics" element={<LearnerTeamAnalyticsPage />} />
      </Route>
        <Route element={<LearnerLayout />}>
          <Route path="/learn" element={<LearnerDashboardPage />} />
          <Route path="/learn/explore" element={<LearnerExploreCoursesPage />} />
          <Route path="/learn/checkout/:courseId" element={<LearnerCheckoutPage />} />
          <Route
            path="/learn/courses/:courseId"
            element={<LearnerCourseDetailsPage />}
          />
          <Route
            path="/learn/courses/:courseId/play"
            element={<LearnerCoursePlayerPage />}
          />
          <Route path="/learn/my-learning" element={<LearnerMyLearningPage />} />
          <Route path="/learn/my-courses" element={<EmployeeMyCoursesPage />} />
          <Route path="/learn/assigned-courses" element={<EmployeeAssignedCoursesPage />} />
          <Route path="/learn/mandatory-training" element={<EmployeeMandatoryTrainingPage />} />
          <Route path="/learn/learning-paths" element={<EmployeeLearningPathsPage />} />
          <Route path="/learn/skills-assessment" element={<EmployeeSkillsAssessmentPage />} />
          <Route path="/learn/learning-goals" element={<EmployeeLearningGoalsPage />} />
          <Route path="/learn/learning-calendar" element={<EmployeeLearningCalendarPage />} />
          <Route path="/learn/learning-community" element={<EmployeeLearningCommunityPage />} />
          <Route path="/learn/learning-transcript" element={<EmployeeLearningTranscriptPage />} />
          <Route path="/learn/course-feedback" element={<EmployeeCourseFeedbackPage />} />
          <Route path="/learn/wishlist" element={<LearnerWishlistPage />} />
          <Route path="/learn/assessments" element={<LearnerAssessmentsPage />} />
          <Route path="/learn/assignments" element={<LearnerAssignmentsPage />} />
          <Route path="/learn/progress" element={<LearnerProgressPage />} />
          <Route path="/learn/activity" element={<LearnerAttendancePage />} />
          <Route path="/learn/certificates" element={<LearnerCertificatesPage />} />
          <Route path="/learn/orders" element={<LearnerPurchaseHistoryPage />} />
          <Route path="/learn/subscriptions" element={<LearnerSubscriptionsPage />} />
          <Route path="/learn/notifications" element={<LearnerNotificationsPage />} />
          <Route path="/learn/profile" element={<LearnerProfilePage />} />
          <Route path="/learn/cart" element={<LearnerCartPage />} />
          <Route path="/learn/teach" element={<TeachWithHrxPage />} />
          <Route path="/learn/settings" element={<LearnerSettingsPage />} />
        </Route>
      </Route>

      {/* Protected Instructor Portal Routes */}
      <Route element={<ProtectedRoute allowedRole="instructor" />}>
        <Route
          path="/instructor/tools/test-video"
          element={<InstructorTestVideoPage />}
        />
        <Route
          path="/instructor/tools/equipment-advice"
          element={<InstructorEquipmentAdvicePage />}
        />
        <Route
          path="/instructor/production-hub/learn"
          element={<InstructorProductionLearnPage />}
        />
        <Route
          path="/instructor/production-hub/create"
          element={<InstructorProductionCreatePage />}
        />
        <Route
          path="/instructor/production-hub/tools"
          element={<InstructorProductionToolsPage />}
        />
        <Route
          path="/instructor/production-hub/tutorials"
          element={<InstructorProductionTutorialsPage />}
        />
        <Route
          path="/instructor/production-hub/tutorials/:slug"
          element={<InstructorProductionTutorialDetailPage />}
        />
        <Route
          path="/instructor/production-hub/reports"
          element={<InstructorProductionReportsPage />}
        />
        <Route
          path="/instructor/resources/teaching-center"
          element={<InstructorTeachingCenterPage />}
        />
        <Route
          path="/instructor/resources/teaching-center/topic/:slug"
          element={<InstructorTeachingCenterTopicPage />}
        />
        <Route
          path="/instructor/resources/teaching-center/:slug"
          element={<InstructorTeachingCenterArticlePage />}
        />
        <Route
          path="/instructor/resources/community"
          element={<InstructorCommunityPage />}
        />
        <Route
          path="/instructor/resources/community/topic/:slug"
          element={<InstructorCommunityTopicPage />}
        />
        <Route
          path="/instructor/resources/help"
          element={<InstructorHelpSupportPage />}
        />
        <Route
          path="/instructor/resources/help/course-management"
          element={<HelpCourseManagementPage />}
        />
        <Route
          path="/instructor/resources/help/selling-promotion"
          element={<HelpSellingPromotionPage />}
        />
        <Route
          path="/instructor/resources/help/instructor-payments"
          element={<HelpInstructorPaymentsPage />}
        />
        <Route
          path="/instructor/resources/help/course-building"
          element={<HelpCourseBuildingPage />}
        />
        <Route
          path="/instructor/resources/help/trust-safety"
          element={<HelpTrustSafetyPage />}
        />
        <Route
          path="/instructor/resources/help/account-profile"
          element={<HelpAccountProfilePage />}
        />
        <Route element={<InstructorLayout />}>
          <Route path="/instructor" element={<InstructorDashboardPage />} />
          <Route path="/instructor/courses" element={<InstructorCoursesPage />} />
          <Route
            path="/instructor/courses/new"
            element={<InstructorCourseWizardPage />}
          />
          <Route
            path="/instructor/courses/:id/edit"
            element={<InstructorCourseWizardPage />}
          />
          <Route
            path="/instructor/courses/:id/curriculum"
            element={<InstructorCurriculumPage />}
          />
          <Route
            path="/instructor/curriculum"
            element={<InstructorCurriculumPage />}
          />
          <Route
            path="/instructor/performance"
            element={<Navigate to="/instructor" replace />}
          />
          <Route
            path="/instructor/course-bundles"
            element={<InstructorCourseBundlesPage />}
          />
          <Route path="/instructor/messages" element={<InstructorMessagesPage />} />
          <Route path="/instructor/engagement" element={<InstructorEngagementPage />} />
          <Route
            path="/instructor/content-quality"
            element={<InstructorContentQualityPage />}
          />
          <Route
            path="/instructor/traffic-conversion"
            element={<InstructorTrafficConversionPage />}
          />
          <Route path="/instructor/resources" element={<InstructorResourcesPage />} />
          <Route
            path="/instructor/resources/:resourceId"
            element={<InstructorResourceDetailPage />}
          />
          <Route path="/instructor/students" element={<InstructorStudentsPage />} />
          <Route path="/instructor/reviews" element={<InstructorReviewsPage />} />
          <Route
            path="/instructor/questions"
            element={<InstructorQuestionsPage />}
          />
          <Route
            path="/instructor/announcements"
            element={<InstructorAnnouncementsPage />}
          />
          <Route
            path="/instructor/assignments"
            element={<InstructorAssignmentsPage />}
          />
          <Route
            path="/instructor/assessments"
            element={<InstructorAssessmentsPage />}
          />
          <Route path="/instructor/revenue" element={<InstructorRevenuePage />} />
          <Route
            path="/instructor/payouts"
            element={<InstructorPayoutSettingsPage />}
          />
          <Route path="/instructor/profile" element={<InstructorProfilePage />} />
          <Route path="/instructor/tools" element={<InstructorToolsPage />} />
          <Route
            path="/instructor/tools/market-insights"
            element={<InstructorMarketInsightsPage />}
          />
        </Route>
      </Route>

      {/* Protected Super Admin Portal Routes */}
      <Route element={<ProtectedRoute allowedRole="super_admin" />}>
        <Route element={<DashboardLayout />}>
          <Route path="/classic" element={<DashboardOverviewPage />} />
          <Route path="/courses" element={<CoursesListPage />} />
          <Route path="/courses/new" element={<CourseCreatePage />} />
          <Route path="/courses/:courseId" element={<CourseDetailsPage />} />
          <Route path="/courses/:courseId/edit" element={<CourseEditPage />} />
          <Route path="/categories" element={<CategoriesListPage />} />
          <Route path="/categories/new" element={<CategoryCreatePage />} />
          <Route
            path="/categories/:categoryId/edit"
            element={<CategoryEditPage />}
          />
          <Route path="/modules-media" element={<ModulesListPage />} />
          <Route path="/modules-media/new" element={<ModuleCreatePage />} />
          <Route
            path="/modules-media/:moduleId"
            element={<ModuleDetailsPage />}
          />
          <Route
            path="/modules-media/:moduleId/edit"
            element={<ModuleEditPage />}
          />
          <Route path="/learners" element={<LearnersListPage />} />
          <Route path="/learners/new" element={<LearnerCreatePage />} />
          <Route path="/learners/:learnerId" element={<LearnerDetailsPage />} />
          <Route path="/enrollments" element={<EnrollmentsListPage />} />
          <Route path="/enrollments/new" element={<EnrollmentCreatePage />} />
          <Route
            path="/enrollments/:enrollmentId"
            element={<EnrollmentDetailsPage />}
          />
          <Route path="/orders-payments" element={<OrdersPaymentsPage />} />
          <Route path="/assessments" element={<AssessmentsPage />} />
          <Route path="/question-banks" element={<QuestionBanksPage />} />
          <Route path="/coding-exercises" element={<CodingExercisesAdminPage />} />
          <Route path="/assignments" element={<AssignmentsPage />} />
          <Route path="/certificates" element={<CertificatesPage />} />
          <Route path="/reports" element={<ReportsPage />} />
          <Route path="/instructors" element={<InstructorManagementPage />} />
          <Route path="/audit-logs" element={<AuditLogsPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>

        {/* Isolated HRX SOFTWARE SOLUTION Enterprise Super Admin Console (16 Modules) */}
        <Route path="/super-admin" element={<SuperAdminLayout />}>
          <Route index element={<SaDashboardPage />} />
          <Route path="organizations" element={<SaOrganizationsPage />} />
          <Route path="users" element={<SaUsersPage />} />
          <Route path="roles" element={<SaRolesPermissionsPage />} />
          <Route path="courses" element={<SaCoursesPage />} />
          <Route path="academic" element={<SaAcademicManagementPage />} />
          <Route path="subscriptions" element={<SaSubscriptionsPage />} />
          <Route path="team-payments" element={<TeamPaymentsPage />} />
          <Route path="payment-settings" element={<PaymentSettingsPage />} />
          <Route path="team-pricing" element={<SaTeamPlanPricingPage />} />
          <Route path="analytics" element={<SaAnalyticsReportsPage />} />
          <Route path="support" element={<SaSupportPage />} />
          <Route path="announcements" element={<SaAnnouncementsPage />} />
          <Route path="certificates" element={<SaCertificatesPage />} />
          <Route path="audit-logs" element={<SaAuditLogsPage />} />
          <Route path="security" element={<SaSecurityPage />} />
          <Route path="data-management" element={<SaDataManagementPage />} />
          <Route path="settings" element={<SaSystemSettingsPage />} />
          <Route path="profile" element={<SaAdminProfilePage />} />
          <Route path="about" element={<SaAboutPlatformPage />} />
        </Route>
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <BusinessAuthProvider>
          <AppRoutes />
        </BusinessAuthProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;