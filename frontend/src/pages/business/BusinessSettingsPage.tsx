import { useEffect, useState, type FormEvent } from "react";
import { Bell, Building2, Loader2, ShieldCheck } from "lucide-react";
import { Link, useOutletContext } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  fetchBusinessNotifications,
  markBusinessNotificationsRead,
  sendBusinessDueReminders,
  updateOrganizationProfile,
  type BusinessNotificationRecord,
  type WorkspaceContextResponse,
} from "@/lib/business-api";
import { cn } from "@/lib/utils";

export function BusinessSettingsPage() {
  const ctx = useOutletContext<WorkspaceContextResponse>();
  const org = ctx.organization;

  const [name, setName] = useState(org?.name ?? "");
  const [logoUrl, setLogoUrl] = useState(org?.logo_url ?? "");
  const [industry, setIndustry] = useState(org?.industry ?? "");
  const [companySize, setCompanySize] = useState(org?.company_size ?? "");
  const [website, setWebsite] = useState(org?.website ?? "");
  const [contactEmail, setContactEmail] = useState(org?.contact_email ?? "");
  const [description, setDescription] = useState(org?.description ?? "");

  const [ssoEnabled, setSsoEnabled] = useState(Boolean(org?.sso_enabled));
  const [ssoProvider, setSsoProvider] = useState(org?.sso_provider ?? "");
  const [ssoMetadataUrl, setSsoMetadataUrl] = useState(org?.sso_metadata_url ?? "");
  const [scimEnabled, setScimEnabled] = useState(Boolean(org?.scim_enabled));
  const [lmsIntegrationProvider, setLmsIntegrationProvider] = useState(
    org?.lms_integration_provider ?? ""
  );
  const [allowSelfEnrollment, setAllowSelfEnrollment] = useState(
    org?.allow_self_enrollment ?? true
  );
  const [digestFrequency, setDigestFrequency] = useState(
    org?.digest_frequency ?? "weekly"
  );

  const [notifications, setNotifications] = useState<BusinessNotificationRecord[]>([]);
  const [sendingReminders, setSendingReminders] = useState(false);

  useEffect(() => {
    fetchBusinessNotifications()
      .then(setNotifications)
      .catch(() => setNotifications([]));
  }, []);

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    setErrorMsg(null);
    try {
      await updateOrganizationProfile({
        name: name.trim(),
        logo_url: logoUrl.trim(),
        industry: industry.trim(),
        company_size: companySize.trim(),
        website: website.trim(),
        contact_email: contactEmail.trim(),
        description: description.trim(),
        sso_enabled: ssoEnabled,
        sso_provider: ssoProvider.trim(),
        sso_metadata_url: ssoMetadataUrl.trim(),
        scim_enabled: scimEnabled,
        lms_integration_provider: lmsIntegrationProvider.trim(),
        allow_self_enrollment: allowSelfEnrollment,
        digest_frequency: digestFrequency,
      });
      setFeedback("Organization settings saved successfully.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save organization settings."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX Business · Administration"
        title="Organization Settings"
        description="Configure organization profile, branding, user access policies, and workspace preferences."
        actions={
          <Link
            to="/business/dashboard/people"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Manage Departments &amp; Teams
          </Link>
        }
      />

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-[#16A34A]"
        >
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
        >
          {errorMsg}
        </div>
      )}

      <form onSubmit={(e) => void handleSave(e)} className="grid gap-6 lg:grid-cols-12">
        <Card className="border-[#E2E8F0] bg-white lg:col-span-7">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Building2 className="size-4 text-[#6D28D9]" />
              <span>Organization Profile &amp; Branding</span>
            </CardTitle>
            <CardDescription>
              Company identity displayed across your organization workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="set-name">Organization Name</Label>
                <Input
                  id="set-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-logo">Brand Logo URL</Label>
                <Input
                  id="set-logo"
                  value={logoUrl}
                  onChange={(e) => setLogoUrl(e.target.value)}
                  placeholder="https://company.com/logo.png"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="set-industry">Industry</Label>
                <Input
                  id="set-industry"
                  value={industry}
                  onChange={(e) => setIndustry(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-size">Company Size</Label>
                <Input
                  id="set-size"
                  value={companySize}
                  onChange={(e) => setCompanySize(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="set-email">Contact Email</Label>
                <Input
                  id="set-email"
                  type="email"
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-web">Company Website</Label>
              <Input
                id="set-web"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://company.com"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="set-desc">Organization Description</Label>
              <Textarea
                id="set-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white lg:col-span-5">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <ShieldCheck className="size-4 text-[#6D28D9]" />
              <span>User Access &amp; Preferences</span>
            </CardTitle>
            <CardDescription>
              Control authentication, self-enrollment, and summary notifications.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-xs">
            <label className="flex items-start gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <input
                type="checkbox"
                checked={ssoEnabled}
                onChange={(e) => setSsoEnabled(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong className="block text-[#171717]">
                  Require Enterprise SSO
                </strong>
                <span className="text-[#64748B]">
                  Enforce single sign-on policy flag for organization members.
                </span>
              </span>
            </label>

            <label className="flex items-start gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <input
                type="checkbox"
                checked={allowSelfEnrollment}
                onChange={(e) => setAllowSelfEnrollment(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong className="block text-[#171717]">
                  Allow Employee Self-Enrollment
                </strong>
                <span className="text-[#64748B]">
                  Let employees browse and enroll in Business Catalogue courses independently.
                </span>
              </span>
            </label>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="set-sso-provider">SSO Provider</Label>
                <Input
                  id="set-sso-provider"
                  value={ssoProvider}
                  onChange={(e) => setSsoProvider(e.target.value)}
                  placeholder="Okta / Azure AD / Google"
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="set-lms-provider">LMS Integration</Label>
                <Input
                  id="set-lms-provider"
                  value={lmsIntegrationProvider}
                  onChange={(e) => setLmsIntegrationProvider(e.target.value)}
                  placeholder="Workday / SuccessFactors"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="set-sso-url">SAML Metadata URL</Label>
              <Input
                id="set-sso-url"
                type="url"
                value={ssoMetadataUrl}
                onChange={(e) => setSsoMetadataUrl(e.target.value)}
                placeholder="https://idp.company.com/metadata.xml"
              />
            </div>

            <label className="flex items-start gap-2.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3">
              <input
                type="checkbox"
                checked={scimEnabled}
                onChange={(e) => setScimEnabled(e.target.checked)}
                className="mt-0.5"
              />
              <span>
                <strong className="block text-[#171717]">
                  Enable SCIM Directory Sync
                </strong>
                <span className="text-[#64748B]">
                  Automate user &amp; group provisioning with your identity provider.
                </span>
              </span>
            </label>

            <div className="space-y-1.5">
              <Label htmlFor="set-digest">Learning Digest Frequency</Label>
              <Select
                id="set-digest"
                value={digestFrequency}
                onChange={(e) => setDigestFrequency(e.target.value)}
              >
                <option value="daily">Daily Summary</option>
                <option value="weekly">Weekly Summary</option>
                <option value="monthly">Monthly Summary</option>
                <option value="off">Disabled</option>
              </Select>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                size="sm"
                disabled={saving || !ctx.is_org_admin}
                className="w-full"
              >
                {saving && <Loader2 className="animate-spin" />}
                <span>Save Organization Settings</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>

      <Card className="border-[#E2E8F0] bg-white">
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Bell className="size-4 text-[#6D28D9]" />
              <span>Notifications &amp; Due-Date Reminders ({notifications.length})</span>
            </CardTitle>
            <CardDescription>
              Send due-date reminders for pending assignments and review workspace notifications.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2">
            {ctx.can_manage && (
              <Button
                type="button"
                size="xs"
                disabled={sendingReminders}
                onClick={() => {
                  setSendingReminders(true);
                  void sendBusinessDueReminders()
                    .then((res) => {
                      setFeedback(`Sent ${res.sent_count} assignment due-date reminder(s).`);
                      return fetchBusinessNotifications().then(setNotifications);
                    })
                    .catch((err) =>
                      setErrorMsg(
                        err instanceof Error ? err.message : "Failed to send reminders."
                      )
                    )
                    .finally(() => setSendingReminders(false));
                }}
              >
                {sendingReminders && <Loader2 className="animate-spin" />}
                <span>Send Due-Date Reminders</span>
              </Button>
            )}
            <Button
              type="button"
              size="xs"
              variant="outline"
              onClick={() => {
                void markBusinessNotificationsRead().then(() =>
                  fetchBusinessNotifications().then(setNotifications)
                );
              }}
            >
              Mark All Read
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-2">
          {notifications.length === 0 ? (
            <p className="text-xs text-[#64748B]">No workspace notifications yet.</p>
          ) : (
            notifications.slice(0, 8).map((n) => (
              <div
                key={n.id}
                className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
              >
                <div>
                  <p className="font-semibold text-[#171717]">{n.title}</p>
                  <p className="text-[#64748B]">{n.message}</p>
                </div>
                <Badge variant={n.is_read ? "secondary" : "brand"}>
                  {n.is_read ? "Read" : "New"}
                </Badge>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
