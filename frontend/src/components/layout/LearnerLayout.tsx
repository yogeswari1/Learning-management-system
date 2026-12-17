import { useEffect, useState } from "react";
import { Outlet } from "react-router-dom";

import { LearnerSidebar } from "@/components/layout/LearnerSidebar";
import { LearnerTopBar } from "@/components/layout/LearnerTopBar";
import { LearnerDemoProvider } from "@/context/LearnerDemoContext";

function LearnerPortalShell() {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    if (!mobileMenuOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileMenuOpen]);

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-[#171717]">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:sticky lg:top-0 lg:z-30 lg:block lg:h-screen ${
          sidebarCollapsed ? "lg:w-16" : "lg:w-64"
        }`}
      >
        <LearnerSidebar
          collapsed={sidebarCollapsed}
          onToggleCollapse={() => setSidebarCollapsed((prev) => !prev)}
        />
      </aside>

      {/* Mobile & Tablet Drawer */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Learner Portal Sidebar Drawer"
        >
          <div
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-50 flex h-full w-64 max-w-[85vw] flex-col shadow-xl">
            <LearnerSidebar
              onNavigate={() => setMobileMenuOpen(false)}
              onCloseMobile={() => setMobileMenuOpen(false)}
            />
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <LearnerTopBar onOpenMobileMenu={() => setMobileMenuOpen(true)} />
        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

/** Dedicated HRX LMS Learner Portal shell isolated from the Super Admin control plane. */
export function LearnerLayout() {
  return (
    <LearnerDemoProvider>
      <LearnerPortalShell />
    </LearnerDemoProvider>
  );
}
