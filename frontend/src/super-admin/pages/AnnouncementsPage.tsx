import { useState, type FormEvent } from "react";
import { Bell, CheckCircle2, Edit3, Megaphone, Plus, Trash2 } from "lucide-react";

import { useAuth } from "@/context/useAuth";
import {
  SaBadge,
  SaButton,
  SaConfirmDialog,
  SaEmptyState,
  SaModal,
  SaNoticeBanner,
  SaPageHeader,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import { SaLiveAnnouncementsPanel } from "@/super-admin/components/SaLiveOpsAndCommercialPanels";
import {
  saActions,
  saSelectors,
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type {
  SaAnnouncement,
  SaAnnouncementAudience,
  SaAnnouncementCategory,
} from "@/super-admin/types";

const AUDIENCE_LABELS: Record<SaAnnouncementAudience, string> = {
  all: "All Users",
  organizations: "Selected Organization",
  org_admins: "Organization Admins",
  instructors: "Instructors Only",
  students: "Students (All)",
  individual_learners: "Individual Marketplace Learners",
  organization_learners: "Organization Learners",
};

const VALID_AUDIENCES = Object.keys(AUDIENCE_LABELS) as SaAnnouncementAudience[];

export function AnnouncementsPage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";
  const canCreate = useSaPermission("announcements", "create");

  const [tab, setTab] = useState<"announcements" | "deliveries">("announcements");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [deleteDraftId, setDeleteDraftId] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({
    title: "",
    content: "",
    category: "platform" as SaAnnouncementCategory,
    priority: "normal" as SaAnnouncement["priority"],
    audience: "all" as SaAnnouncementAudience,
    targetOrganizationId: "",
    scheduledFor: "",
  });

  const openCreate = () => {
    setEditingId(null);
    setPreviewMode(false);
    setFormError(null);
    setForm({ title: "", content: "", category: "platform", priority: "normal", audience: "all", targetOrganizationId: "", scheduledFor: "" });
    setModalOpen(true);
  };

  const openEdit = (a: SaAnnouncement) => {
    setEditingId(a.id);
    setPreviewMode(false);
    setFormError(null);
    setForm({
      title: a.title,
      content: a.content,
      category: a.category,
      priority: a.priority,
      audience: a.audience,
      targetOrganizationId: a.targetOrganizationId ?? "",
      scheduledFor: a.scheduledFor ?? "",
    });
    setModalOpen(true);
  };

  const scopedOrgId =
    form.audience === "organizations" || form.audience === "organization_learners"
      ? form.targetOrganizationId || undefined
      : undefined;

  const previewRecipients = saSelectors.previewAnnouncementRecipients(
    store,
    form.audience,
    scopedOrgId
  );

  const handleSave = (status: SaAnnouncement["status"], e?: FormEvent) => {
    if (e) e.preventDefault();
    if (!form.title.trim() || !form.content.trim()) {
      setFormError("Title and content are required.");
      return;
    }
    if (!VALID_AUDIENCES.includes(form.audience)) {
      setFormError("Select a valid announcement audience.");
      return;
    }
    const org = scopedOrgId
      ? store.organizations.find((o) => o.id === scopedOrgId)
      : undefined;
    if (scopedOrgId && !org) {
      setFormError("Select a valid target organization.");
      return;
    }
    setFormError(null);
    if (editingId) {
      saActions.updateAnnouncementDraft(editingId, {
        title: form.title.trim(),
        content: form.content.trim(),
        category: form.category,
        priority: form.priority,
        audience: form.audience,
        targetOrganizationId: org?.id,
        targetOrganization: org?.name,
        scheduledFor: form.scheduledFor || undefined,
      }, actor);
      if (status === "published" || status === "scheduled") {
        saActions.setAnnouncementStatus(editingId, status, actor);
      }
    } else {
      saActions.createAnnouncement({
        title: form.title.trim(),
        content: form.content.trim(),
        category: form.category,
        priority: form.priority,
        audience: form.audience,
        targetOrganizationId: org?.id,
        targetOrganization: org?.name,
        scheduledFor: form.scheduledFor || undefined,
        status,
        createdBy: actor,
      }, actor);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Announcements & Notifications"
        description="Draft, preview, schedule, and publish official communications with automatic simulated delivery records per matching prototype user."
        actions={
          canCreate && (
            <SaButton onClick={openCreate}>
              <Plus className="size-3.5" /> Create Announcement
            </SaButton>
          )
        }
      />

      <SaLiveAnnouncementsPanel />

      <SaNoticeBanner tone="warning" title="Simulated In-App Delivery Only">
        Publishing matches prototype users against your selected audience and creates deduplicated notification records inside the <strong>Delivery Records</strong> tab. Zero real emails or SMS messages are sent.
      </SaNoticeBanner>

      <div className="flex gap-2 border-b border-slate-200">
        <button type="button" onClick={() => setTab("announcements")} className={`border-b-2 px-4 py-2.5 text-xs font-bold cursor-pointer ${tab === "announcements" ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500"}`}>
          Announcements ({store.announcements.length})
        </button>
        <button type="button" onClick={() => setTab("deliveries")} className={`border-b-2 px-4 py-2.5 text-xs font-bold cursor-pointer ${tab === "deliveries" ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500"}`}>
          Simulated Delivery Records ({store.notifications.length})
        </button>
      </div>

      {tab === "announcements" ? (
        store.announcements.length === 0 ? (
          <SaEmptyState
            icon={Megaphone}
            title="No announcements yet"
            description="Create a draft or publish an announcement targeting individual learners, organization learners, or platform roles."
          />
        ) : (
        <div className="space-y-3">
          {store.announcements.map((a) => (
            <div key={a.id} className="sa-surface p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Megaphone className="size-4 text-indigo-600" />
                    <h3 className="text-sm font-bold text-slate-900">{a.title}</h3>
                    <SaStatusBadge status={a.status} />
                    <SaBadge tone="accent">{a.category}</SaBadge>
                    <SaBadge tone="info">{a.deliveryCount} delivered (sim)</SaBadge>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-600">{a.content}</p>
                  <p className="text-[11px] text-slate-400">
                    Audience: <strong className="text-slate-700">{AUDIENCE_LABELS[a.audience] ?? a.audience.replace(/_/g, " ")}</strong>
                    {a.targetOrganization ? ` · ${a.targetOrganization}` : ""} · By {a.createdBy}
                  </p>
                </div>
                {canCreate && (
                  <div className="flex shrink-0 gap-1.5">
                    {a.status === "draft" && (
                      <>
                        <SaButton size="sm" variant="outline" onClick={() => openEdit(a)}>
                          <Edit3 className="size-3.5" /> Edit
                        </SaButton>
                        <SaButton size="sm" variant="danger" onClick={() => setDeleteDraftId(a.id)} aria-label="Delete draft">
                          <Trash2 className="size-3.5" />
                        </SaButton>
                      </>
                    )}
                    {a.status !== "published" ? (
                      <SaButton size="sm" onClick={() => saActions.setAnnouncementStatus(a.id, "published", actor)}>Publish</SaButton>
                    ) : (
                      <SaButton size="sm" variant="outline" onClick={() => saActions.setAnnouncementStatus(a.id, "unpublished", actor)}>Unpublish</SaButton>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
        )
      ) : (
        store.notifications.length === 0 ? (
          <SaEmptyState
            icon={Bell}
            title="No simulated delivery records"
            description="Publish an announcement to generate local in-app delivery records for matching prototype recipients."
          />
        ) : (
        <div className="sa-surface space-y-3 p-4">
          {store.notifications.some((n) => !n.read) && (
            <div className="flex justify-end">
              <SaButton size="sm" variant="outline" onClick={() => saActions.markAllNotificationsRead(actor)}>
                <CheckCircle2 className="size-3.5" /> Mark All Read
              </SaButton>
            </div>
          )}
          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead><tr><th>Announcement</th><th>Recipient</th><th>Role</th><th>Organization</th><th>Delivered</th><th>Read</th></tr></thead>
              <tbody>
                {store.notifications.map((n) => (
                  <tr key={n.id}>
                    <td className="max-w-[220px] truncate font-medium text-slate-900">{n.announcementTitle}</td>
                    <td><p className="font-semibold text-slate-800">{n.recipientName}</p><p className="text-[11px] text-slate-500">{n.recipientEmail}</p></td>
                    <td className="capitalize text-xs">{n.recipientRole.replace("_", " ")}</td>
                    <td>{n.organizationName}</td>
                    <td className="text-xs text-slate-500 whitespace-nowrap">{n.deliveredAt}</td>
                    <td>
                      {n.read ? (
                        <SaBadge tone="success"><CheckCircle2 className="size-3" /> Read</SaBadge>
                      ) : (
                        <SaButton size="sm" variant="outline" onClick={() => saActions.markNotificationRead(n.id)}>
                          <Bell className="size-3" /> Mark Read
                        </SaButton>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        )
      )}

      <SaModal
        open={modalOpen}
        title={previewMode ? "Preview Audience & Notice" : editingId ? "Edit Announcement Draft" : "Create Announcement"}
        onClose={() => setModalOpen(false)}
        footer={
          previewMode ? (
            <>
              <SaButton variant="outline" onClick={() => setPreviewMode(false)}>Back to Edit</SaButton>
              <SaButton variant="outline" onClick={() => handleSave("draft")}>Save Draft</SaButton>
              <SaButton onClick={() => handleSave(form.scheduledFor ? "scheduled" : "published")}>
                {form.scheduledFor ? "Schedule Notice" : "Publish & Simulate Delivery"}
              </SaButton>
            </>
          ) : (
            <>
              <SaButton variant="outline" onClick={() => setModalOpen(false)}>Cancel</SaButton>
              <SaButton disabled={!form.title.trim() || !form.content.trim()} onClick={() => setPreviewMode(true)}>
                Preview Before Publishing
              </SaButton>
            </>
          )
        }
      >
        {previewMode ? (
          <div className="space-y-3 text-xs">
            {formError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</div>}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-indigo-900">
              <p className="font-bold">Target Audience: {AUDIENCE_LABELS[form.audience]}</p>
              <p className="mt-0.5">
                Category: {form.category} · Priority: {form.priority}
                {scopedOrgId ? ` · Org: ${store.organizations.find((o) => o.id === scopedOrgId)?.name ?? scopedOrgId}` : ""}
                {form.scheduledFor ? ` · Scheduled: ${form.scheduledFor}` : ""}
              </p>
              <p className="mt-1 font-semibold">
                Simulated matching recipients: {previewRecipients.length}
                {form.audience === "individual_learners" ? " (org-specific filters excluded)" : ""}
                {form.audience === "organization_learners" ? " (active org memberships only)" : ""}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <h3 className="text-sm font-bold text-slate-900">{form.title}</h3>
              <p className="mt-2 leading-relaxed text-slate-600">{form.content}</p>
            </div>
          </div>
        ) : (
          <div className="space-y-3 text-xs">
            {formError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-red-700">{formError}</div>}
            <div><label className="mb-1 block font-semibold text-slate-700">Title *</label><input className="sa-input" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} /></div>
            <div><label className="mb-1 block font-semibold text-slate-700">Content *</label><textarea rows={4} className="sa-textarea" value={form.content} onChange={(e) => setForm({ ...form, content: e.target.value })} /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="mb-1 block font-semibold text-slate-700">Category</label><select className="sa-select" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as SaAnnouncementCategory })}><option value="platform">Platform</option><option value="maintenance">Maintenance</option><option value="academic">Academic</option><option value="subscription">Subscription</option><option value="security">Security</option></select></div>
              <div><label className="mb-1 block font-semibold text-slate-700">Priority</label><select className="sa-select" value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value as SaAnnouncement["priority"] })}><option value="low">Low</option><option value="normal">Normal</option><option value="high">High</option><option value="urgent">Urgent</option></select></div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="sa-ann-audience" className="mb-1 block font-semibold text-slate-700">Audience</label>
                <select
                  id="sa-ann-audience"
                  className="sa-select"
                  value={form.audience}
                  onChange={(e) => {
                    const nextAud = e.target.value as SaAnnouncementAudience;
                    setForm({
                      ...form,
                      audience: nextAud,
                      targetOrganizationId:
                        nextAud === "organizations" || nextAud === "organization_learners"
                          ? form.targetOrganizationId
                          : "",
                    });
                  }}
                >
                  <option value="all">All Users</option>
                  <option value="individual_learners">Individual Marketplace Learners</option>
                  <option value="organization_learners">Organization Learners</option>
                  <option value="organizations">Selected Organization</option>
                  <option value="org_admins">Organization Admins</option>
                  <option value="instructors">Instructors Only</option>
                  <option value="students">Students (All)</option>
                </select>
              </div>
              <div><label className="mb-1 block font-semibold text-slate-700">Schedule (optional)</label><input type="datetime-local" className="sa-input" value={form.scheduledFor} onChange={(e) => setForm({ ...form, scheduledFor: e.target.value })} /></div>
            </div>
            <p className="text-[11px] text-slate-500">
              Preview: <strong>{previewRecipients.length}</strong> eligible simulated recipient(s) currently match this audience.
            </p>
            {(form.audience === "organizations" || form.audience === "organization_learners") && (
              <div>
                <label htmlFor="sa-ann-org" className="mb-1 block font-semibold text-slate-700">Target Organization (optional)</label>
                <select id="sa-ann-org" className="sa-select" value={form.targetOrganizationId} onChange={(e) => setForm({ ...form, targetOrganizationId: e.target.value })}>
                  <option value="">All Organizations</option>
                  {store.organizations.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
                </select>
              </div>
            )}
          </div>
        )}
      </SaModal>

      <SaConfirmDialog
        open={Boolean(deleteDraftId)}
        title="Delete Draft Announcement?"
        message="This removes the unpublished draft announcement permanently from your local prototype store."
        confirmLabel="Delete Draft"
        tone="danger"
        onCancel={() => setDeleteDraftId(null)}
        onConfirm={() => {
          if (deleteDraftId) saActions.deleteAnnouncementDraft(deleteDraftId, actor);
          setDeleteDraftId(null);
        }}
      />
    </div>
  );
}
