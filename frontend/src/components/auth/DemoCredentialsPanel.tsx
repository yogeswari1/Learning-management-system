import { useState } from "react";
import {
  Check,
  Copy,
  GraduationCap,
  KeyRound,
  Loader2,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import type { DemoCredentialsConfig } from "@/config/demo-credentials";
import { cn } from "@/lib/utils";

interface DemoCredentialsPanelProps {
  config: DemoCredentialsConfig;
  isSubmitting: boolean;
  loadingRole?: "super_admin" | "learner" | null;
  onLoginAsSuperAdmin: (email: string, password: string) => void;
  onLoginAsLearner?: (email: string, password: string) => void;
}

/**
 * Displays verified Super Admin Demo and Learner Demo credential cards when configured,
 * with one-click authenticated login buttons and loading feedback.
 */
export function DemoCredentialsPanel({
  config,
  isSubmitting,
  loadingRole = null,
  onLoginAsSuperAdmin,
  onLoginAsLearner,
}: DemoCredentialsPanelProps) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [learnerNotice, setLearnerNotice] = useState<string | null>(null);

  const handleCopy = async (key: string, value: string) => {
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(value);
      }
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((current) => (current === key ? null : current));
      }, 2000);
    } catch {
      setCopiedKey(null);
    }
  };

  const { superAdmin, learner } = config;

  return (
    <section
      aria-label="Demo Login Credentials"
      className="rounded-xl border border-[#E2E8F0] bg-white p-6 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] pb-3.5">
        <div className="flex items-center gap-2">
          <div className="flex size-8 items-center justify-center rounded-md border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
            <KeyRound className="size-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-[#171717]">
              Demo Login Credentials
            </h2>
            <p className="text-xs text-[#64748B]">
              Displays only verified, explicitly configured demonstration accounts
            </p>
          </div>
        </div>
        <Badge variant="outline">Security Enforced</Badge>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {/* Super Admin Demo */}
        <div className="flex flex-col justify-between space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#171717]">
                <ShieldCheck className="size-4 text-[#6D28D9]" />
                Super Admin Demo
              </span>
              <Badge variant={superAdmin ? "brand" : "secondary"}>
                {superAdmin ? "Configured" : "Not Configured"}
              </Badge>
            </div>

            {superAdmin ? (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2">
                  <div className="min-w-0">
                    <span className="block text-[10px] font-semibold text-[#64748B] uppercase">
                      Email
                    </span>
                    <span className="block truncate font-medium text-[#171717]">
                      {superAdmin.email}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    aria-label="Copy Super Admin email"
                    onClick={() => void handleCopy("admin-email", superAdmin.email)}
                  >
                    {copiedKey === "admin-email" ? (
                      <Check className="text-[#16A34A]" />
                    ) : (
                      <Copy />
                    )}
                    <span>{copiedKey === "admin-email" ? "Copied" : "Copy"}</span>
                  </Button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2">
                  <div className="min-w-0">
                    <span className="block text-[10px] font-semibold text-[#64748B] uppercase">
                      Password
                    </span>
                    <span className="block truncate font-mono text-[#171717]">
                      {superAdmin.password}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    aria-label="Copy Super Admin password"
                    onClick={() =>
                      void handleCopy("admin-password", superAdmin.password)
                    }
                  >
                    {copiedKey === "admin-password" ? (
                      <Check className="text-[#16A34A]" />
                    ) : (
                      <Copy />
                    )}
                    <span>
                      {copiedKey === "admin-password" ? "Copied" : "Copy"}
                    </span>
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[#64748B]">
                Demo credentials are not configured for Super Admin. Provision an
                admin via CLI (<code className="font-mono text-[11px]">create_super_admin</code>).
              </p>
            )}
          </div>

          <div className="space-y-2 pt-1">
            {superAdmin ? (
              <Button
                type="button"
                size="sm"
                className="w-full"
                disabled={isSubmitting}
                onClick={() =>
                  onLoginAsSuperAdmin(superAdmin.email, superAdmin.password)
                }
              >
                {loadingRole === "super_admin" ? (
                  <>
                    <Loader2 className="animate-spin" />
                    <span>Signing in as Super Admin...</span>
                  </>
                ) : (
                  "Login as Super Admin"
                )}
              </Button>
            ) : (
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#5B21B6]">
                <ShieldAlert className="size-3.5 shrink-0 text-[#6D28D9]" />
                <span>Public Super Admin signup is disabled</span>
              </div>
            )}
          </div>
        </div>

        {/* Learner Demo */}
        <div className="flex flex-col justify-between space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#171717]">
                <GraduationCap className="size-4 text-[#6D28D9]" />
                Learner Demo
              </span>
              <Badge variant={learner ? "brand" : "secondary"}>
                {learner ? "Configured" : "Not Configured"}
              </Badge>
            </div>

            {learner ? (
              <div className="space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2">
                  <div className="min-w-0">
                    <span className="block text-[10px] font-semibold text-[#64748B] uppercase">
                      Email
                    </span>
                    <span className="block truncate font-medium text-[#171717]">
                      {learner.email}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    aria-label="Copy Learner email"
                    onClick={() => void handleCopy("learner-email", learner.email)}
                  >
                    {copiedKey === "learner-email" ? (
                      <Check className="text-[#16A34A]" />
                    ) : (
                      <Copy />
                    )}
                    <span>{copiedKey === "learner-email" ? "Copied" : "Copy"}</span>
                  </Button>
                </div>

                <div className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-2.5 py-2">
                  <div className="min-w-0">
                    <span className="block text-[10px] font-semibold text-[#64748B] uppercase">
                      Password
                    </span>
                    <span className="block truncate font-mono text-[#171717]">
                      {learner.password}
                    </span>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    aria-label="Copy Learner password"
                    onClick={() =>
                      void handleCopy("learner-password", learner.password)
                    }
                  >
                    {copiedKey === "learner-password" ? (
                      <Check className="text-[#16A34A]" />
                    ) : (
                      <Copy />
                    )}
                    <span>
                      {copiedKey === "learner-password" ? "Copied" : "Copy"}
                    </span>
                  </Button>
                </div>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[#64748B]">
                Demo credentials are not configured for Learner accounts in this
                environment. Use the Learner registration flow to create a learner
                account once enabled.
              </p>
            )}
          </div>

          <div className="space-y-2 pt-1">
            {learnerNotice && (
              <p className="text-[11px] font-medium text-[#B45309]">
                {learnerNotice}
              </p>
            )}
            {learner ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="w-full"
                disabled={isSubmitting}
                onClick={() => {
                  if (onLoginAsLearner) {
                    onLoginAsLearner(learner.email, learner.password);
                  } else {
                    setLearnerNotice(
                      "Learner portal authentication endpoint is pending backend rollout."
                    );
                  }
                }}
              >
                {loadingRole === "learner" ? (
                  <>
                    <Loader2 className="animate-spin" />
                    <span>Signing in as Learner...</span>
                  </>
                ) : (
                  "Login as Learner"
                )}
              </Button>
            ) : (
              <Link
                to="/learn/register"
                className={cn(
                  buttonVariants({ variant: "outline", size: "xs" }),
                  "w-full"
                )}
              >
                Register as Learner
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
