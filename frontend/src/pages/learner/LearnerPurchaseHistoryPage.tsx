import { useMemo, useState } from "react";
import { CheckCircle2, CreditCard, Receipt, Search } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { KpiCard, type KpiMetricItem } from "@/components/ui/kpi-card";
import { SampleDataBadge } from "@/components/ui/sample-data-badge";
import { Select } from "@/components/ui/select";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import type { LearnerDemoPurchase } from "@/data/learnerDemoData";
import { formatRevenue, formatShortDate } from "@/lib/formatters";

export function LearnerPurchaseHistoryPage() {
  const { purchases } = useLearnerDemo();
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [selectedOrder, setSelectedOrder] =
    useState<LearnerDemoPurchase | null>(null);

  const totalSpend = useMemo(
    () =>
      purchases
        .filter((p) => p.status !== "Refunded")
        .reduce((sum, p) => sum + p.amount, 0),
    [purchases]
  );

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return purchases.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (needle) {
        return (
          item.orderNumber.toLowerCase().includes(needle) ||
          item.courseTitle.toLowerCase().includes(needle)
        );
      }
      return true;
    });
  }, [purchases, search, statusFilter]);

  const kpis: KpiMetricItem[] = [
    {
      id: "pur-count",
      label: "Total Orders",
      value: String(purchases.length),
      caption: "Demo purchase records",
      icon: Receipt,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "pur-spend",
      label: "Total Demo Spend",
      value: formatRevenue(totalSpend, "USD") ?? "$0",
      caption: "Sample billing summary",
      icon: CreditCard,
      isAvailable: true,
      tone: "success",
    },
    {
      id: "pur-paid",
      label: "Settled Invoices",
      value: String(
        purchases.filter((p) => p.status === "Paid" || p.status === "Completed")
          .length
      ),
      caption: "Active course receipts",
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
        description="Inspect demo enrollment receipts, order numbers, and billing methods."
        actions={<SampleDataBadge />}
      />

      <SlideOverDrawer
        open={Boolean(selectedOrder)}
        onClose={() => setSelectedOrder(null)}
        title={selectedOrder?.orderNumber ?? "Receipt"}
        subtitle={selectedOrder?.courseTitle}
        headerBadge={
          selectedOrder ? (
            <Badge variant="success">{selectedOrder.status}</Badge>
          ) : undefined
        }
      >
        {selectedOrder && (
          <div className="space-y-4 text-xs">
            <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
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
                    : (formatRevenue(
                        selectedOrder.amount,
                        selectedOrder.currency
                      ) ?? "—")}
                </span>
              </p>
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
          <div className="grid gap-3 md:grid-cols-12">
            <div className="relative md:col-span-8">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                type="search"
                aria-label="Search purchase history"
                placeholder="Search by order # or course..."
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
                <option value="Paid">Paid</option>
                <option value="Completed">Completed</option>
                <option value="Refunded">Refunded</option>
              </Select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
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
              <tbody className="divide-y divide-[#E2E8F0]">
                {filtered.map((order) => (
                  <tr key={order.id}>
                    <td className="py-3 font-mono font-bold text-[#171717]">
                      {order.orderNumber}
                    </td>
                    <td className="py-3 font-medium text-[#171717]">
                      {order.courseTitle}
                    </td>
                    <td className="py-3 text-[#64748B]">
                      {formatShortDate(order.purchasedAt)}
                    </td>
                    <td className="py-3 text-[#64748B]">
                      {order.paymentMethod}
                    </td>
                    <td className="py-3 font-bold text-[#171717] tabular-nums">
                      {order.amount === 0
                        ? "Free"
                        : (formatRevenue(order.amount, order.currency) ?? "—")}
                    </td>
                    <td className="py-3">
                      <Badge variant="success">{order.status}</Badge>
                    </td>
                    <td className="py-3 text-right">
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
        </CardContent>
      </Card>
    </div>
  );
}
