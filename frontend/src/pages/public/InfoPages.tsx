import type { ReactNode } from "react";
import { ArrowLeft, Mail, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";

function InfoPageShell({
  eyebrow,
  title,
  subtitle,
  children,
}: {
  eyebrow: string;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="text-[11px] font-bold tracking-[0.12em] text-[#6D28D9] uppercase">
            {eyebrow}
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#171717] sm:text-3xl">
            {title}
          </h1>
          <p className="text-sm text-[#64748B]">{subtitle}</p>
        </div>

        <Link
          to="/welcome"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          <ArrowLeft className="text-[#6D28D9]" />
          <span>Back to Home</span>
        </Link>
      </div>

      <Card>
        <CardContent className="space-y-4 p-6 text-sm leading-relaxed text-[#171717]">
          {children}
        </CardContent>
      </Card>
    </div>
  );
}

export function AboutPage() {
  return (
    <InfoPageShell
      eyebrow="HRX LMS · Platform Overview"
      title="About HRX LMS"
      subtitle="Enterprise-focused dual-portal learning platform designed for clarity and governance."
    >
      <p>
        HRX LMS is structured strictly around two dedicated portals: a centralized{" "}
        <strong>Super Admin Portal</strong> for curriculum governance, learner
        operations, assessments, and certification oversight, and a focused{" "}
        <strong>Learner Portal</strong> for structured course completion.
      </p>
      <p className="text-[#64748B]">
        Every catalog, enrollment, evaluation, and credential module is built to
        integrate cleanly with PostgreSQL and Django REST Framework APIs.
      </p>
    </InfoPageShell>
  );
}

export function ContactPage() {
  return (
    <InfoPageShell
      eyebrow="HRX LMS · Support"
      title="Contact Us"
      subtitle="Reach HRX LMS platform administrators for enrollment assistance or enterprise inquiries."
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          <div className="flex items-center gap-2 font-bold text-[#171717]">
            <Mail className="size-4 text-[#6D28D9]" />
            <span>Platform Support</span>
          </div>
          <p className="mt-1.5 text-xs text-[#64748B]">
            For learner access, course enrollment questions, or technical help,
            contact your organization&apos;s designated LMS Super Administrator.
          </p>
        </div>
        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
          <div className="flex items-center gap-2 font-bold text-[#171717]">
            <ShieldCheck className="size-4 text-[#6D28D9]" />
            <span>Admin Provisioning</span>
          </div>
          <p className="mt-1.5 text-xs text-[#64748B]">
            Super Admin accounts are provisioned strictly through secure CLI
            operations and never through public web signup forms.
          </p>
        </div>
      </div>
    </InfoPageShell>
  );
}

export function PrivacyPolicyPage() {
  return (
    <InfoPageShell
      eyebrow="HRX LMS · Governance"
      title="Privacy Policy"
      subtitle="How HRX LMS handles learner accounts, authentication tokens, and learning records."
    >
      <p>
        HRX LMS stores account identities, course enrollments, assessment
        results, and certificate records strictly for authorized learning
        administration and completion verification.
      </p>
      <p className="text-[#64748B]">
        Authentication sessions rely on rotating JSON Web Tokens with server-side
        revocation upon logout. Super Admin registration is restricted to CLI
        provisioning, and sensitive credentials are never exposed publicly.
      </p>
    </InfoPageShell>
  );
}

export function TermsPage() {
  return (
    <InfoPageShell
      eyebrow="HRX LMS · Governance"
      title="Terms and Conditions"
      subtitle="Platform usage terms for learners and authorized Super Administrators."
    >
      <p>
        Access to HRX LMS learning content, assessments, and certificates is
        governed by your active enrollment status and role permissions across the
        Super Admin and Learner portals.
      </p>
      <p className="text-[#64748B]">
        Certificates are issued solely when course completion and evaluation
        criteria are satisfied in accordance with enterprise training policies.
      </p>
    </InfoPageShell>
  );
}
