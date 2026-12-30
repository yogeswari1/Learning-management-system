import { useState, type FormEvent } from "react";
import { Check, CreditCard, Download, Edit3, Plus, RefreshCw } from "lucide-react";

import { useAuth } from "@/context/useAuth";
import { SaDonutChart } from "@/super-admin/components/SaCharts";
import {
  SaBadge,
  SaButton,
  SaConfirmDialog,
  SaModal,
  SaNoticeBanner,
  SaPageHeader,
  SaStatusBadge,
} from "@/super-admin/components/SaPrimitives";
import { SaLiveCommercialPanel } from "@/super-admin/components/SaLiveOpsAndCommercialPanels";
import { SaTeamReviewsPanel } from "@/super-admin/components/SaTeamReviewsPanel";
import { exportRowsToCsv } from "@/super-admin/services/superAdminApi";
import {
  saActions,
  saSelectors,
  useSaPermission,
  useSaStore,
} from "@/super-admin/store/superAdminStore";
import type { SaPlanTier, SaSubscriptionPlan } from "@/super-admin/types";
import { formatInr } from "@/super-admin/utils/currency";
import { computeSubscriptionStatus } from "@/super-admin/utils/validation";

export function SubscriptionsPage() {
  const { user } = useAuth();
  const store = useSaStore();
  const actor = user?.full_name || user?.email || "Super Admin";
  const canEdit = useSaPermission("subscriptions", "edit");
  const noticeDays = store.settings.notifications.subscriptionExpiryNoticeDays || 30;

  const [tab, setTab] = useState<"assignments" | "plans" | "history">("assignments");
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<SaSubscriptionPlan | null>(null);
  const [planError, setPlanError] = useState<string | null>(null);
  const [planForm, setPlanForm] = useState({
    name: "",
    description: "",
    tier: "Basic" as SaPlanTier,
    monthlyPriceUsd: 14999,
    durationDays: 365,
    maxUsers: 500,
    maxCourses: 25,
    storageGb: 100,
    featuresText: "",
    status: "active" as "active" | "inactive",
  });

  const [assignTarget, setAssignTarget] = useState<{ orgId: string; orgName: string; planId: string } | null>(null);
  const [renewTarget, setRenewTarget] = useState<{ subId: string; orgName: string } | null>(null);

  const openCreatePlan = () => {
    setEditingPlan(null);
    setPlanError(null);
    setPlanForm({
      name: "",
      description: "Custom demonstration subscription tier.",
      tier: "Basic",
      monthlyPriceUsd: 14999,
      durationDays: 365,
      maxUsers: 500,
      maxCourses: 25,
      storageGb: 100,
      featuresText: "Up to 500 learners, Standard reports, Email support",
      status: "active",
    });
    setPlanModalOpen(true);
  };

  const openEditPlan = (plan: SaSubscriptionPlan) => {
    setEditingPlan(plan);
    setPlanError(null);
    setPlanForm({
      name: plan.name,
      description: plan.description,
      tier: plan.tier,
      monthlyPriceUsd: plan.monthlyPriceUsd,
      durationDays: plan.durationDays,
      maxUsers: plan.maxUsers,
      maxCourses: plan.maxCourses,
      storageGb: plan.storageGb,
      featuresText: plan.features.join(", "),
      status: plan.status,
    });
    setPlanModalOpen(true);
  };

  const handleSavePlan = (e: FormEvent) => {
    e.preventDefault();
    if (!planForm.name.trim()) {
      return setPlanError("Plan name is required.");
    }
    const price = Number(planForm.monthlyPriceUsd);
    const duration = Number(planForm.durationDays);
    const maxUsers = Number(planForm.maxUsers);
    const maxCourses = Number(planForm.maxCourses);
    const storageGb = Number(planForm.storageGb);
    if (Number.isNaN(price) || price < 0) {
      return setPlanError("Monthly price must be 0 or greater.");
    }
    if (Number.isNaN(duration) || duration < 7) {
      return setPlanError("Duration must be at least 7 days.");
    }
    if (Number.isNaN(maxUsers) || maxUsers < 1) {
      return setPlanError("Max users must be at least 1.");
    }
    if (Number.isNaN(maxCourses) || maxCourses < 0 || Number.isNaN(storageGb) || storageGb < 0) {
      return setPlanError("Max courses and storage cannot be negative.");
    }
    setPlanError(null);
    saActions.savePlan(
      {
        name: planForm.name.trim(),
        description: planForm.description.trim(),
        tier: planForm.tier,
        monthlyPriceUsd: price,
        durationDays: duration,
        maxUsers,
        maxCourses,
        storageGb,
        features: planForm.featuresText.split(",").map((s) => s.trim()).filter(Boolean),
        status: planForm.status,
      },
      editingPlan?.id,
      actor
    );
    setPlanModalOpen(false);
  };

  const knownPlanIds = new Set(store.plans.map((p) => p.id));
  const dist = [
    ...store.plans.map((p) => ({
      label: p.name,
      value: store.subscriptions.filter((s) => s.planId === p.id).length,
    })),
    ...(store.subscriptions.some((s) => !knownPlanIds.has(s.planId))
      ? [{ label: "Unlinked", value: store.subscriptions.filter((s) => !knownPlanIds.has(s.planId)).length }]
      : []),
  ];

  return (
    <div className="space-y-5">
      <SaPageHeader
        title="Plans & Subscriptions"
        description="Manage demonstration plans, simulated renewals, expiry detection, and subscription history."
        actions={
          <>
            <SaButton
              variant="outline"
              onClick={() =>
                exportRowsToCsv(
                  "hrx-subscriptions-simulated-inr.csv",
                  ["Code", "Organization", "Plan", "Monthly Fee (INR)", "Status", "Auto-Renew", "Seats", "Renewal Date"],
                  store.subscriptions.map((s) => [s.subscriptionCode, s.organizationName, s.planName, formatInr(s.monthlyFeeUsd), computeSubscriptionStatus(s.renewalDate, s.status, noticeDays), s.autoRenew ? "Yes" : "No", `${s.seatsUsed}/${s.seatsLimit}`, s.renewalDate])
                )
              }
            >
              <Download className="size-3.5" /> Export CSV
            </SaButton>
            {canEdit && (
              <SaButton onClick={openCreatePlan}>
                <Plus className="size-3.5" /> New Plan
              </SaButton>
            )}
          </>
        }
      />

      <SaLiveCommercialPanel />

      <SaTeamReviewsPanel />

      <SaNoticeBanner tone="warning" title="Simulated Subscription Workflows">
        Prices, renewals, and plan assignments are strictly demonstration workflows. No real billing or payment gateway transactions occur.
      </SaNoticeBanner>

      <div className="flex items-center gap-2 border-b border-slate-200">
        {(["assignments", "plans", "history"] as const).map((t) => (
          <button key={t} type="button" onClick={() => setTab(t)} className={`border-b-2 px-4 py-2.5 text-xs font-bold capitalize cursor-pointer ${tab === t ? "border-indigo-600 text-indigo-700" : "border-transparent text-slate-500 hover:text-slate-800"}`}>
            {t === "assignments" ? "Organization Subscriptions" : t === "plans" ? "Available Plans" : `History (${store.subscriptionHistory.length})`}
          </button>
        ))}
      </div>

      {tab === "assignments" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="sa-surface p-4 lg:col-span-8">
            <div className="sa-table-wrap">
              <table className="sa-table">
                <thead>
                  <tr><th>Organization</th><th>Plan</th><th>Computed Status</th><th>Renewal</th><th>Auto-Renew</th><th className="text-right">Actions</th></tr>
                </thead>
                <tbody>
                  {store.subscriptions.map((sub) => {
                    const computed = computeSubscriptionStatus(sub.renewalDate, sub.status, noticeDays);
                    return (
                      <tr key={sub.id}>
                        <td>
                          <p className="font-semibold text-slate-900">{sub.organizationName}</p>
                          <p className="text-[11px] text-slate-500">{sub.subscriptionCode} · {formatInr(sub.monthlyFeeUsd)}/mo (sim)</p>
                        </td>
                        <td><SaBadge tone="accent">{sub.planName}</SaBadge></td>
                        <td><SaStatusBadge status={computed} /></td>
                        <td className="text-xs text-slate-600 whitespace-nowrap">{sub.renewalDate}</td>
                        <td>
                          <input
                            type="checkbox"
                            checked={sub.autoRenew}
                            disabled={!canEdit}
                            aria-label={`Auto renew for ${sub.organizationName}`}
                            onChange={() => { if (canEdit) saActions.toggleAutoRenew(sub.id); }}
                            className="size-4 accent-indigo-600 cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
                          />
                        </td>
                        <td className="text-right">
                          {canEdit && (
                            <div className="flex items-center justify-end gap-1.5">
                              <SaButton size="sm" variant="outline" onClick={() => setRenewTarget({ subId: sub.id, orgName: sub.organizationName })}>
                                <RefreshCw className="size-3.5" /> Renew
                              </SaButton>
                              <select
                                aria-label={`Change plan for ${sub.organizationName}`}
                                className="sa-select w-36 py-1 text-xs"
                                value={sub.planId}
                                onChange={(e) => setAssignTarget({ orgId: sub.organizationId, orgName: sub.organizationName, planId: e.target.value })}
                              >
                                {store.plans.filter((p) => p.status === "active" || p.id === sub.planId).map((p) => (
                                  <option key={p.id} value={p.id}>{p.name}</option>
                                ))}
                              </select>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="sa-surface p-5 lg:col-span-4">
            <div className="mb-3 flex items-center gap-2">
              <CreditCard className="size-4 text-indigo-600" />
              <h2 className="text-sm font-bold text-slate-900">Plan Distribution</h2>
            </div>
            <SaDonutChart ariaLabel="Plan tier distribution" data={dist} />
          </div>
        </div>
      )}

      {tab === "plans" && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {store.plans.map((plan) => (
            <div key={plan.id} className="sa-surface flex flex-col justify-between p-5">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <SaBadge tone="violet">{plan.tier}</SaBadge>
                  <SaStatusBadge status={plan.status} />
                </div>
                <h3 className="mt-3 text-base font-bold text-slate-900">{plan.name}</h3>
                <p className="mt-1 text-[11px] text-slate-500">{plan.description}</p>
                <p className="mt-2 text-2xl font-extrabold text-slate-900">
                  {formatInr(plan.monthlyPriceUsd)}
                  <span className="text-xs font-medium text-slate-500"> / {plan.durationDays}d (sim)</span>
                </p>
                <p className="mt-1 text-xs text-slate-500">{plan.maxUsers.toLocaleString()} users · {plan.maxCourses} courses · {plan.storageGb} GB</p>
                <p className="mt-1 text-[11px] font-semibold text-indigo-700">
                  {saSelectors.getPlanAssignedOrgsCount(store, plan.id)} organization(s) assigned
                </p>
                <ul className="mt-3 space-y-1.5 text-xs text-slate-600">
                  {plan.features.map((f) => <li key={f} className="flex items-center gap-2"><Check className="size-3.5 shrink-0 text-emerald-600" />{f}</li>)}
                </ul>
              </div>
              {canEdit && (
                <div className="mt-4 pt-3 border-t border-slate-100">
                  <SaButton variant="outline" size="sm" className="w-full" onClick={() => openEditPlan(plan)}>
                    <Edit3 className="size-3.5" /> Edit Plan
                  </SaButton>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {tab === "history" && (
        <div className="sa-surface p-4">
          <div className="sa-table-wrap">
            <table className="sa-table">
              <thead><tr><th>Organization</th><th>Action</th><th>Transition</th><th>Fee (Sim)</th><th>Performed By</th><th>Time</th></tr></thead>
              <tbody>
                {store.subscriptionHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="font-semibold text-slate-900">{h.organizationName}</td>
                    <td><SaStatusBadge status={h.action} /></td>
                    <td>{h.fromPlan ? `${h.fromPlan} → ${h.toPlan}` : h.toPlan}</td>
                    <td>{formatInr(h.amountUsd)}</td>
                    <td>{h.performedBy}</td>
                    <td className="text-xs text-slate-500 whitespace-nowrap">{h.timestamp}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <SaModal open={planModalOpen} title={editingPlan ? `Edit ${editingPlan.name}` : "Create Simulated Plan"} onClose={() => setPlanModalOpen(false)} footer={<><SaButton variant="outline" onClick={() => setPlanModalOpen(false)}>Cancel</SaButton><SaButton onClick={(e) => handleSavePlan(e as unknown as FormEvent)}>Save Plan</SaButton></>}>
        <form onSubmit={handleSavePlan} className="space-y-3 text-xs">
          {planError && <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 font-medium text-red-700">{planError}</div>}
          <div className="grid grid-cols-2 gap-3">
            <div><label className="mb-1 block font-semibold text-slate-700">Plan Name *</label><input className="sa-input" value={planForm.name} onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })} /></div>
            <div><label className="mb-1 block font-semibold text-slate-700">Tier</label><select className="sa-select" value={planForm.tier} onChange={(e) => setPlanForm({ ...planForm, tier: e.target.value as SaPlanTier })}><option value="Free">Free</option><option value="Basic">Basic</option><option value="Premium">Premium</option><option value="Enterprise">Enterprise</option></select></div>
          </div>
          <div><label className="mb-1 block font-semibold text-slate-700">Description</label><input className="sa-input" value={planForm.description} onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })} /></div>
          <div className="grid grid-cols-3 gap-3">
            <div><label className="mb-1 block font-semibold text-slate-700">Price INR (₹, sim)</label><input type="number" className="sa-input" value={planForm.monthlyPriceUsd} onChange={(e) => setPlanForm({ ...planForm, monthlyPriceUsd: Number(e.target.value) })} /></div>
            <div><label className="mb-1 block font-semibold text-slate-700">Duration (days)</label><input type="number" className="sa-input" value={planForm.durationDays} onChange={(e) => setPlanForm({ ...planForm, durationDays: Number(e.target.value) })} /></div>
            <div><label className="mb-1 block font-semibold text-slate-700">Max Users</label><input type="number" className="sa-input" value={planForm.maxUsers} onChange={(e) => setPlanForm({ ...planForm, maxUsers: Number(e.target.value) })} /></div>
          </div>
          <div><label className="mb-1 block font-semibold text-slate-700">Features (comma separated)</label><textarea rows={2} className="sa-textarea" value={planForm.featuresText} onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })} /></div>
          <div><label className="mb-1 block font-semibold text-slate-700">Status</label><select className="sa-select" value={planForm.status} onChange={(e) => setPlanForm({ ...planForm, status: e.target.value as "active" | "inactive" })}><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
        </form>
      </SaModal>

      <SaConfirmDialog open={Boolean(assignTarget)} title="Confirm Simulated Plan Change" message={`Reassign ${assignTarget?.orgName ?? ""} to the selected plan? Recorded in Subscription History & Audit Logs.`} onCancel={() => setAssignTarget(null)} onConfirm={() => { if (assignTarget) saActions.assignOrganizationPlan(assignTarget.orgId, assignTarget.planId, actor); setAssignTarget(null); }} />
      <SaConfirmDialog open={Boolean(renewTarget)} title="Simulate Renewal" message={`Extend subscription expiry for ${renewTarget?.orgName ?? ""} by the plan's duration (no real charge)?`} onCancel={() => setRenewTarget(null)} onConfirm={() => { if (renewTarget) saActions.renewSubscription(renewTarget.subId, actor); setRenewTarget(null); }} />
    </div>
  );
}
