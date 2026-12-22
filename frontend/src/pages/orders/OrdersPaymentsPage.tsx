import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  CreditCard,
  Download,
  Eye,
  Receipt,
  RefreshCw,
  RotateCcw,
} from "lucide-react";

import { ManualPaymentReviewPanel } from "@/components/orders/ManualPaymentReviewPanel";
import { SubscriptionPaymentReviewPanel } from "@/components/orders/SubscriptionPaymentReviewPanel";
import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar } from "@/components/shared/FilterToolbar";
import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { Select } from "@/components/ui/select";
import { TableSkeleton } from "@/components/ui/skeleton";
import { formatCount, formatRevenue, formatShortDate } from "@/lib/formatters";
import {
  fetchOrders,
  type OrderRangeFilter,
  type OrderRecord,
  type OrderStatus,
  type OrderStatusFilter,
  type PaginatedOrdersResponse,
} from "@/lib/orders-api";

const STATUS_TABS: readonly { value: OrderStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "paid", label: "Paid" },
  { value: "pending", label: "Pending" },
  { value: "failed", label: "Failed" },
  { value: "refunded", label: "Refunded" },
];

const ORDER_STATUS_META: Record<
  OrderStatus,
  { label: string; variant: "success" | "warning" | "error" | "outline" }
> = {
  paid: { label: "Paid", variant: "success" },
  pending: { label: "Pending", variant: "warning" },
  failed: { label: "Failed", variant: "error" },
  refunded: { label: "Refunded", variant: "outline" },
};

const EMPTY_ORDERS_PAGE: PaginatedOrdersResponse = {
  count: 0,
  next: null,
  previous: null,
  summary: {
    total_revenue: 0,
    paid_count: 0,
    pending_count: 0,
    refunded_count: 0,
  },
  results: [],
};

