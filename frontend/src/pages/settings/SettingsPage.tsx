import { useState } from "react";
import {
  ArrowLeft,
  Bell,
  BookOpen,
  Building2,
  CheckCircle2,
  CreditCard,
  Lock,
  Save,
  Settings as SettingsIcon,
  ShieldCheck,
} from "lucide-react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { Switch } from "@/components/shared/Switch";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { Label } from "@/components/ui/label";
import {
  SampleDataBadge,
  SampleDataNotice,
} from "@/components/ui/sample-data-badge";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/context/useAuth";
import { getSampleSettingsDefaults } from "@/data/sampleData/sampleDataService";
import { cn } from "@/lib/utils";

type SettingsSection = "general" | "security" | "catalog" | "notifications";

const SETTINGS_SECTIONS: readonly {
  id: SettingsSection;
  label: string;
  description: string;
}[] = [
  {
    id: "general",
    label: "General Portal",
    description: "Brand identity, localization, and billing currency",
  },
  {
    id: "security",
    label: "Security & JWT",
    description: "Super Admin access policy and token lifecycle",
  },
  {
    id: "catalog",
    label: "Catalog & Enrollments",
    description: "Course defaults, pagination, and enrollment rules",
  },
  {
    id: "notifications",
    label: "Notifications & Email",
    description: "Administrative alerts and learner email triggers",
  },
];

