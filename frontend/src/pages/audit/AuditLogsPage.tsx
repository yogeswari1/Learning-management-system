import { useMemo, useState } from "react";
import { Activity, ShieldCheck, UserCheck, Users } from "lucide-react";

import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar, type FilterTabOption } from "@/components/shared/FilterToolbar";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import { formatCount } from "@/lib/formatters";

type PortalFilter = "all" | "Super Admin" | "Learner";

const PORTAL_TABS: readonly FilterTabOption<PortalFilter>[] = [
  { value: "all", label: "All Events" },
  { value: "Super Admin", label: "Super Admin" },
  { value: "Learner", label: "Learner" },
];

const PAGE_SIZE = 10;

/** Super Admin Platform Audit Logs page backed by live actions in demoPlatformStore. */
export function AuditLogsPage() {
  const { auditLogs } = useDemoPlatformStore();

  const [searchInput, setSearchInput] = useState("");
  const [portalTab, setPortalTab] = useState<PortalFilter>("all");
  const [page, setPage] = useState(1);

  const filteredLogs = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return auditLogs.filter((entry) => {
      if (portalTab !== "all" && entry.portal !== portalTab) return false;
      if (!q) return true;
      return (
        entry.actor.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.resource.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, portalTab, searchInput]);

  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pagedLogs = filteredLogs.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const adminEvents = auditLogs.filter((e) => e.portal === "Super Admin").length;
  const learnerEvents = auditLogs.filter((e) => e.portal === "Learner").length;

  const kpis: KpiMetricItem[] = [
    {
      id: "audit-total",
      label: "Recorded Events",
      value: formatCount(auditLogs.length) ?? "--",
      caption: "Audited demo activities",
      icon: Activity,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "audit-admin",
      label: "Super Admin Events",
      value: formatCount(adminEvents) ?? "--",
      caption: "Governance & evaluations",
      icon: ShieldCheck,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "audit-learner",
      label: "Learner Events",
      value: formatCount(learnerEvents) ?? "--",
      caption: "Submissions & completions",
      icon: Users,
      isAvailable: true,
      tone: "success",
    },
    {
      id: "audit-status",
      label: "Audit Trail",
      value: "Active",
      caption: "Cross-portal tracking",
      icon: UserCheck,
      isAvailable: true,
      tone: "success",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Security & Compliance"
        title="Audit Logs"
        description="Review chronological activity logs across Super Admin governance and Learner coursework actions."
      />

      <KpiCardGrid
        items={kpis}
        ariaLabel="Audit logs summary metrics"
        showInlineBadges={false}
      />

      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder="Search actor, action, resource, or details..."
        searchAriaLabel="Search audit logs"
        clearAriaLabel="Clear audit log search"
        tabs={PORTAL_TABS}
        activeTab={portalTab}
        onTabChange={(next) => {
          setPortalTab(next);
          setPage(1);
        }}
        tabsAriaLabel="Portal filter"
      />

      <DataTableShell
        title="Platform Activity Trail"
        description={`${filteredLogs.length} events recorded`}
        page={currentPage}
        totalPages={totalPages}
        totalCount={filteredLogs.length}
        itemLabelSingular="event"
        itemLabelPlural="events"
        hasPrevious={currentPage > 1}
        hasNext={currentPage < totalPages}
        onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setPage((p) => Math.min(totalPages, p + 1))}
      >
        <table className="block w-full text-left text-sm lg:table">
          <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:table-header-group">
            <tr>
              <th className="px-5 py-3">Timestamp</th>
              <th className="px-4 py-3">Actor</th>
              <th className="px-4 py-3">Portal</th>
              <th className="px-4 py-3">Action</th>
              <th className="px-4 py-3">Resource</th>
              <th className="px-5 py-3">Details</th>
            </tr>
          </thead>
          <tbody className="block space-y-3 bg-[#F8FAFC]/60 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
            {pagedLogs.map((entry) => (
              <tr
                key={entry.id}
                className="block rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs hover:bg-[#F8FAFC]/80 lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none"
              >
                <td className="flex items-center justify-between gap-2 pb-1 text-xs text-[#64748B] tabular-nums lg:table-cell lg:px-5 lg:py-3.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                    Timestamp
                  </span>
                  <span>{entry.timestamp}</span>
                </td>
                <td className="flex items-center justify-between gap-2 py-1 text-xs font-medium text-[#171717] lg:table-cell lg:px-4 lg:py-3.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                    Actor
                  </span>
                  <span className="truncate">{entry.actor}</span>
                </td>
                <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                    Portal
                  </span>
                  <Badge
                    variant={
                      entry.portal === "Super Admin" ? "brand" : "secondary"
                    }
                  >
                    {entry.portal}
                  </Badge>
                </td>
                <td className="flex items-center justify-between gap-2 py-1 text-xs font-semibold text-[#171717] lg:table-cell lg:px-4 lg:py-3.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                    Action
                  </span>
                  <span>{entry.action}</span>
                </td>
                <td className="flex items-center justify-between gap-2 py-1 text-xs text-[#171717] lg:table-cell lg:px-4 lg:py-3.5">
                  <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                    Resource
                  </span>
                  <span className="truncate">{entry.resource}</span>
                </td>
                <td className="block border-t border-[#E2E8F0] pt-2 text-xs text-[#64748B] lg:table-cell lg:border-0 lg:px-5 lg:py-3.5">
                  {entry.details}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </DataTableShell>
    </div>
  );
}
