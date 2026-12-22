import { useState, type FormEvent } from "react";
import { KeyRound, Save, ShieldCheck } from "lucide-react";

import { useAuth } from "@/context/useAuth";
import {
  SaBadge,
  SaButton,
  SaNoticeBanner,
  SaPageHeader,
  SaSourceBadge,
} from "@/super-admin/components/SaPrimitives";
import { pushSaToast, saActions, useSaStore } from "@/super-admin/store/superAdminStore";
import { isValidEmail, isValidPhone } from "@/super-admin/utils/validation";

export function AdminProfilePage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";

  const [prefs, setPrefs] = useState(store.adminPreferences);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [passwords, setPasswords] = useState({ current: "", next: "", confirm: "" });
  const [pwError, setPwError] = useState<string | null>(null);

  const handleSaveProfile = (e: FormEvent) => {
    e.preventDefault();
    if (!prefs.displayName.trim()) return setProfileError("Display name is required.");
    if (prefs.email && !isValidEmail(prefs.email)) return setProfileError("Enter a valid email address.");
    if (!isValidPhone(prefs.phone)) return setProfileError("Enter a valid phone number.");
    setProfileError(null);
    saActions.saveAdminPreferences(prefs, actor);
  };

  const handlePasswordSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!passwords.current || !passwords.next) return setPwError("Current and new passwords are required.");
    if (passwords.next.length < 8) return setPwError("New password must be at least 8 characters long.");
    if (passwords.next !== passwords.confirm) return setPwError("Passwords do not match.");
    setPwError(null);
    setPasswords({ current: "", next: "", confirm: "" });
    pushSaToast({
      type: "info",
      title: "Password NOT stored locally",
      message: "Plain-text passwords are never saved. Existing Django auth flow remains intact.",
    });
  };

  const profileActivity = store.auditLogs.filter(
    (l) => l.performedBy === actor || l.source === "recorded_session"
  );

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Admin Profile"
        description="Manage permitted display preferences, validate profile fields, and review your recorded administrative actions."
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <div className="sa-surface p-5">
            <div className="flex items-center gap-3">
              <span className="flex size-12 items-center justify-center rounded-2xl bg-indigo-600 text-base font-bold text-white">
                {(prefs.displayName[0] || user?.email?.[0] || "S").toUpperCase()}
              </span>
              <div>
                <h2 className="text-base font-bold text-slate-900">{user?.full_name || prefs.displayName}</h2>
                <p className="text-xs text-slate-500">{user?.email ?? prefs.email}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <SaBadge tone="violet"><ShieldCheck className="size-3" /> Super Admin</SaBadge>
              <SaBadge tone="success">Active Session</SaBadge>
            </div>
            <dl className="mt-4 divide-y divide-slate-100 rounded-xl border border-slate-200 text-xs">
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Admin ID</dt><dd className="font-mono">{user?.id?.slice(0, 12) || "SA-0001"}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Department</dt><dd>{prefs.department}</dd></div>
              <div className="flex justify-between px-3.5 py-2.5"><dt className="text-slate-500">Timezone</dt><dd>{prefs.timezone}</dd></div>
            </dl>
          </div>

          <form onSubmit={handlePasswordSubmit} className="sa-surface space-y-3 p-5 text-xs">
            <div className="flex items-center gap-2"><KeyRound className="size-4 text-indigo-600" /><h3 className="text-sm font-bold text-slate-900">Change Password</h3></div>
            <SaNoticeBanner tone="info" title="Security Rule">Validates strength locally; never stores plain-text passwords or alters live Django authentication.</SaNoticeBanner>
            {pwError && <p className="font-medium text-red-600">{pwError}</p>}
            <input type="password" className="sa-input" placeholder="Current password" value={passwords.current} onChange={(e) => setPasswords({ ...passwords, current: e.target.value })} />
            <input type="password" className="sa-input" placeholder="New password (min 8 chars)" value={passwords.next} onChange={(e) => setPasswords({ ...passwords, next: e.target.value })} />
            <input type="password" className="sa-input" placeholder="Confirm new password" value={passwords.confirm} onChange={(e) => setPasswords({ ...passwords, confirm: e.target.value })} />
            <SaButton type="submit" variant="outline">Validate Password</SaButton>
          </form>
        </div>

        <div className="space-y-4 lg:col-span-7">
          <form onSubmit={handleSaveProfile} className="sa-surface space-y-3 p-5 text-xs">
            <h3 className="text-sm font-bold text-slate-900">Edit Permitted Profile Details</h3>
            {profileError && <p className="rounded-lg bg-red-50 px-3 py-2 text-red-700">{profileError}</p>}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div><label className="mb-1 block font-semibold text-slate-700">Display Name *</label><input className="sa-input" value={prefs.displayName} onChange={(e) => setPrefs({ ...prefs, displayName: e.target.value })} /></div>
              <div><label className="mb-1 block font-semibold text-slate-700">Title</label><input className="sa-input" value={prefs.title} onChange={(e) => setPrefs({ ...prefs, title: e.target.value })} /></div>
              <div><label className="mb-1 block font-semibold text-slate-700">Department</label><input className="sa-input" value={prefs.department} onChange={(e) => setPrefs({ ...prefs, department: e.target.value })} /></div>
              <div><label className="mb-1 block font-semibold text-slate-700">Phone</label><input className="sa-input" value={prefs.phone} onChange={(e) => setPrefs({ ...prefs, phone: e.target.value })} /></div>
            </div>
            <SaButton type="submit"><Save className="size-3.5" /> Save Preferences</SaButton>
          </form>

          <div className="sa-surface p-5">
            <h3 className="mb-3 text-sm font-bold text-slate-900">My Recent Activity ({profileActivity.length})</h3>
            {profileActivity.length === 0 ? (
              <p className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-4 py-6 text-center text-xs text-slate-500">
                No recent administrative activity recorded in this session yet.
              </p>
            ) : (
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead><tr><th>Audit ID</th><th>Action</th><th>Entity</th><th>Source</th><th>Time</th></tr></thead>
                <tbody>
                  {profileActivity.slice(0, 8).map((log) => (
                    <tr key={log.id}>
                      <td className="font-mono text-[11px] text-slate-500">{log.auditCode}</td>
                      <td className="font-mono text-[11px] font-semibold text-indigo-700">{log.action}</td>
                      <td className="max-w-[160px] truncate">{log.affectedEntity}</td>
                      <td><SaSourceBadge source={log.source} /></td>
                      <td className="text-xs text-slate-500 whitespace-nowrap">{log.timestamp}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