export function SettingsPage() {
  const { user } = useAuth();
  const initialDefaults = getSampleSettingsDefaults();

  const [activeSection, setActiveSection] =
    useState<SettingsSection>("general");
  const [portalName, setPortalName] = useState(initialDefaults.portalName);
  const [supportEmail, setSupportEmail] = useState(
    initialDefaults.supportEmail
  );
  const [defaultCurrency, setDefaultCurrency] = useState(
    initialDefaults.defaultCurrency
  );
  const [defaultTimezone, setDefaultTimezone] = useState(
    initialDefaults.defaultTimezone
  );
  const [allowManualEnrollments, setAllowManualEnrollments] = useState(
    initialDefaults.allowManualEnrollments
  );
  const [autoIssueCertificates, setAutoIssueCertificates] = useState(
    initialDefaults.autoIssueCertificates
  );
  const [notifyOnEnrollment, setNotifyOnEnrollment] = useState(
    initialDefaults.notifyOnEnrollment
  );
  const [notifyOnCompletion, setNotifyOnCompletion] = useState(
    initialDefaults.notifyOnCompletion
  );
  const [notifyOnBillingEvent, setNotifyOnBillingEvent] = useState(
    initialDefaults.notifyOnBillingEvent
  );
  const [localSavedMessage, setLocalSavedMessage] = useState<string | null>(
    null
  );

  const settingsKpis: KpiMetricItem[] = [
    {
      id: "portal-identity",
      label: "Portal Identity",
      value: portalName || "HRX LMS",
      caption: "Super Admin control plane",
      icon: Building2,
      badgeText: "Active",
      badgeVariant: "teal",
      isAvailable: true,
    },
    {
      id: "auth-policy",
      label: "Auth Policy",
      value: "JWT + Rotation",
      caption: "Real backend security enforced",
      icon: ShieldCheck,
      badgeText: "Enforced",
      badgeVariant: "success",
      isAvailable: true,
    },
    {
      id: "billing-currency",
      label: "Billing Currency",
      value: defaultCurrency,
      caption: "Sample catalog default",
      icon: CreditCard,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "notification-gateway",
      label: "Email Alerts",
      value: notifyOnEnrollment || notifyOnCompletion ? "Enabled" : "Paused",
      caption: "Sample notification toggles",
      icon: Bell,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
  ];

  const handleSampleSave = () => {
    setLocalSavedMessage(
      "Updated local preview state only — backend settings endpoint is not connected and no real authentication or database settings were modified."
    );
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Platform Configuration"
        title="Settings"
        description="Manage global portal preferences, Super Admin security posture, catalog defaults, and system notifications."
        actions={
          <>
            <Link
              to="/"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              <ArrowLeft className="text-[#6D28D9]" />
              <span>Back to Dashboard</span>
            </Link>
            <Button variant="default" size="sm" onClick={handleSampleSave}>
              <Save />
              <span>Save Preview</span>
            </Button>
          </>
        }
      />

      <KpiCardGrid
        items={settingsKpis}
        ariaLabel="Platform settings summary"
        showInlineBadges={false}
      />

      <SampleDataNotice
        endpoint="/api/v1/settings/"
        summaryText="Displaying sample portal configuration defaults alongside real JWT authentication posture. Changes stay local in memory only."
      />

      {localSavedMessage && (
        <div
          role="status"
          className="rounded-xl border border-success/30 bg-success-muted px-4 py-3 text-xs text-success-foreground"
        >
          {localSavedMessage}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Section Navigation */}
        <Card className="h-fit lg:col-span-4">
          <CardHeader className="border-b border-[#E2E8F0] pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717]">
              <SettingsIcon className="size-4 text-[#6D28D9]" />
              <span>Configuration Sections</span>
            </CardTitle>
            <CardDescription className="text-xs text-[#64748B]">
              Select a domain to inspect or configure
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-1.5 p-3">
            {SETTINGS_SECTIONS.map((section) => {
              const active = activeSection === section.id;
              return (
                <button
                  key={section.id}
                  type="button"
                  onClick={() => setActiveSection(section.id)}
                  className={cn(
                    "w-full rounded-lg border px-3.5 py-2.5 text-left transition-colors",
                    active
                      ? "border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]"
                      : "border-transparent bg-transparent text-[#64748B] hover:bg-[#F8FAFC] hover:text-[#171717]"
                  )}
                >
                  <p className="text-xs font-semibold">{section.label}</p>
                  <p
                    className={cn(
                      "mt-0.5 text-[11px]",
                      active ? "text-[#6D28D9]/80" : "text-[#64748B]"
                    )}
                  >
                    {section.description}
                  </p>
                </button>
              );
            })}
          </CardContent>
        </Card>

        {/* Active Configuration Panel */}
        <div className="space-y-6 lg:col-span-8">
          {activeSection === "general" && (
            <Card className="gap-0 overflow-hidden py-0">
              <CardHeader className="flex flex-row items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
                <div>
                  <CardTitle className="text-base font-bold text-[#171717]">
                    General Portal
                  </CardTitle>
                  <CardDescription className="text-xs text-[#64748B]">
                    Core branding, localization, and billing defaults
                  </CardDescription>
                </div>
                <SampleDataBadge />
              </CardHeader>

              <CardContent className="space-y-5 px-6 py-6">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="settings-portal-name">Portal Name</Label>
                    <Input
                      id="settings-portal-name"
                      value={portalName}
                      onChange={(e) => setPortalName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="settings-support-email">
                      Support Email
                    </Label>
                    <Input
                      id="settings-support-email"
                      type="email"
                      value={supportEmail}
                      onChange={(e) => setSupportEmail(e.target.value)}
                    />
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="settings-timezone">Default Timezone</Label>
                    <Select
                      id="settings-timezone"
                      value={defaultTimezone}
                      onChange={(e) => setDefaultTimezone(e.target.value)}
                    >
                      <option value="UTC">UTC (Coordinated Universal Time)</option>
                      <option value="America/New_York">America/New_York</option>
                      <option value="Europe/London">Europe/London</option>
                      <option value="Asia/Kolkata">Asia/Kolkata</option>
                    </Select>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="settings-currency">Default Currency</Label>
                    <Select
                      id="settings-currency"
                      value={defaultCurrency}
                      onChange={(e) => setDefaultCurrency(e.target.value)}
                    >
                      <option value="USD">USD ($)</option>
                      <option value="EUR">EUR (€)</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="INR">INR (₹)</option>
                    </Select>
                  </div>
                </div>
              </CardContent>

              <CardFooter className="flex items-center justify-between border-t border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4 text-xs text-[#64748B]">
                <span>Local preview edits only (not sent to backend)</span>
                <Button size="sm" onClick={handleSampleSave}>
                  <Save />
                  <span>Save General Settings</span>
                </Button>
              </CardFooter>
            </Card>
          )}

          {activeSection === "security" && (
            <Card className="gap-0 overflow-hidden py-0">
              <CardHeader className="flex flex-row items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
                <div>
                  <CardTitle className="text-base font-bold text-[#171717]">
                    Security &amp; JWT Access Policy
                  </CardTitle>
                  <CardDescription className="text-xs text-[#64748B]">
                    Live Super Admin session posture enforced by Django
                  </CardDescription>
                </div>
                <Badge variant="success">
                  <CheckCircle2 />
                  Enforced
                </Badge>
              </CardHeader>

              <CardContent className="space-y-4 px-6 py-6 text-xs">
                <div className="grid gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 sm:grid-cols-2">
                  <div>
                    <p className="text-[#64748B]">Authenticated Account</p>
                    <p className="mt-1 font-semibold text-[#171717]">
                      {user?.full_name || "Super Administrator"}
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      {user?.email ?? "--"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[#64748B]">Access Enforcement</p>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      <Badge variant="brand">Super Admin Only</Badge>
                      <Badge variant="success">Refresh Rotation</Badge>
                      <Badge variant="outline">Signup Disabled</Badge>
                    </div>
                  </div>
                </div>

                <div className="flex items-center justify-between rounded-xl border border-[#E2E8F0] p-4">
                  <div className="flex items-start gap-2.5">
                    <Lock className="mt-0.5 size-4 text-[#6D28D9]" />
                    <div>
                      <p className="font-semibold text-[#171717]">
                        Token Blacklist &amp; Revocation
                      </p>
                      <p className="text-[#64748B]">
                        Logout revokes refresh tokens via SimpleJWT token
                        blacklist. Real authentication settings remain unchanged.
                      </p>
                    </div>
                  </div>
                  <Badge variant="success">Active</Badge>
                </div>
              </CardContent>
            </Card>
          )}

          {activeSection === "catalog" && (
            <Card className="gap-0 overflow-hidden py-0">
              <CardHeader className="flex flex-row items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
                <div>
                  <CardTitle className="text-base font-bold text-[#171717]">
                    Catalog &amp; Enrollment Policies
                  </CardTitle>
                  <CardDescription className="text-xs text-[#64748B]">
                    Pagination, manual enrollment defaults, and completion rules
                  </CardDescription>
                </div>
                <SampleDataBadge />
              </CardHeader>

              <CardContent className="space-y-3 px-6 py-6 text-xs">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div className="flex items-start gap-2.5">
                    <BookOpen className="mt-0.5 size-4 text-[#6D28D9]" />
                    <div>
                      <p className="font-semibold text-[#171717]">
                        Default Table Pagination
                      </p>
                      <p className="text-[#64748B]">
                        Catalog, Learners, and Enrollments request{" "}
                        {initialDefaults.defaultPageSize} records per page.
                      </p>
                    </div>
                  </div>
                  <Badge variant="brand">
                    {initialDefaults.defaultPageSize} / page
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div>
                    <p className="font-semibold text-[#171717]">
                      Allow Manual Super Admin Enrollments
                    </p>
                    <p className="text-[#64748B]">
                      Permit assigning existing learners directly to courses.
                    </p>
                  </div>
                  <Switch
                    checked={allowManualEnrollments}
                    onChange={setAllowManualEnrollments}
                    ariaLabel="Allow Manual Super Admin Enrollments"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div>
                    <p className="font-semibold text-[#171717]">
                      Auto-Issue Completion Certificates
                    </p>
                    <p className="text-[#64748B]">
                      Automatically issue credential on 100% progress &amp;{" "}
                      {initialDefaults.defaultPassingScore}% pass score.
                    </p>
                  </div>
                  <Switch
                    checked={autoIssueCertificates}
                    onChange={setAutoIssueCertificates}
                    ariaLabel="Auto-Issue Completion Certificates"
                  />
                </div>
              </CardContent>
            </Card>
          )}

          {activeSection === "notifications" && (
            <Card className="gap-0 overflow-hidden py-0">
              <CardHeader className="flex flex-row items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
                <div>
                  <CardTitle className="text-base font-bold text-[#171717]">
                    Notifications &amp; Email Triggers
                  </CardTitle>
                  <CardDescription className="text-xs text-[#64748B]">
                    Sender: {initialDefaults.smtpSenderAddress}
                  </CardDescription>
                </div>
                <SampleDataBadge />
              </CardHeader>

              <CardContent className="space-y-3 px-6 py-6 text-xs">
                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div>
                    <p className="font-semibold text-[#171717]">
                      Enrollment Confirmation Emails
                    </p>
                    <p className="text-[#64748B]">
                      Notify learners upon manual or paid course enrollment.
                    </p>
                  </div>
                  <Switch
                    checked={notifyOnEnrollment}
                    onChange={setNotifyOnEnrollment}
                    ariaLabel="Enrollment Confirmation Emails"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div>
                    <p className="font-semibold text-[#171717]">
                      Course Completion &amp; Certificate Dispatch
                    </p>
                    <p className="text-[#64748B]">
                      Email verification link when a credential is issued.
                    </p>
                  </div>
                  <Switch
                    checked={notifyOnCompletion}
                    onChange={setNotifyOnCompletion}
                    ariaLabel="Course Completion & Certificate Dispatch"
                  />
                </div>

                <div className="flex items-center justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                  <div>
                    <p className="font-semibold text-[#171717]">
                      Payment Receipt &amp; Refund Alerts
                    </p>
                    <p className="text-[#64748B]">
                      Send billing receipts for settled or refunded orders.
                    </p>
                  </div>
                  <Switch
                    checked={notifyOnBillingEvent}
                    onChange={setNotifyOnBillingEvent}
                    ariaLabel="Payment Receipt & Refund Alerts"
                  />
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
