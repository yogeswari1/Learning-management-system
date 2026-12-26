import { useState, type ChangeEvent, type FormEvent } from "react";
import { Database, Download, RotateCcw, Upload } from "lucide-react";

import { useAuth } from "@/context/useAuth";
import {
  SaBadge,
  SaButton,
  SaConfirmDialog,
  SaModal,
  SaNoticeBanner,
  SaPageHeader,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import { SaLiveDataOverviewPanel } from "@/super-admin/components/SaLiveOpsAndCommercialPanels";
import {
  pushSaToast,
  saActions,
  saSelectors,
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type { SaBackupRecord, SaStoreDataPayload } from "@/super-admin/types";
import { validateBackupJson, type BackupValidationResult } from "@/super-admin/utils/validation";

export function DataManagementPage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";
  const canCreate = useSaPermission("data", "create");
  const canEdit = useSaPermission("data", "edit");
  const canExport = useSaPermission("data", "export");

  const [backupModalOpen, setBackupModalOpen] = useState(false);
  const [label, setLabel] = useState("");
  const [restoreTarget, setRestoreTarget] = useState<SaBackupRecord | null>(null);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const [importError, setImportError] = useState<string | null>(null);
  const [importPreview, setImportPreview] = useState<{
    fileName: string;
    result: BackupValidationResult;
  } | null>(null);

  const handleCreateBackup = (e: FormEvent) => {
    e.preventDefault();
    saActions.createPrototypeBackup(label || "Manual Full Snapshot", "full", actor);
    setLabel("");
    setBackupModalOpen(false);
  };

  const handleExportFullJson = () => {
    const doc = saSelectors.buildBackupDocument(store);
    const blob = new Blob([JSON.stringify(doc, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hrx-super-admin-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    saActions.createPrototypeBackup(`Downloaded JSON (${doc.recordsCount} records)`, "full", actor);
  };

  const handleImportFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    setImportPreview(null);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const result = validateBackupJson(parsed);
      if (!result.valid) {
        setImportError(result.error ?? "Invalid backup schema.");
        saActions.recordImport({ fileName: file.name, entityType: "Invalid", recordsCount: 0, status: "rejected", notes: result.error ?? "Schema validation failed." }, actor);
        return;
      }
      setImportPreview({ fileName: file.name, result });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Could not parse JSON file.";
      setImportError(msg);
      saActions.recordImport({ fileName: file.name, entityType: "Corrupted JSON", recordsCount: 0, status: "rejected", notes: msg }, actor);
    } finally {
      e.target.value = "";
    }
  };

  const confirmImportRestore = () => {
    if (!importPreview?.result.payload) return;
    saActions.restorePrototypePayload(importPreview.result.payload as SaStoreDataPayload, importPreview.fileName, actor);
    saActions.recordImport({
      fileName: importPreview.fileName,
      entityType: "Full Backup",
      recordsCount:
        (importPreview.result.preview?.organizations ?? 0) +
        (importPreview.result.preview?.users ?? 0) +
        (importPreview.result.preview?.courses ?? 0),
      status: "completed",
      notes: "Validated and restored into local Super Admin prototype store with safety snapshot.",
    }, actor);
    setImportPreview(null);
  };

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Data & Backup Management"
        description="Export full prototype JSON backups, validate & preview imports, restore safely with automatic snapshots, or reset demo data."
        actions={
          <>
            {canEdit && (
              <SaButton variant="outline" onClick={() => setResetConfirmOpen(true)}>
                <RotateCcw className="size-3.5" /> Reset Demo Data
              </SaButton>
            )}
            {canExport && (
              <SaButton variant="outline" onClick={handleExportFullJson}>
                <Download className="size-3.5" /> Export Full JSON Backup
              </SaButton>
            )}
            {canCreate && (
              <SaButton onClick={() => setBackupModalOpen(true)}>
                <Database className="size-3.5" /> Create Snapshot
              </SaButton>
            )}
          </>
        }
      />

      <SaLiveDataOverviewPanel />

      <SaNoticeBanner tone="warning" title="Prototype Data Only — PostgreSQL Database Protected">
        Backup, import, restore, and reset operate strictly on the localStorage Super Admin prototype store. They never delete, truncate, or modify the live PostgreSQL database.
      </SaNoticeBanner>

      {/* Backup Snapshots */}
      <div className="sa-surface p-5">
        <h2 className="mb-3 text-sm font-bold text-slate-900">Backup & Safety Snapshot History</h2>
        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead><tr><th>Backup ID</th><th>Label</th><th>Type</th><th>Size</th><th>Records</th><th>Checksum</th><th>Date</th><th className="text-right">Restore</th></tr></thead>
            <tbody>
              {store.backups.map((b) => (
                <tr key={b.id}>
                  <td className="font-mono text-xs font-semibold text-indigo-700">{b.backupCode}</td>
                  <td><p className="font-medium text-slate-900">{b.label}</p><p className="text-[10px] text-slate-400">By {b.createdBy}</p></td>
                  <td><SaBadge tone={b.type === "safety_snapshot" ? "warning" : "neutral"}>{b.type.replace("_", " ")}</SaBadge></td>
                  <td>{b.sizeKb} KB</td>
                  <td>{b.recordsCount}</td>
                  <td className="font-mono text-[11px] text-slate-500">{b.checksum}</td>
                  <td className="text-xs text-slate-500 whitespace-nowrap">{b.createdAt}</td>
                  <td className="text-right">
                    {b.snapshot && canEdit ? (
                      <SaButton size="sm" variant="outline" onClick={() => setRestoreTarget(b)}>
                        <RotateCcw className="size-3.5" /> Restore
                      </SaButton>
                    ) : b.snapshot ? (
                      <span className="text-[11px] text-slate-400">Read-only role</span>
                    ) : (
                      <span className="text-[11px] text-slate-400">Metadata only</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Import Validation & History */}
      <div className="sa-surface space-y-4 p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-sm font-bold text-slate-900">Import & Validate JSON Backup</h2>
            <p className="text-xs text-slate-500">Validates required arrays, settings object, and user/org relationships before showing a restore preview.</p>
          </div>
          {canEdit && (
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer">
              <Upload className="size-3.5" /> Choose Backup JSON
              <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => void handleImportFile(e)} />
            </label>
          )}
        </div>
        {importError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">Validation failed: {importError}</div>}
        <div className="sa-table-wrap">
          <table className="sa-table">
            <thead><tr><th>File</th><th>Type</th><th>Status</th><th>Notes</th><th>Imported At</th></tr></thead>
            <tbody>
              {store.imports.map((imp) => (
                <tr key={imp.id}>
                  <td className="font-mono text-xs font-semibold">{imp.fileName}</td>
                  <td>{imp.entityType}</td>
                  <td><SaStatusBadge status={imp.status} /></td>
                  <td className="text-xs text-slate-600">{imp.notes}</td>
                  <td className="text-xs text-slate-500 whitespace-nowrap">{imp.importedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <SaModal open={backupModalOpen} title="Create Prototype Snapshot" onClose={() => setBackupModalOpen(false)} footer={<><SaButton variant="outline" onClick={() => setBackupModalOpen(false)}>Cancel</SaButton><SaButton onClick={(e) => handleCreateBackup(e as unknown as FormEvent)}>Create Snapshot</SaButton></>}>
        <form onSubmit={handleCreateBackup} className="space-y-3 text-xs">
          <label className="block font-semibold text-slate-700">Snapshot Label *</label>
          <input className="sa-input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Before Q1 demo adjustments" />
        </form>
      </SaModal>

      <SaModal
        open={Boolean(importPreview)}
        title="Preview Backup Before Restoring"
        description={`File: ${importPreview?.fileName ?? ""}`}
        onClose={() => { setImportPreview(null); pushSaToast({ type: "info", title: "Import cancelled" }); }}
        footer={
          <>
            <SaButton variant="outline" onClick={() => setImportPreview(null)}>Cancel</SaButton>
            <SaButton onClick={confirmImportRestore}>Save Safety Snapshot & Restore</SaButton>
          </>
        }
      >
        {importPreview?.result.preview && (
          <div className="space-y-3 text-xs">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-900">
              JSON schema and basic relationships validated successfully.
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-2.5 text-center"><p className="text-lg font-bold">{importPreview.result.preview.organizations}</p><p className="text-[10px] text-slate-500">Organizations</p></div>
              <div className="rounded-lg bg-slate-50 p-2.5 text-center"><p className="text-lg font-bold">{importPreview.result.preview.users}</p><p className="text-[10px] text-slate-500">Users</p></div>
              <div className="rounded-lg bg-slate-50 p-2.5 text-center"><p className="text-lg font-bold">{importPreview.result.preview.courses}</p><p className="text-[10px] text-slate-500">Courses</p></div>
              <div className="rounded-lg bg-slate-50 p-2.5 text-center"><p className="text-lg font-bold">{importPreview.result.preview.teams}</p><p className="text-[10px] text-slate-500">Teams</p></div>
              <div className="rounded-lg bg-slate-50 p-2.5 text-center"><p className="text-lg font-bold">{importPreview.result.preview.memberships}</p><p className="text-[10px] text-slate-500">Memberships</p></div>
              <div className="rounded-lg bg-slate-50 p-2.5 text-center"><p className="text-lg font-bold">{importPreview.result.preview.enrollments}</p><p className="text-[10px] text-slate-500">Enrollments</p></div>
              <div className="rounded-lg bg-slate-50 p-2.5 text-center"><p className="text-lg font-bold">{importPreview.result.preview.assignments}</p><p className="text-[10px] text-slate-500">Assignments</p></div>
              <div className="rounded-lg bg-slate-50 p-2.5 text-center"><p className="text-lg font-bold">{importPreview.result.preview.subscriptions}</p><p className="text-[10px] text-slate-500">Subscriptions</p></div>
              <div className="rounded-lg bg-slate-50 p-2.5 text-center"><p className="text-lg font-bold">{importPreview.result.preview.tickets}</p><p className="text-[10px] text-slate-500">Tickets</p></div>
              <div className="rounded-lg bg-slate-50 p-2.5 text-center"><p className="text-lg font-bold">{importPreview.result.preview.auditLogs}</p><p className="text-[10px] text-slate-500">Audit Logs</p></div>
            </div>
          </div>
        )}
      </SaModal>

      <SaConfirmDialog
        open={Boolean(restoreTarget)}
        title="Restore Snapshot?"
        message={`An automatic safety snapshot of your current prototype state will be created BEFORE restoring ${restoreTarget?.backupCode ?? ""}.`}
        confirmLabel="Create Safety Snapshot & Restore"
        onCancel={() => setRestoreTarget(null)}
        onConfirm={() => {
          if (restoreTarget?.snapshot) saActions.restorePrototypePayload(restoreTarget.snapshot, restoreTarget.backupCode, actor);
          setRestoreTarget(null);
        }}
      />

      <SaConfirmDialog
        open={resetConfirmOpen}
        title="Reset Prototype Demo Dataset?"
        message="This resets the local Super Admin prototype store back to its initial interconnected sample dataset. Live backend data, Student Portal, and Instructor Portal are unaffected."
        confirmLabel="Reset Demo Data"
        tone="danger"
        onCancel={() => setResetConfirmOpen(false)}
        onConfirm={() => { saActions.resetDemoState(actor); setResetConfirmOpen(false); }}
      />
    </div>
  );
}
