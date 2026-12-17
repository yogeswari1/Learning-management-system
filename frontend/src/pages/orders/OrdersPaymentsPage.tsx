import { useState } from "react";
import {
  CheckCircle2,
  Clock3,
  CreditCard,
  Download,
  Eye,
  Receipt,
  RefreshCw,
  RotateCcw,
} from "lucide-react";

import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar } from "@/components/shared/FilterToolbar";
import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import {
  SampleDataBadge,
  SampleDataNotice,
} from "@/components/ui/sample-data-badge";
import { Select } from "@/components/ui/select";
import type {
  SampleOrderRecord,
  SampleOrderStatus,
} from "@/data/sampleData/operations";
import { querySampleOrders } from "@/data/sampleData/sampleDataService";
import { formatCount, formatRevenue, formatShortDate } from "@/lib/formatters";

type OrderStatusFilter = "all" | SampleOrderStatus;
type OrderRangeFilter = "7d" | "30d" | "90d" | "all";

const STATUS_TABS: readonly { value: OrderStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

const ORDER_STATUS_META: Record<
  SampleOrderStatus,
  { label: string; variant: "success" | "warning" | "error" | "outline" }
> = {
  paid: { label: "Paid", variant: "success" },
  pending: { label: "Pending", variant: "warning" },
  failed: { label: "Failed", variant: "error" },
  refunded: { label: "Refunded", variant: "outline" },
};

export function OrdersPaymentsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>("all");
  const [rangeFilter, setRangeFilter] = useState<OrderRangeFilter>("all");
  const [page, setPage] = useState(1);
  const [selectedOrder, setSelectedOrder] = useState<SampleOrderRecord | null>(
    null
  );

  const pageData = querySampleOrders({
    search: searchInput,
    status: statusFilter,
    range: rangeFilter,
    page,
    pageSize: 8,
  });

  const totalPages = Math.max(1, Math.ceil(pageData.count / 8));
  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    statusFilter !== "all" ||
    rangeFilter !== "all";

  const orderKpis: KpiMetricItem[] = [
    {
      id: "gross-revenue",
      label: "Gross Revenue",
      value: formatRevenue(pageData.summary.totalRevenue, "USD") ?? "--",
      caption: "Settled sample billing",
      icon: CreditCard,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "completed-orders",
      label: "Completed Orders",
      value: formatCount(pageData.summary.paidCount) ?? "--",
      caption: "Paid invoices",
      icon: CheckCircle2,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "pending-payments",
      label: "Pending Payments",
      value: formatCount(pageData.summary.pendingCount) ?? "--",
      caption: "Awaiting settlement",
      icon: Clock3,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "refunded-orders",
      label: "Refunded",
      value: formatCount(pageData.summary.refundedCount) ?? "--",
      caption: "Issued reversals",
      icon: RotateCcw,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
  ];

  const handleClearFilters = () => {
    setSearchInput("");
    setStatusFilter("all");
    setRangeFilter("all");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Commercial & Billing"
        title="Orders & Payments"
        description="Track commercial transactions, settlement status, invoice records, and refund workflows across course purchases."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setPage(1)}
              title="Refresh sample ledger view"
            >
              <RefreshCw className="text-[#6D28D9]" />
              <span>Refresh</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled
              title="Backend export API pending"
            >
              <Download />
              <span>Export Ledger</span>
            </Button>
          </>
        }
      />

      <KpiCardGrid
        items={orderKpis}
        ariaLabel="Orders and payments metrics"
        showInlineBadges={false}
      />

      <SampleDataNotice
        endpoint="/api/v1/orders/"
        summaryText="Displaying sample enterprise billing transactions in frontend memory only — never written to Django or PostgreSQL."
      />

      <FilterToolbar
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder="Search order #, learner, or course..."
        searchAriaLabel="Search orders and payments"
        clearAriaLabel="Clear order search"
        tabs={STATUS_TABS}
        activeTab={statusFilter}
        onTabChange={(next) => {
          setStatusFilter(next);
          setPage(1);
        }}
        tabsAriaLabel="Order status filter"
        extraControls={
          <div className="w-full sm:w-44">
            <Select
              aria-label="Filter orders by period"
              value={rangeFilter}
              onChange={(e) => {
                setRangeFilter(e.target.value as OrderRangeFilter);
                setPage(1);
              }}
            >
              <option value="all">All time</option>
              <option value="7d">Last 7 days</option>
              <option value="30d">Last 30 days</option>
              <option value="90d">Last 90 days</option>
            </Select>
          </div>
        }
      />

      <SlideOverDrawer
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={
          selectedOrder
            ? `Invoice Detail · ${selectedOrder.order_number}`
            : "Invoice Detail"
        }
        subtitle={
          selectedOrder
            ? `${selectedOrder.learner_name} (${selectedOrder.learner_email})`
            : undefined
        }
        headerBadge={<SampleDataBadge />}
      >
        {selectedOrder && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Course</p>
              <p className="mt-1 font-semibold text-[#171717]">
                {selectedOrder.course_title}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs text-[#64748B]">Amount</p>
                <p className="mt-1 font-bold tabular-nums text-[#171717]">
                  {formatRevenue(selectedOrder.amount, selectedOrder.currency)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs text-[#64748B]">Status</p>
                <div className="mt-1">
                  <Badge variant={ORDER_STATUS_META[selectedOrder.status].variant}>
                    {ORDER_STATUS_META[selectedOrder.status].label}
                  </Badge>
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Payment Method</p>
              <p className="mt-1 font-medium text-[#171717]">
                {selectedOrder.payment_method}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Transaction Date</p>
              <p className="mt-1 tabular-nums text-[#171717]">
                {formatShortDate(selectedOrder.created_at)}
              </p>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <DataTableShell
        title="Transaction Ledger"
        description={`${pageData.count} ${
          pageData.count === 1 ? "order" : "orders"
        } matching filters`}
        headerBadge={<SampleDataBadge />}
        page={page}
        totalPages={totalPages}
        totalCount={pageData.count}
        itemLabelSingular="order"
        itemLabelPlural="orders"
        hasPrevious={Boolean(pageData.previous) && page > 1}
        hasNext={Boolean(pageData.next)}
        onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setPage((p) => p + 1)}
      >
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
            <tr>
              <th className="px-5 py-3">Order #</th>
              <th className="px-4 py-3">Learner</th>
              <th className="px-4 py-3">Course</th>
              <th className="px-4 py-3">Amount</th>
              <th className="px-4 py-3">Method</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Date</th>
              <th className="px-5 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] bg-white">
            {pageData.results.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-5 py-14 text-center">
                  <div className="mx-auto flex max-w-md flex-col items-center space-y-2.5">
                    <div className="flex size-11 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
                      <Receipt className="size-5" />
                    </div>
                    <h2 className="text-sm font-semibold text-[#171717]">
                      No sample orders match your filters
                    </h2>
                    <p className="text-xs text-[#64748B]">
                      Adjust your search query, status tab, or date window.
                    </p>
                    {hasActiveFilters && (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={handleClearFilters}
                      >
                        Clear Filters
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              pageData.results.map((order) => {
                const statusMeta = ORDER_STATUS_META[order.status];
                return (
                  <tr
                    key={order.id}
                    className="transition-colors hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#171717]">
                      {order.order_number}
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#171717]">
                        {order.learner_name}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {order.learner_email}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 font-medium text-[#171717]">
                      {order.course_title}
                    </td>
                    <td className="px-4 py-3.5 font-semibold tabular-nums text-[#171717]">
                      {formatRevenue(order.amount, order.currency) ?? "--"}
                    </td>
                    <td className="px-4 py-3.5 text-[#64748B]">
                      {order.payment_method}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-[#64748B]">
                      {formatShortDate(order.created_at)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setSelectedOrder(order)}
                      >
                        <Eye className="text-[#6D28D9]" />
                        <span>View</span>
                      </Button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </DataTableShell>
    </div>
  );
}
