import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";

import { ProtectedRoute } from "@/components/ProtectedRoute";
import { DashboardLayout } from "@/components/layout/DashboardLayout";
import { SIDEBAR_NAV_ITEMS } from "@/config/navigation";
import { AuthProvider } from "@/context/AuthContext";
import { DashboardOverviewPage } from "@/pages/DashboardOverviewPage";
import { LoginPage } from "@/pages/LoginPage";
import { ModulePlaceholderPage } from "@/pages/ModulePlaceholderPage";
import { CategoriesListPage } from "@/pages/categories/CategoriesListPage";
import { CategoryCreatePage } from "@/pages/categories/CategoryCreatePage";
import { CategoryEditPage } from "@/pages/categories/CategoryEditPage";
import { CourseCreatePage } from "@/pages/courses/CourseCreatePage";
import { CourseDetailsPage } from "@/pages/courses/CourseDetailsPage";
import { CourseEditPage } from "@/pages/courses/CourseEditPage";
import { CoursesListPage } from "@/pages/courses/CoursesListPage";

const moduleRoutes = SIDEBAR_NAV_ITEMS.filter(
  (item) =>
    item.path !== "/" &&
    item.path !== "/courses" &&
    item.path !== "/categories"
);

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route element={<ProtectedRoute />}>
        <Route element={<DashboardLayout />}>
          <Route path="/" element={<DashboardOverviewPage />} />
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
          {moduleRoutes.map((item) => (
            <Route
              key={item.id}
              path={item.path}
              element={<ModulePlaceholderPage item={item} />}
            />
          ))}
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
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
