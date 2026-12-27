import { ChevronRight } from "lucide-react";
import { Link, Outlet, useLocation } from "react-router-dom";

import { EmployeeLayout } from "@/components/layout/EmployeeLayout";
import { LearnerTopBar } from "@/components/layout/LearnerTopBar";
import { resolveLearnerBreadcrumbs } from "@/config/learnerNavigation";
import { LearnerDemoProvider } from "@/context/LearnerDemoContext";
import { useEmployeeDashboard } from "@/hooks/useEmployeeDashboard";

function LearnerPortalShell() {
  const location = useLocation();
  const breadcrumbs = resolveLearnerBreadcrumbs(location.pathname);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#171717]">
      <LearnerTopBar />

      {breadcrumbs.length > 1 && (
        <div className="border-b border-[#E2E8F0]/80 bg-white/70">
          <nav
            aria-label="Breadcrumb"
            className="mx-auto flex h-9 w-full max-w-[1440px] items-center gap-1.5 px-4 text-xs sm:px-6 lg:px-8"
          >
            {breadcrumbs.map((segment, index) => {
              const isLast = index === breadcrumbs.length - 1;

              return (
                <span
                  key={`${segment.label}-${index}`}
                  className="flex min-w-0 items-center gap-1.5"
                >
                  {index > 0 && (
                    <ChevronRight className="size-3.5 shrink-0 text-[#64748B]" />
                  )}

                  {segment.to && !isLast ? (
                    <Link
                      to={segment.to}
                      className="truncate font-medium text-[#64748B] transition-colors hover:text-[#6D28D9]"
                    >
                      {segment.label}
                    </Link>
                  ) : (
                    <span
                      className={
                        isLast
                          ? "truncate font-semibold text-[#171717]"
                          : "truncate font-medium text-[#64748B]"
                      }
                    >
                      {segment.label}
                    </span>
                  )}
                </span>
              );
            })}
          </nav>
        </div>
      )}

      <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-5 sm:px-6 lg:px-8">
        <Outlet />
      </main>
    </div>
  );
}

/**
 * Individual learners and organization owners use
 * the normal learner portal.
 *
 * Organization employees use the dedicated
 * Enterprise Employee Portal.
 */
export function LearnerLayout() {
  const { isEmployee, organization, loading } = useEmployeeDashboard();

  const isOwner = organization?.role === "owner";

  // Wait until the organization role is resolved
  // to avoid displaying the wrong navbar temporarily.
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="size-8 animate-spin rounded-full border-4 border-[#E2E8F0] border-t-[#6D28D9]" />
      </div>
    );
  }

  // Only actual employees use the enterprise layout.
  if (isEmployee && !isOwner) {
    return <EmployeeLayout />;
  }

  // Individual learners and organization owners.
  return (
    <LearnerDemoProvider>
      <LearnerPortalShell />
    </LearnerDemoProvider>
  );
}