export function OrdersPaymentsPage() {
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatusFilter>("all");
  const [rangeFilter, setRangeFilter] = useState<OrderRangeFilter>("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pageData, setPageData] =
    useState<PaginatedOrdersResponse>(EMPTY_ORDERS_PAGE);
  const [selectedOrder, setSelectedOrder] = useState<OrderRecord | null>(null);

  const loadOrders = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetchOrders(
          {
            search: searchInput,
            status: statusFilter,
            range: rangeFilter,
            page,
            pageSize: 8,
          },
          signal
        );
        if (!signal?.aborted) {
          setPageData(res);
        }
      } catch (err) {
        if (!signal?.aborted) {
          setPageData(EMPTY_ORDERS_PAGE);
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load orders and payment transactions."
          );
        }
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [searchInput, statusFilter, rangeFilter, page]
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadOrders(controller.signal);
    return () => controller.abort();
  }, [loadOrders]);

  const totalPages = Math.max(1, Math.ceil(pageData.count / 8));
  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    statusFilter !== "all" ||
    rangeFilter !== "all";

  const orderKpis: KpiMetricItem[] = [
    {
      id: "gross-revenue",
      label: "Gross Revenue",
      value: loading
        ? "â€”"
        : (formatRevenue(pageData.summary.total_revenue, "INR") ?? "₹0.00"),
      caption: "Settled course enrollments",
      icon: CreditCard,
      isAvailable: !error,
      loading,
      tone: "brand",
    },
    {
      id: "completed-orders",
      label: "Completed Orders",
      value: loading ? "â€”" : (formatCount(pageData.summary.paid_count) ?? "0"),
      caption: "Paid transactions",
      icon: CheckCircle2,
      isAvailable: !error,
      loading,
      tone: "success",
    },
    {
      id: "pending-payments",
      label: "Pending Payments",
      value: loading
        ? "â€”"
        : (formatCount(pageData.summary.pending_count) ?? "0"),
      caption: "Awaiting settlement",
      icon: Clock3,
      isAvailable: !error,
      loading,
      tone: "warning",
    },
    {
      id: "refunded-orders",
      label: "Refunded",
      value: loading
        ? "â€”"
        : (formatCount(pageData.summary.refunded_count) ?? "0"),
      caption: "Cancelled / reversed",
      icon: RotateCcw,
      isAvailable: !error,
      loading,
      tone: "neutral",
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
        eyebrow="HRX LMS Â· Commercial & Billing"
        title="Orders & Payments"
        description="Track commercial transactions, settlement status, invoice records, and refund workflows across course purchases."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadOrders()}
              disabled={loading}
              title="Refresh orders ledger"
            >
              <RefreshCw
                className={loading ? "animate-spin text-[#6D28D9]" : "text-[#6D28D9]"}
              />
              <span>Refresh</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled
              title="CSV export coming in a later phase"
            >
              <Download />
              <span>Export Ledger</span>
            </Button>
          </>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => void loadOrders()}
          >
            Retry
          </Button>
        </div>
      )}

      <KpiCardGrid
        items={orderKpis}
        ariaLabel="Orders and payments metrics"
        showInlineBadges={false}
      />

      <ManualPaymentReviewPanel />
      <SubscriptionPaymentReviewPanel />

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
            ? `Invoice Detail Â· ${selectedOrder.order_number}`
            : "Invoice Detail"
        }
        subtitle={
          selectedOrder
            ? `${selectedOrder.learner_name} (${selectedOrder.learner_email})`
            : undefined
        }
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
              <p className="text-xs text-[#64748B]">Enrollment Reference</p>
              <p className="mt-1 font-mono text-xs text-[#171717]">
                {selectedOrder.enrollment_id} ({selectedOrder.enrollment_status})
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
        {loading ? (
          <div className="p-4">
            <TableSkeleton rows={5} />
          </div>
        ) : (
          <table className="block w-full text-left text-sm lg:table">
            <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:table-header-group">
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
            <tbody className="block space-y-3 bg-[#F8FAFC]/60 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
              {pageData.results.length === 0 ? (
                <tr className="block rounded-xl border border-[#E2E8F0] bg-white lg:table-row lg:rounded-none lg:border-0">
                  <td colSpan={8} className="block px-5 py-14 text-center lg:table-cell">
                    <div className="mx-auto flex max-w-md flex-col items-center space-y-2.5">
                      <div className="flex size-11 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
                        <Receipt className="size-5" />
                      </div>
                      <h2 className="text-sm font-semibold text-[#171717]">
                        {hasActiveFilters
                          ? "No orders match your filters"
                          : "No orders recorded yet"}
                      </h2>
                      <p className="text-xs text-[#64748B]">
                        {hasActiveFilters
                          ? "Adjust your search query, status tab, or date window."
                          : "Completed course enrollments and payment transactions will appear here."}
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
                      className="block rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition-colors hover:bg-[#F8FAFC] lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none"
                    >
                      <td className="flex items-center justify-between gap-2 pb-1.5 font-mono text-xs font-semibold text-[#171717] lg:table-cell lg:px-5 lg:py-3.5">
                        <span className="font-sans text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                          Order #
                        </span>
                        <span>{order.order_number}</span>
                      </td>
                      <td className="block py-1.5 lg:table-cell lg:px-4 lg:py-3.5">
                        <p className="font-semibold text-[#171717]">
                          {order.learner_name}
                        </p>
                        <p className="text-xs text-[#64748B]">
                          {order.learner_email}
                        </p>
                      </td>
                      <td className="flex items-center justify-between gap-2 py-1 text-xs font-medium text-[#171717] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                        <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                          Course
                        </span>
                        <span className="truncate">{order.course_title}</span>
                      </td>
                      <td className="flex items-center justify-between gap-2 py-1 text-xs font-semibold tabular-nums text-[#171717] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                        <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                          Amount
                        </span>
                        <span>{formatRevenue(order.amount, order.currency) ?? "--"}</span>
                      </td>
                      <td className="flex items-center justify-between gap-2 py-1 text-xs text-[#64748B] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                        <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                          Method
                        </span>
                        <span>{order.payment_method}</span>
                      </td>
                      <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                        <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                          Status
                        </span>
                        <Badge variant={statusMeta.variant}>
                          {statusMeta.label}
                        </Badge>
                      </td>
                      <td className="flex items-center justify-between gap-2 py-1 text-xs tabular-nums text-[#64748B] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                        <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                          Date
                        </span>
                        <span>{formatShortDate(order.created_at)}</span>
                      </td>
                      <td className="block border-t border-[#E2E8F0] pt-2.5 text-right lg:table-cell lg:border-0 lg:px-5 lg:py-3.5">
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
        )}
      </DataTableShell>
    </div>
  );
}

