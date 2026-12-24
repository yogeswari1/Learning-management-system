import { Briefcase, GraduationCap, Loader2, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DemoCredentialsConfig } from "@/config/demo-credentials";

interface DemoCredentialsPanelProps {
  config: DemoCredentialsConfig;
  isSubmitting: boolean;
  loadingRole?: "super_admin" | "learner" | "employee" | null;
  onLoginAsSuperAdmin: (email: string, password: string) => void;
  onLoginAsLearner?: (email: string, password: string) => void;
  onLoginAsEmployee?: (email: string, password: string) => void;
  onMissingConfig?: (role: "super_admin" | "learner" | "employee") => void;
}

/**
 * Clean "Try Demo Account" panel below the standard sign-in form.
 * Exposes zero demo usernames, passwords, or credential instructions in the UI.
 */
export function DemoCredentialsPanel({
  config,
  isSubmitting,
  loadingRole = null,
  onLoginAsSuperAdmin,
  onLoginAsLearner,
  onLoginAsEmployee,
  onMissingConfig,
}: DemoCredentialsPanelProps) {
  const { superAdmin, learner, employee } = config;

  const handleLearnerClick = () => {
    if (!learner || !onLoginAsLearner) {
      onMissingConfig?.("learner");
      return;
    }
    onLoginAsLearner(learner.email, learner.password);
  };

  const handleEmployeeClick = () => {
    if (!employee || !(onLoginAsEmployee || onLoginAsLearner)) {
      onMissingConfig?.("employee");
      return;
    }
    (onLoginAsEmployee ?? onLoginAsLearner)!(employee.email, employee.password);
  };

  const handleSuperAdminClick = () => {
    if (!superAdmin) {
      onMissingConfig?.("super_admin");
      return;
    }
    onLoginAsSuperAdmin(superAdmin.email, superAdmin.password);
  };

  return (
    <section
      aria-label="Try Demo Account"
      className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-xs"
    >
      <div className="mb-3.5 text-center">
        <h2 className="text-sm font-bold tracking-tight text-[#171717]">
          Try Demo Account
        </h2>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Explore either portal using an authorized demonstration session
        </p>
      </div>

      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
        <Button
          type="button"
          size="default"
          disabled={isSubmitting}
          onClick={handleLearnerClick}
          className="h-10 w-full bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
        >
          {loadingRole === "learner" ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <GraduationCap className="size-4" />
              <span>Demo Learner</span>
            </>
          )}
        </Button>

        <Button
          type="button"
          size="default"
          disabled={isSubmitting}
          onClick={handleEmployeeClick}
          className="h-10 w-full bg-[#0F172A] text-white hover:bg-[#1E293B]"
        >
          {loadingRole === "employee" ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <Briefcase className="size-4" />
              <span>Demo Employee</span>
            </>
          )}
        </Button>

        <Button
          type="button"
          variant="outline"
          size="default"
          disabled={isSubmitting}
          onClick={handleSuperAdminClick}
          className="h-10 w-full border-[#6D28D9] bg-[#F5F3FF] font-semibold text-[#6D28D9] hover:border-[#5B21B6] hover:bg-[#EDE9FE] hover:text-[#5B21B6]"
        >
          {loadingRole === "super_admin" ? (
            <>
              <Loader2 className="size-4 animate-spin" />
              <span>Signing in...</span>
            </>
          ) : (
            <>
              <ShieldCheck className="size-4" />
              <span>Demo Super Admin</span>
            </>
          )}
        </Button>
      </div>
    </section>
  );
}
