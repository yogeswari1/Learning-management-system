import { CheckCircle2, HelpCircle, ShieldCheck, Users } from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { BUSINESS_PLANS } from "@/data/businessPortalData";
import { cn } from "@/lib/utils";

const COMPARISON_ROWS = [
  {
    feature: "Business Course Catalogue Access",
    team: "Included",
    enterprise: "Included",
    ai: "Included",
  },
  {
    feature: "Interactive Coding Exercises (Monaco + Judge0)",
    team: "Included",
    enterprise: "Included",
    ai: "Included",
  },
  {
    feature: "Departments, Teams & Course Assignments",
    team: "Included",
    enterprise: "Included",
    ai: "Included",
  },
  {
    feature: "Custom Sequenced Learning Paths",
    team: "Up to 5 paths",
    enterprise: "Unlimited",
    ai: "Unlimited + AI Tracks",
  },
  {
    feature: "Department & Team Analytics + CSV Export",
    team: "Basic",
    enterprise: "Full + CSV Export",
    ai: "Full + Executive Briefings",
  },
  {
    feature: "SSO & Enterprise Governance Controls",
    team: "—",
    enterprise: "Configurable",
    ai: "Included",
  },
];

export function BusinessPlansPage() {
  return (
    <div className="bg-[#F8FAFC] text-[#171717]">
      {/* Hero */}
      <section className="border-b border-[#E2E8F0] bg-[#171717] py-14 text-white">
        <div className="mx-auto max-w-[1440px] px-4 text-center sm:px-6 lg:px-8">
          <Badge variant="brand" className="bg-[#6D28D9] text-white border-none">
            HRX Business · Subscription Plans (Placeholder)
          </Badge>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Flexible plans for teams and global enterprises
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-300">
            Configure seat capacity, learning paths, and analytics as your organization grows. All pricing shown below uses placeholder values ready for your final commercial tiers.
          </p>
        </div>
      </section>

      {/* Plan Cards */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-3">
          {BUSINESS_PLANS.map((plan) => (
            <Card
              key={plan.id}
              className={cn(
                "flex flex-col justify-between bg-white",
                plan.highlighted
                  ? "border-2 border-[#6D28D9] shadow-lg"
                  : "border-[#E2E8F0]"
              )}
            >
              <div>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant={plan.highlighted ? "brand" : "secondary"}>
                      {plan.badge}
                    </Badge>
                    <span className="text-xs font-semibold text-[#64748B]">
                      {plan.seatRange}
                    </span>
                  </div>
                  <CardTitle className="mt-3 text-xl">{plan.name}</CardTitle>
                  <p className="mt-2 text-2xl font-extrabold text-[#171717]">
                    {plan.priceLabel}
                  </p>
                  <p className="text-xs text-[#64748B]">{plan.billingNote}</p>
                  <CardDescription className="pt-2 text-xs">
                    {plan.description}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2.5">
                  {plan.features.map((feat) => (
                    <div
                      key={feat}
                      className="flex items-start gap-2 text-xs text-[#171717]"
                    >
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#6D28D9]" />
                      <span>{feat}</span>
                    </div>
                  ))}
                </CardContent>
              </div>

              <div className="p-6 pt-2">
                <a
                  href="/business#request-demo"
                  className={cn(
                    buttonVariants({
                      variant: plan.highlighted ? "default" : "outline",
                      size: "sm",
                    }),
                    "w-full"
                  )}
                >
                  {plan.ctaLabel}
                </a>
              </div>
            </Card>
          ))}
        </div>

        {/* Comparison Table */}
        <Card className="mt-12 border-[#E2E8F0] bg-white">
          <CardHeader>
            <CardTitle className="text-lg">Plan Comparison Matrix</CardTitle>
            <CardDescription>
              Compare employee access, learning paths, and analytics across HRX Business tiers.
            </CardDescription>
          </CardHeader>
          <CardContent className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                  <th className="py-3 pr-4 font-semibold">Feature</th>
                  <th className="py-3 pr-4 font-semibold">Team</th>
                  <th className="py-3 pr-4 font-semibold text-[#6D28D9]">
                    Enterprise
                  </th>
                  <th className="py-3 font-semibold">Enterprise AI Suite</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E8F0]">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature}>
                    <td className="py-3 pr-4 font-semibold text-[#171717]">
                      {row.feature}
                    </td>
                    <td className="py-3 pr-4 text-[#64748B]">{row.team}</td>
                    <td className="py-3 pr-4 font-medium text-[#171717]">
                      {row.enterprise}
                    </td>
                    <td className="py-3 text-[#64748B]">{row.ai}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>

        {/* Employee Access & Benefits */}
        <div className="mt-10 grid gap-5 md:grid-cols-3">
          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader>
              <Users className="size-5 text-[#6D28D9]" />
              <CardTitle className="text-base">Seamless Employee Access</CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-[#64748B]">
              Employees receive a secure token invitation, join their department and team, and immediately access assigned courses, learning paths, coding labs, and certificates.
            </CardContent>
          </Card>

          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader>
              <ShieldCheck className="size-5 text-[#6D28D9]" />
              <CardTitle className="text-base">Isolated Enterprise Workspaces</CardTitle>
            </CardHeader>
            <CardContent className="text-xs leading-relaxed text-[#64748B]">
              Every organization has dedicated member roles, seat limits, custom branding, and strict database isolation.
            </CardContent>
          </Card>

          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader>
              <HelpCircle className="size-5 text-[#6D28D9]" />
              <CardTitle className="text-base">Need Custom Seat Volume?</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs leading-relaxed text-[#64748B]">
              <p>
                Contact our enterprise team for custom seat provisioning and tailored onboarding.
              </p>
              <Link
                to="/business#request-demo"
                className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
              >
                Contact Sales
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
