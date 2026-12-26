import { useState, type FormEvent } from "react";
import { Lock, Plus, Save, ShieldCheck, Trash2 } from "lucide-react";

import { useAuth } from "@/context/useAuth";
import {
  SaBadge,
  SaButton,
  SaConfirmDialog,
  SaModal,
  SaNoticeBanner,
  SaPageHeader,
} from "@/super-admin/components/SaPrimitives";
import { SaLivePlatformRolesPanel } from "@/super-admin/components/SaLiveDirectoryPanels";
import { PERMISSION_CATEGORIES } from "@/super-admin/data/demoData";
import { saActions, saSelectors, useSaPermission, useSaStore } from "@/super-admin/store/superAdminStore";
import type { SaPermissionActionSet, SaPermissionCategory } from "@/super-admin/types";

const ACTIONS: readonly (keyof SaPermissionActionSet)[] = [
  "view",
  "create",
  "edit",
  "approve",
  "export",
];

export function RolesPermissionsPage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";
  const canCreate = useSaPermission("roles", "create");
  const canEdit = useSaPermission("roles", "edit");

  const [selectedId, setSelectedId] = useState(store.roles[1]?.id ?? store.roles[0]?.id ?? "");
  const selectedRole = store.roles.find((r) => r.id === selectedId) ?? store.roles[0];

  const [draftPerms, setDraftPerms] = useState<Record<SaPermissionCategory, SaPermissionActionSet> | null>(null);
  const activePerms = draftPerms ?? selectedRole.permissions;

  const [newRoleOpen, setNewRoleOpen] = useState(false);
  const [roleName, setRoleName] = useState("");
  const [roleDesc, setRoleDesc] = useState("");
  const [roleError, setRoleError] = useState<string | null>(null);
  const [deleteTargetId, setDeleteTargetId] = useState<string | null>(null);

  const selectRole = (id: string) => {
    setSelectedId(id);
    setDraftPerms(null);
  };

  const togglePerm = (cat: SaPermissionCategory, action: keyof SaPermissionActionSet) => {
    if (selectedRole.isProtected) return;
    const base = draftPerms ?? selectedRole.permissions;
    setDraftPerms({
      ...base,
      [cat]: { ...base[cat], [action]: !base[cat][action] },
    });
  };

  const handleSave = () => {
    if (!draftPerms || selectedRole.isProtected) return;
    saActions.updateRolePermissions(selectedRole.id, draftPerms, actor);
    setDraftPerms(null);
  };

  const handleCreateRole = (e: FormEvent) => {
    e.preventDefault();
    const res = saActions.createRole(roleName, roleDesc, actor);
    if (!res.ok) return setRoleError(res.error ?? "Could not create role.");
    setRoleName("");
    setRoleDesc("");
    setRoleError(null);
    setNewRoleOpen(false);
  };

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Roles & Permissions"
        description="Manage 15-category administrative RBAC matrix with protected baseline roles and live prototype role preview."
        actions={
          canCreate ? (
            <SaButton onClick={() => setNewRoleOpen(true)}>
              <Plus className="size-3.5" /> Create Admin Role
            </SaButton>
          ) : undefined
        }
      />

      <SaNoticeBanner tone="warning" title="Prototype Authorization Simulation (Not Production Security)">
        Super Admin, Instructor, and Student baseline roles are locked against weakening or deletion. Switching the <strong>Active Prototype Role</strong> below updates visible action buttons across modules to demonstrate client-side RBAC behavior.
      </SaNoticeBanner>

      <SaLivePlatformRolesPanel />

      {/* Active Prototype Role Preview Selector */}
      <div className="sa-surface flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-bold text-slate-900">Active Prototype Role Simulator</p>
          <p className="text-[11px] text-slate-500">
            Test how create/edit/approve buttons respond under different role permission matrices.
          </p>
        </div>
        <select
          aria-label="Active prototype role"
          className="sa-select sm:w-64"
          value={store.activePrototypeRoleId}
          onChange={(e) => saActions.setActivePrototypeRole(e.target.value)}
        >
          {store.roles.map((r) => (
            <option key={r.id} value={r.id}>{r.name}</option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-4">
          {store.roles.map((role) => {
            const active = role.id === selectedRole.id;
            return (
              <div
                key={role.id}
                className={`sa-surface p-4 transition-all ${
                  active ? "border-indigo-500 ring-2 ring-indigo-100" : "hover:border-slate-300"
                }`}
              >
                <button type="button" onClick={() => selectRole(role.id)} className="w-full text-left cursor-pointer">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2">
                      {role.isProtected ? <Lock className="size-3.5 text-amber-600" /> : <ShieldCheck className="size-3.5 text-indigo-600" />}
                      <span className="text-sm font-bold text-slate-900">{role.name}</span>
                    </div>
                    <SaBadge tone={role.isProtected ? "warning" : role.isSystem ? "accent" : "info"}>
                      {role.isProtected ? "Protected" : role.isSystem ? "System" : "Custom"}
                    </SaBadge>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{role.description}</p>
                </button>
                <div className="mt-2 flex items-center justify-between text-[11px] font-semibold text-slate-400">
                  <span>{saSelectors.getRoleAssignedCount(store, role.slug)} assigned · {role.updatedAt}</span>
                  {canEdit && !role.isSystem && !role.isProtected && (
                    <button
                      type="button"
                      onClick={() => setDeleteTargetId(role.id)}
                      className="inline-flex items-center gap-1 text-red-600 hover:underline cursor-pointer"
                    >
                      <Trash2 className="size-3" /> Delete
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        <div className="sa-surface p-5 lg:col-span-8">
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-bold text-slate-900">Permission Matrix — {selectedRole.name}</h2>
              <p className="text-xs text-slate-500">
                {selectedRole.isProtected
                  ? "Protected default role — locked against weakening or deletion."
                  : "Toggle capabilities across all 15 platform modules and save changes."}
              </p>
            </div>
            {canEdit && !selectedRole.isProtected && (
              <div className="flex items-center gap-2">
                {draftPerms && <SaBadge tone="warning">Unsaved changes</SaBadge>}
                {draftPerms && <SaButton variant="outline" size="sm" onClick={() => setDraftPerms(null)}>Discard</SaButton>}
                <SaButton size="sm" disabled={!draftPerms} onClick={handleSave}>
                  <Save className="size-3.5" /> Save Permissions
                </SaButton>
              </div>
            )}
          </div>

          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead>
                <tr>
                  <th>Module Category (15)</th>
                  {ACTIONS.map((a) => <th key={a} className="text-center">{a}</th>)}
                </tr>
              </thead>
              <tbody>
                {PERMISSION_CATEGORIES.map((cat) => (
                  <tr key={cat.key}>
                    <td>
                      <p className="font-semibold text-slate-900">{cat.label}</p>
                      <p className="text-[11px] text-slate-500">{cat.description}</p>
                    </td>
                    {ACTIONS.map((action) => (
                      <td key={action} className="text-center">
                        <input
                          type="checkbox"
                          checked={Boolean(activePerms[cat.key]?.[action])}
                          disabled={!canEdit || selectedRole.isProtected}
                          aria-label={`${selectedRole.name} ${cat.label} ${action}`}
                          onChange={() => togglePerm(cat.key, action)}
                          className="size-4 accent-indigo-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <SaModal
        open={newRoleOpen}
        title="Create Custom Admin Role"
        onClose={() => setNewRoleOpen(false)}
        footer={
          <>
            <SaButton variant="outline" onClick={() => setNewRoleOpen(false)}>Cancel</SaButton>
            <SaButton onClick={(e) => handleCreateRole(e as unknown as FormEvent)}>Create Role</SaButton>
          </>
        }
      >
        <form onSubmit={handleCreateRole} className="space-y-3 text-xs">
          {roleError && <p className="rounded-lg bg-red-50 px-3 py-2 font-medium text-red-700">{roleError}</p>}
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Role Name *</label>
            <input className="sa-input" value={roleName} onChange={(e) => setRoleName(e.target.value)} placeholder="e.g. Compliance Auditor" />
          </div>
          <div>
            <label className="mb-1 block font-semibold text-slate-700">Description</label>
            <textarea rows={3} className="sa-textarea" value={roleDesc} onChange={(e) => setRoleDesc(e.target.value)} />
          </div>
        </form>
      </SaModal>

      <SaConfirmDialog
        open={Boolean(deleteTargetId)}
        title="Delete Custom Role"
        message="Remove this custom administrative role definition? Default protected roles cannot be deleted."
        tone="danger"
        onCancel={() => setDeleteTargetId(null)}
        onConfirm={() => {
          if (deleteTargetId) {
            saActions.deleteRole(deleteTargetId, actor);
            if (selectedId === deleteTargetId) setSelectedId("role-super-admin");
          }
          setDeleteTargetId(null);
        }}
      />
    </div>
  );
}
