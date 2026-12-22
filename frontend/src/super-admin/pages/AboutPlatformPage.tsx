import { BookOpen, GraduationCap, ShieldCheck } from "lucide-react";

import { SaBadge, SaPageHeader } from "@/super-admin/components/SaPrimitives";

export function AboutPlatformPage() {
  return (
    <div className="space-y-5">
      <SaPageHeader
        title="About Platform"
        description="Overview of HRX SOFTWARE SOLUTION Learning Management System architecture and portals."
      />

      <div className="sa-surface p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-600 to-violet-700 text-sm font-extrabold text-white">
              HRX
            </span>
            <div>
              <h2 className="text-lg font-bold text-slate-900">HRX SOFTWARE SOLUTION</h2>
              <p className="text-xs text-slate-500">Enterprise Learning Management System</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <SaBadge tone="accent">Version 2.0 Console</SaBadge>
            <SaBadge tone="success">Role-Separated Architecture</SaBadge>
          </div>
        </div>
        <p className="mt-4 max-w-3xl text-sm leading-relaxed text-slate-600">
          HRX SOFTWARE SOLUTION is a modular Learning Management System supporting a <strong>dual-market architecture</strong> across three independent portals:
        </p>
        <ul className="mt-2 max-w-3xl list-disc space-y-1 pl-5 text-xs leading-relaxed text-slate-600">
          <li><strong>Individual Learning Marketplace:</strong> Independent learners enroll, learn, track progress, and earn certificates without requiring an organization.</li>
          <li><strong>Organization Learning:</strong> Organizations manage memberships, teams, batch/cohort structures, and employee course assignments separately from personal enrollments.</li>
          <li><strong>Shared Course Ecosystem:</strong> One canonical course record can serve the marketplace only, organizations only, or both markets without duplicating course content.</li>
        </ul>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="sa-surface p-5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
            <ShieldCheck className="size-5" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">Super Admin Portal</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Local prototype governance console covering organizations, memberships, teams, independent marketplace learners, RBAC simulation, shared course availability, analytics, support, announcements, certificates, audit logs, security telemetry, and JSON backup validation.
          </p>
        </div>

        <div className="sa-surface p-5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
            <GraduationCap className="size-5" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">Instructor Portal</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Protected and unchanged. Dedicated to teaching, course creation, curriculum authoring, assessments, grading, student doubts, analytics, and classroom operations.
          </p>
        </div>

        <div className="sa-surface p-5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
            <BookOpen className="size-5" />
          </div>
          <h3 className="mt-3 text-sm font-bold text-slate-900">Student Portal</h3>
          <p className="mt-1 text-xs leading-relaxed text-slate-500">
            Protected and unchanged. Dedicated to course discovery, learning playback, assessments, assignments, attendance, progress tracking, certificates, and learner notifications.
          </p>
        </div>
      </div>

      <div className="sa-surface p-5 text-xs text-slate-500">
        © 2026 HRX SOFTWARE SOLUTION. All rights reserved. Built with isolated React, TypeScript, and scoped CSS modules to protect existing portal implementations.
      </div>
    </div>
  );
}
