
import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, CreditCard, Receipt, Search } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { KpiCard, type KpiMetricItem } from "@/components/ui/kpi-card";
import { Select } from "@/components/ui/select";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import type { LearnerDemoPurchase } from "@/data/learnerDemoData";
import {
  fetchMyPayments,
  type PaymentRecord,
} from "@/lib/payments-api";
import { formatRevenue, formatShortDate } from "@/lib/formatters";

type HistoryOrder = {
  id: string;
  orderNumber: string;
  courseTitle: string;
  purchasedAt: string;
  paymentMethod: string;
  amount: number;
  currency: string;
  status: string;
  utrNumber?: string;
  rejectionReason?: string | null;
  source: "demo" | "backend";
};

function getPaymentStatus(status: string) {
  switch (status) {
    case "approved":
    case "paid":
      return "Approved";
    case "rejected":
    case "failed":
      return "Rejected";
    case "pending":
    case "created":
      return "Pending";
    case "refunded":
      return "Refunded";
    default:
      return status;
  }
}

function getStatusBadge(status: string) {
  if (status === "Approved" || status === "Paid" || status === "Completed") {
    return <Badge variant="success">{status}</Badge>;
  }

  return <Badge variant="outline">{status}</Badge>;
}

function formatPaymentMethod(method: string) {
  if (method === "upi") return "UPI";
  if (method === "bank_transfer") return "Bank Transfer";
  return method;
}

