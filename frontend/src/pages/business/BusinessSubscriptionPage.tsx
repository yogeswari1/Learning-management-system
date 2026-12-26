import { useEffect, useState } from "react";
import { CheckCircle2, CreditCard, ShieldCheck, Users } from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  fetchTeams,
  type TeamRecord,
  type WorkspaceContextResponse,
} from "@/lib/business-api";
import { cn } from "@/lib/utils";

export function BusinessSubscriptionPage() {
  const ctx = useOutletContext<WorkspaceContextResponse>();
  const org = ctx.organization;
  const [teams, setTeams] = useState<TeamRecord[]>([]);

  useEffect(() => {
    fetchTeams()
      .then(setTeams)
      .catch(() => setTeams([]));
  }, []);

  const seatLimit = org?.seat_limit ?? 50;
  const usedSeats = org?.member_count ?? 0;
  const availableSeats = Math.max(0, seatLimit - usedSeats);
  const seatPct = Math.min(100, Math.round((usedSeats / Math.max(1, seatLimit)) * 100));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX Business · Billing & Licensing"
        title="Subscription & Seat Management"
        description="Monitor active employee seats, available seats (automatically freed when employees are deactivated), and group licence pools."
        actions={
          <Link
            to="/business/plans"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Compare Business Plans
          </Link>
        }
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="border-[#E2E8F0] bg-white lg:col-span-7">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2 text-base">
                <CreditCard className="size-4 text-[#6D28D9]" />
                <span>Current Business Plan</span>
              </CardTitle>
              <Badge variant="success" className="uppercase">
                {org?.subscription_status ?? "active"}
              </Badge>
            </div>
            <CardDescription>
              Subscription details for {org?.name ?? "your organization"}.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-lg border border-[#DDD6FE] bg-[#F5F3FF]/50 p-4">
              <p className="text-xs font-semibold text-[#6D28D9] uppercase">
                Active Plan
              </p>
              <p className="mt-1 text-xl font-extrabold text-[#171717]">
                {org?.plan_name || "HRX Business Enterprise (Placeholder)"}
              </p>
              <p className="mt-1 text-xs capitalize text-[#64748B]">
                Billing Cycle: {org?.billing_cycle || "annual"} · Organization Status:{" "}
                {org?.status || "active"}
              </p>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#171717]">
                  <Users className="size-4 text-[#6D28D9]" />
                  <span>Employee Seat Usage</span>
                </span>
                <span className="font-bold text-[#171717]">
                  {usedSeats} used · {availableSeats} available (of {seatLimit})
                </span>
              </div>
              <ProgressBar
                value={seatPct}
                showLabel={false}
                tone={seatPct >= 90 ? "warning" : "brand"}
              />
              <p className="text-[11px] text-[#64748B]">
                Deactivating an employee in People &amp; Teams immediately releases their seat back to the available pool.
              </p>
            </div>

            {teams.length > 0 && (
              <div className="space-y-2 border-t border-[#E2E8F0] pt-3">
                <p className="text-xs font-bold text-[#171717]">
                  Group Licence Pools ({teams.length})
                </p>
                <div className="space-y-2">
                  {teams.map((t) => (
                    <div
                      key={t.id}
                      className="flex items-center justify-between rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <span className="font-semibold text-[#171717]">{t.name}</span>
                      <span className="text-[#64748B]">
                        {t.member_count} active
                        {t.seat_limit ? ` / ${t.seat_limit} pool (${t.seats_available ?? 0} free)` : " (shared org pool)"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="flex flex-wrap gap-2 pt-2">
              <a
                href="/business#request-demo"
                className={cn(buttonVariants({ size: "sm" }))}
              >
                Upgrade Plan / Add Seats
              </a>
              <Link
                to="/business/dashboard/people"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Manage Active Members
              </Link>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4 text-[#6D28D9]" />
              <span>Included Plan Capabilities</span>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2.5 text-xs text-[#171717]">
            {[
              "Full Business Course Catalogue & Custom Company Courses",
              "Departments, Groups & Scoped Group Admin Permissions",
              "Course & Learning Path Assignments with Deadlines",
              "Interactive Coding Exercises, Assignments & Quizzes",
              "Department, Team & Individual Analytics + CSV Export",
              "Organization-Isolated Data, SSO & SCIM Readiness",
            ].map((item) => (
              <div key={item} className="flex items-start gap-2">
                <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#16A34A]" />
                <span>{item}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
