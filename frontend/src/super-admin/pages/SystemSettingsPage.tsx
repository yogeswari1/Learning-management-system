import { useState, type FormEvent } from "react";
import { RotateCcw, Save } from "lucide-react";

import { useAuth } from "@/context/useAuth";
import {
  SaBadge,
  SaButton,
  SaNoticeBanner,
  SaPageHeader,
} from "@/super-admin/components/SaPrimitives";
import { SaLivePlatformSettingsPanel } from "@/super-admin/components/SaLiveOpsAndCommercialPanels";
import { createDefaultSettings } from "@/super-admin/data/demoData";
import { saActions, useSaPermission, useSaStore } from "@/super-admin/store/superAdminStore";
import type { SaSystemSettings } from "@/super-admin/types";
import { isValidEmail, isValidPhone } from "@/super-admin/utils/validation";

type SettingsTab = "general" | "academic" | "users" | "notifications" | "preferences";

export function SystemSettingsPage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";
  const canEdit = useSaPermission("settings", "edit");

  const [tab, setTab] = useState<SettingsTab>("general");
  const [draft, setDraft] = useState<SaSystemSettings>(store.settings);
  const [error, setError] = useState<string | null>(null);

  const isDirty = JSON.stringify(draft) !== JSON.stringify(store.settings);
  const sectionDirty = JSON.stringify(draft[tab]) !== JSON.stringify(store.settings[tab]);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    if (!draft.general.platformName.trim()) return setError("Platform name cannot be empty.");
    if (!isValidEmail(draft.general.supportEmail)) return setError("Enter a valid support email.");
    if (!isValidPhone(draft.general.contactPhone)) return setError("Enter a valid contact phone.");
    if (draft.users.sessionIdleMinutes < 5 || draft.users.sessionIdleMinutes > 1440) {
      return setError("Session idle timeout must be between 5 and 1440 minutes.");
    }
    if (draft.notifications.subscriptionExpiryNoticeDays < 1 || draft.notifications.subscriptionExpiryNoticeDays > 180) {
      return setError("Subscription expiry notice must be between 1 and 180 days.");
    }
    setError(null);
    saActions.saveSettings(draft, tab, actor);
  };

  const handleResetSection = () => {
    const defaultSection = createDefaultSettings()[tab];
    saActions.resetSettingsSection(tab, actor);
    setDraft((prev) => ({ ...prev, [tab]: defaultSection }));
    setError(null);
  };

  const handleDiscardChanges = () => {
    setDraft(store.settings);
    setError(null);
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      <SaPageHeader
        title="System Settings"
        description="Configure isolated Super Admin preferences with input validation, per-section reset, and audit logging."
        actions={
          <>
            {isDirty && (
              <SaBadge tone="warning">
                Unsaved {sectionDirty ? `(${tab})` : "changes"}
              </SaBadge>
            )}
            {isDirty && (
              <SaButton type="button" variant="outline" onClick={handleDiscardChanges}>
                Cancel Changes
              </SaButton>
            )}
            {canEdit && (
              <>
                <SaButton type="button" variant="outline" onClick={handleResetSection}>
                  <RotateCcw className="size-3.5" /> Reset Section
                </SaButton>
                <SaButton type="submit" disabled={!isDirty}>
                  <Save className="size-3.5" /> Save Settings
                </SaButton>
              </>
            )}
          </>
        }
      />

      <SaLivePlatformSettingsPanel />

      <SaNoticeBanner tone="info" title="Portal Theme Isolation & Simulated Policies">
        These settings affect ONLY the Super Admin Console (local prototype preferences). Student Portal and Instructor Portal themes, colors, UI layouts, and live Django authentication policies are strictly unaffected.
      </SaNoticeBanner>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">{error}</div>}

      <div className="sa-nav-scroll flex gap-1 overflow-x-auto border-b border-slate-200">
        {([
          { id: "general", label: "General Settings" },
          { id: "academic", label: "Academic Preferences" },
          { id: "users", label: "User Policies" },
          { id: "notifications", label: "Notifications" },
          { id: "preferences", label: "Administrative Preferences" },
        ] as const).map((t) => (
          <button key={t.id} type="button" onClick={() => setTab(t.id)} className={`border-b-2 px-4 py-2.5 text-xs font-bold whitespace-nowrap cursor-pointer ${tab === t.id ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500"}`}>
            {t.label}
          </button>
        ))}
      </div>

      <div className="sa-surface max-w-3xl space-y-4 p-6 text-xs">
        {tab === "general" && (
          <>
            <div><label className="mb-1 block font-semibold text-slate-700">Platform Name *</label><input className="sa-input" value={draft.general.platformName} onChange={(e) => setDraft({ ...draft, general: { ...draft.general, platformName: e.target.value } })} /></div>
            <div><label className="mb-1 block font-semibold text-slate-700">Organization Branding Label</label><input className="sa-input" value={draft.general.organizationBranding} onChange={(e) => setDraft({ ...draft, general: { ...draft.general, organizationBranding: e.target.value } })} /></div>
            <div><label className="mb-1 block font-semibold text-slate-700">Description</label><textarea rows={3} className="sa-textarea" value={draft.general.platformDescription} onChange={(e) => setDraft({ ...draft, general: { ...draft.general, platformDescription: e.target.value } })} /></div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><label className="mb-1 block font-semibold text-slate-700">Support Email *</label><input type="email" className="sa-input" value={draft.general.supportEmail} onChange={(e) => setDraft({ ...draft, general: { ...draft.general, supportEmail: e.target.value } })} /></div>
              <div><label className="mb-1 block font-semibold text-slate-700">Contact Phone</label><input className="sa-input" value={draft.general.contactPhone} onChange={(e) => setDraft({ ...draft, general: { ...draft.general, contactPhone: e.target.value } })} /></div>
            </div>
          </>
        )}
        {tab === "academic" && (
          <>
            <div><label className="mb-1 block font-semibold text-slate-700">Default Academic Year</label><input className="sa-input" value={draft.academic.defaultAcademicYear} onChange={(e) => setDraft({ ...draft, academic: { ...draft.academic, defaultAcademicYear: e.target.value } })} /></div>
            <div><label className="mb-1 block font-semibold text-slate-700">Default Category Group</label><input className="sa-input" value={draft.academic.defaultCategoryGroup} onChange={(e) => setDraft({ ...draft, academic: { ...draft.academic, defaultCategoryGroup: e.target.value } })} /></div>
            <label className="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" className="size-4 accent-indigo-600" checked={draft.academic.requireCourseReview} onChange={(e) => setDraft({ ...draft, academic: { ...draft.academic, requireCourseReview: e.target.checked } })} /><span>Require administrative review before publication</span></label>
          </>
        )}
        {tab === "users" && (
          <>
            <label className="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" className="size-4 accent-indigo-600" checked={draft.users.allowSelfRegistration} onChange={(e) => setDraft({ ...draft, users: { ...draft.users, allowSelfRegistration: e.target.checked } })} /><span>Allow self-registration policy (simulated prototype preference)</span></label>
            <label className="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" className="size-4 accent-indigo-600" checked={draft.users.requireEmailVerification} onChange={(e) => setDraft({ ...draft, users: { ...draft.users, requireEmailVerification: e.target.checked } })} /><span>Require email verification for new demo accounts (simulated)</span></label>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><label className="mb-1 block font-semibold text-slate-700">Default New Account Status</label><select className="sa-select" value={draft.users.defaultAccountStatus} onChange={(e) => setDraft({ ...draft, users: { ...draft.users, defaultAccountStatus: e.target.value as "active" | "pending" } })}><option value="active">Active</option><option value="pending">Pending Review</option></select></div>
              <div><label className="mb-1 block font-semibold text-slate-700">Session Idle Timeout (mins, simulated)</label><input type="number" className="sa-input" value={draft.users.sessionIdleMinutes} onChange={(e) => setDraft({ ...draft, users: { ...draft.users, sessionIdleMinutes: Number(e.target.value) } })} /></div>
            </div>
          </>
        )}
        {tab === "notifications" && (
          <>
            <label className="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" className="size-4 accent-indigo-600" checked={draft.notifications.inAppAnnouncementsEnabled} onChange={(e) => setDraft({ ...draft, notifications: { ...draft.notifications, inAppAnnouncementsEnabled: e.target.checked } })} /><span>Enable simulated in-app announcement delivery</span></label>
            <label className="flex items-center gap-2.5 cursor-pointer"><input type="checkbox" className="size-4 accent-indigo-600" checked={draft.notifications.securityAlertsEnabled} onChange={(e) => setDraft({ ...draft, notifications: { ...draft.notifications, securityAlertsEnabled: e.target.checked } })} /><span>Highlight pending security reviews in alerts</span></label>
            <div className="max-w-xs"><label className="mb-1 block font-semibold text-slate-700">Subscription Expiry Notice (days ahead)</label><input type="number" className="sa-input" value={draft.notifications.subscriptionExpiryNoticeDays} onChange={(e) => setDraft({ ...draft, notifications: { ...draft.notifications, subscriptionExpiryNoticeDays: Number(e.target.value) } })} /></div>
          </>
        )}
        {tab === "preferences" && (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div><label className="mb-1 block font-semibold text-slate-700">Date Format</label><select className="sa-select" value={draft.preferences.dateFormat} onChange={(e) => setDraft({ ...draft, preferences: { ...draft.preferences, dateFormat: e.target.value as SaSystemSettings["preferences"]["dateFormat"] } })}><option value="YYYY-MM-DD">YYYY-MM-DD</option><option value="DD/MM/YYYY">DD/MM/YYYY</option><option value="MMM DD, YYYY">MMM DD, YYYY</option></select></div>
            <div><label className="mb-1 block font-semibold text-slate-700">Default Table Rows Per Page</label><select className="sa-select" value={draft.preferences.rowsPerPage} onChange={(e) => setDraft({ ...draft, preferences: { ...draft.preferences, rowsPerPage: Number(e.target.value) } })}><option value={6}>6 rows</option><option value={8}>8 rows</option><option value={10}>10 rows</option><option value={20}>20 rows</option></select></div>
          </div>
        )}
      </div>
    </form>
  );
}