export function LearnerPurchaseHistoryPage() {
  const { purchases } = useLearnerDemo();

  const [backendPayments, setBackendPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] = useState<HistoryOrder | null>(null);

  useEffect(() => {
    let active = true;

    async function loadPayments() {
      try {
        setLoading(true);
        setLoadError("");

        const records = await fetchMyPayments();

        if (active) {
          setBackendPayments(records);
        }
      } catch (error) {
        if (active) {
          setLoadError(
            error instanceof Error
              ? error.message
              : "Unable to load payment history."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPayments();

    return () => {
      active = false;
    };
  }, []);

  const demoOrders: HistoryOrder[] = useMemo(
    () =>
      purchases.map((item: LearnerDemoPurchase) => ({
        id: `demo-${item.id}`,
        orderNumber: item.orderNumber,
        courseTitle: item.courseTitle,
        purchasedAt: item.purchasedAt,
        paymentMethod: item.paymentMethod,
        amount: item.amount,
        currency: item.currency,
        status: item.status,
        source: "demo",
      })),
    [purchases]
  );

  const realOrders: HistoryOrder[] = useMemo(
    () =>
      backendPayments.map((payment) => ({
        id: payment.id,
        orderNumber: `PAY-${payment.id.slice(0, 8).toUpperCase()}`,
        courseTitle: payment.course_title,
        purchasedAt: payment.created_at,
        paymentMethod: formatPaymentMethod(payment.payment_method),
        amount: Number(payment.amount),
        currency: payment.currency,
        status: getPaymentStatus(payment.status),
        utrNumber: payment.utr_number,
        rejectionReason: payment.rejection_reason,
        source: "backend",
      })),
    [backendPayments]
  );

  const allOrders = useMemo(
    () => [...realOrders, ...demoOrders],
    [realOrders, demoOrders]
  );

  const totalSpend = useMemo(
    () =>
      allOrders
        .filter(
          (order) =>
            order.status === "Approved" ||
            order.status === "Paid" ||
            order.status === "Completed"
        )
        .reduce((sum, order) => sum + order.amount, 0),
    [allOrders]
  );

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();

    return allOrders.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) {
        return false;
      }

      if (needle) {
        return (
          item.orderNumber.toLowerCase().includes(needle) ||
          item.courseTitle.toLowerCase().includes(needle) ||
          item.utrNumber?.toLowerCase().includes(needle)
        );
      }

      return true;
    });
  }, [allOrders, search, statusFilter]);

  const settledCount = allOrders.filter(
    (item) =>
      item.status === "Approved" ||
      item.status === "Paid" ||
      item.status === "Completed"
  ).length;

  const kpis: KpiMetricItem[] = [
    {
      id: "pur-count",
      label: "Total Orders",
      value: String(allOrders.length),
      caption: "Demo and submitted payments",
      icon: Receipt,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "pur-spend",
      label: "Total Paid",
      value: formatRevenue(totalSpend, "INR") ?? "₹0",
      caption: "Approved payments and demo purchases",
      icon: CreditCard,
      isAvailable: true,
      tone: "success",
    },
    {
      id: "pur-paid",
      label: "Approved Orders",
      value: String(settledCount),
      caption: "Payments approved or settled",
      icon: CheckCircle2,
      isAvailable: true,
      tone: "brand",
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learner Portal · Billing"
        title="Purchase History"
        description="Track your course payments, verification status, and purchase receipts."
      />

      <SlideOverDrawer
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder?.orderNumber ?? "Receipt"}
        subtitle={selectedOrder?.courseTitle}
        headerBadge={
          selectedOrder ? getStatusBadge(selectedOrder.status) : undefined
        }
      >
        {selectedOrder && (
          <div className="space-y-4 text-xs">
            <div className="space-y-3 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p>
                <span className="text-[#64748B]">Order ID: </span>
                <span className="font-mono font-bold text-[#171717]">
                  {selectedOrder.orderNumber}
                </span>
              </p>

              <p>
                <span className="text-[#64748B]">Course: </span>
                <span className="font-semibold text-[#171717]">
                  {selectedOrder.courseTitle}
                </span>
              </p>

              <p>
                <span className="text-[#64748B]">Date: </span>
                <span className="font-semibold text-[#171717]">
                  {formatShortDate(selectedOrder.purchasedAt)}
                </span>
              </p>

              <p>
                <span className="text-[#64748B]">Payment Method: </span>
                <span className="font-semibold text-[#171717]">
                  {selectedOrder.paymentMethod}
                </span>
              </p>

              <p>
                <span className="text-[#64748B]">Total Amount: </span>
                <span className="font-extrabold text-[#171717]">
                  {selectedOrder.amount === 0
                    ? "Free"
                    : formatRevenue(
                        selectedOrder.amount,
                        selectedOrder.currency
                      ) ?? "—"}
                </span>
              </p>

              {selectedOrder.utrNumber && (
                <p>
                  <span className="text-[#64748B]">UTR / Reference Number: </span>
                  <span className="font-mono font-semibold text-[#171717]">
                    {selectedOrder.utrNumber}
                  </span>
                </p>
              )}

              {selectedOrder.rejectionReason && (
                <div className="rounded-lg border border-red-200 bg-red-50 p-3">
                  <p className="font-semibold text-red-700">
                    Rejection Reason
                  </p>
                  <p className="mt-1 text-red-600">
                    {selectedOrder.rejectionReason}
                  </p>
                </div>
              )}

              {selectedOrder.status === "Pending" && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-800">
                  Your payment is waiting for Super Admin verification. Course
                  access will be activated after approval.
                </p>
              )}

              {selectedOrder.status === "Approved" && (
                <p className="rounded-lg border border-green-200 bg-green-50 p-3 text-green-700">
                  Your payment has been approved.
                </p>
              )}
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <div className="grid gap-4 sm:grid-cols-3">
        {kpis.map((item) => (
          <KpiCard key={item.id} item={item} />
        ))}
      </div>

      <Card className="border-[#E2E8F0] bg-white">
        <CardContent className="space-y-4 p-5">
          {loadError && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {loadError}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-8">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                type="search"
                aria-label="Search purchase history"
                placeholder="Search by order #, course or UTR..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="pl-9"
              />
            </div>

            <div className="md:col-span-4">
              <Select
                aria-label="Filter order status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">All Statuses</option>
                <option value="Pending">Pending</option>
                <option value="Approved">Approved</option>
                <option value="Rejected">Rejected</option>
                <option value="Paid">Paid</option>
                <option value="Completed">Completed</option>
                <option value="Refunded">Refunded</option>
              </Select>
            </div>
          </div>

          {loading && (
            <p className="py-4 text-center text-sm text-[#64748B]">
              Loading payment history...
            </p>
          )}

          {!loading && filtered.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#CBD5E1] py-10 text-center">
              <Receipt className="mx-auto mb-2 size-8 text-[#94A3B8]" />
              <p className="font-semibold text-[#334155]">
                No purchase records found
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Your course purchases and submitted payments will appear here.
              </p>
            </div>
          )}

          {!loading && filtered.length > 0 && (
            <div>
              <table className="block w-full border-collapse text-left text-xs lg:table">
                <thead className="hidden lg:table-header-group">
                  <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                    <th className="py-2.5 font-semibold">Order #</th>
                    <th className="py-2.5 font-semibold">Course</th>
                    <th className="py-2.5 font-semibold">Date</th>
                    <th className="py-2.5 font-semibold">Payment Method</th>
                    <th className="py-2.5 font-semibold">Amount</th>
                    <th className="py-2.5 font-semibold">Status</th>
                    <th className="py-2.5 text-right font-semibold">Receipt</th>
                  </tr>
                </thead>

                <tbody className="block space-y-2.5 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0]">
                  {filtered.map((order) => (
                    <tr
                      key={order.id}
                      className="block rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/50 p-3 lg:table-row lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
                    >
                      <td className="flex items-center justify-between gap-2 pb-1 font-mono font-bold text-[#171717] lg:table-cell lg:py-3">
                        <span className="font-sans text-[10px] font-semibold uppercase text-[#64748B] lg:hidden">
                          Order #
                        </span>
                        <span>{order.orderNumber}</span>
                      </td>

                      <td className="flex items-center justify-between gap-2 py-0.5 font-medium text-[#171717] lg:table-cell lg:py-3">
                        <span className="text-[10px] font-semibold uppercase text-[#64748B] lg:hidden">
                          Course
                        </span>
                        <span className="truncate">{order.courseTitle}</span>
                      </td>

                      <td className="flex items-center justify-between gap-2 py-0.5 text-[#64748B] lg:table-cell lg:py-3">
                        <span className="text-[10px] font-semibold uppercase lg:hidden">
                          Date
                        </span>
                        <span>{formatShortDate(order.purchasedAt)}</span>
                      </td>

                      <td className="flex items-center justify-between gap-2 py-0.5 text-[#64748B] lg:table-cell lg:py-3">
                        <span className="text-[10px] font-semibold uppercase lg:hidden">
                          Method
                        </span>
                        <span>{order.paymentMethod}</span>
                      </td>

                      <td className="flex items-center justify-between gap-2 py-0.5 font-bold text-[#171717] tabular-nums lg:table-cell lg:py-3">
                        <span className="font-sans text-[10px] font-semibold uppercase text-[#64748B] lg:hidden">
                          Amount
                        </span>
                        <span>
                          {order.amount === 0
                            ? "Free"
                            : formatRevenue(order.amount, order.currency) ??
                              "—"}
                        </span>
                      </td>

                      <td className="flex items-center justify-between gap-2 py-0.5 lg:table-cell lg:py-3">
                        <span className="text-[10px] font-semibold uppercase text-[#64748B] lg:hidden">
                          Status
                        </span>
                        {getStatusBadge(order.status)}
                      </td>

                      <td className="block border-t border-[#E2E8F0] pt-2 text-right lg:table-cell lg:border-0 lg:py-3">
                        <Button
                          type="button"
                          variant="outline"
                          size="xs"
                          onClick={() => setSelectedOrder(order)}
                        >
                          View Receipt
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
