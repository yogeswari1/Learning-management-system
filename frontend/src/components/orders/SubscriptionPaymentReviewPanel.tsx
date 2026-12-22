
import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  Eye,
  RefreshCw,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatRevenue, formatShortDate } from "@/lib/formatters";
import {
  approveSubscriptionPayment,
  fetchPendingSubscriptionPayments,
  rejectSubscriptionPayment,
  type SubscriptionPaymentRecord,
} from "@/lib/subscriptions-api";

export function SubscriptionPaymentReviewPanel() {
  const [payments, setPayments] = useState<SubscriptionPaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [actionId, setActionId] = useState<string | null>(null);
  const [selectedPayment, setSelectedPayment] =
    useState<SubscriptionPaymentRecord | null>(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      setPayments(await fetchPendingSubscriptionPayments());
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load subscription payments."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const handleApprove = async (payment: SubscriptionPaymentRecord) => {
    const confirmed = window.confirm(
      `Have you verified UTR ${payment.utr_number} and the payment of ${payment.currency} ${payment.amount}? Approving will activate the learner's subscription.`
    );

    if (!confirmed) return;

    setActionId(payment.id);
    setError("");
    setNotice("");

    try {
      await approveSubscriptionPayment(payment.id);
      setNotice("Subscription payment approved. The subscription is activated.");
      setSelectedPayment(null);
      await loadPayments();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Subscription payment approval failed."
      );
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (payment: SubscriptionPaymentRecord) => {
    const reason = window.prompt(
      "Enter the reason for rejecting this subscription payment:"
    );

    if (reason === null) return;

    if (!reason.trim()) {
      setError("A rejection reason is required.");
      return;
    }

    setActionId(payment.id);
    setError("");
    setNotice("");

    try {
      await rejectSubscriptionPayment(payment.id, reason.trim());
      setNotice("Subscription payment rejected.");
      setSelectedPayment(null);
      await loadPayments();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Subscription payment rejection failed."
      );
    } finally {
      setActionId(null);
    }
  };

  const proofUrl =
    selectedPayment?.proof_image_url ?? selectedPayment?.proof_image ?? null;

  const isPdf = proofUrl?.toLowerCase().split("?")[0].endsWith(".pdf");

  return (
    <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Clock3 className="size-5 text-[#D97706]" />
            <h2 className="text-base font-bold text-[#171717]">
              Subscription Payment Verification
            </h2>
            <Badge variant="warning">{payments.length} Pending</Badge>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            Verify manual UPI and bank-transfer payments before activating
            learner subscriptions.
          </p>
        </div>

        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void loadPayments()}
          disabled={loading || actionId !== null}
        >
          <RefreshCw className={loading ? "animate-spin" : ""} />
          Refresh
        </Button>
      </div>

      {notice && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800"
        >
          {notice}
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-10 text-center text-sm text-[#64748B]">
          Loading subscription payment submissions...
        </div>
      ) : payments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-10 text-center">
          <CheckCircle2 className="mx-auto size-8 text-emerald-600" />
          <p className="mt-2 text-sm font-semibold text-[#171717]">
            No pending subscription payments
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            New learner submissions will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {payments.map((payment) => (
            <article
              key={payment.id}
              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/70 p-4"
            >
              <div className="flex flex-col justify-between gap-3 sm:flex-row">
                <div className="min-w-0 space-y-1">
                  <p className="font-semibold text-[#171717]">
                    {payment.plan.name}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    {payment.learner_email}
                  </p>
                  <p className="text-xs text-[#64748B]">
                    Submitted: {formatShortDate(payment.created_at)}
                  </p>
                </div>

                <div className="sm:text-right">
                  <p className="text-lg font-bold text-[#171717]">
                    {formatRevenue(
                      Number(payment.amount),
                      payment.currency
                    ) ?? `${payment.currency} ${payment.amount}`}
                  </p>
                  <Badge variant="warning">Pending Verification</Badge>
                </div>
              </div>

              <div className="mt-3 grid gap-2 rounded-lg border border-[#E2E8F0] bg-white p-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-[#64748B]">UTR / Reference: </span>
                  <span className="font-mono font-semibold text-[#171717]">
                    {payment.utr_number}
                  </span>
                </div>
                <div>
                  <span className="text-[#64748B]">Method: </span>
                  <span className="font-semibold text-[#171717]">
                    {payment.payment_method === "upi"
                      ? "UPI"
                      : "Bank Transfer"}
                  </span>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedPayment(payment)}
                >
                  <Eye />
                  View Proof
                </Button>

                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  disabled={actionId !== null}
                  onClick={() => void handleReject(payment)}
                >
                  <XCircle />
                  {actionId === payment.id ? "Processing..." : "Reject"}
                </Button>

                <Button
                  type="button"
                  size="sm"
                  disabled={actionId !== null}
                  onClick={() => void handleApprove(payment)}
                >
                  <CheckCircle2 />
                  {actionId === payment.id ? "Processing..." : "Approve"}
                </Button>
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedPayment && (
        <div
          className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="subscription-proof-title"
          onClick={() => setSelectedPayment(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="subscription-proof-title"
                  className="font-bold text-[#171717]"
                >
                  Subscription Payment Proof
                </h3>
                <p className="mt-1 text-xs text-[#64748B]">
                  {selectedPayment.plan.name}
                </p>
              </div>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => setSelectedPayment(null)}
              >
                Close
              </Button>
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-sm">
              <p>
                <span className="text-[#64748B]">Learner: </span>
                <span className="font-medium">
                  {selectedPayment.learner_email}
                </span>
              </p>
              <p>
                <span className="text-[#64748B]">UTR: </span>
                <span className="font-mono font-semibold">
                  {selectedPayment.utr_number}
                </span>
              </p>
              <p>
                <span className="text-[#64748B]">Amount: </span>
                <span className="font-bold">
                  {formatRevenue(
                    Number(selectedPayment.amount),
                    selectedPayment.currency
                  )}
                </span>
              </p>
              <p>
                <span className="text-[#64748B]">Payment method: </span>
                {selectedPayment.payment_method === "upi"
                  ? "UPI"
                  : "Bank Transfer"}
              </p>
            </div>

            {proofUrl ? (
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold text-[#64748B]">
                  Uploaded transaction proof
                </p>

                <a
                  href={proofUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-semibold text-[#6D28D9] underline"
                >
                  Open original proof
                </a>

                {isPdf ? (
                  <iframe
                    src={proofUrl}
                    title="Subscription payment proof PDF"
                    className="mt-3 h-[420px] w-full rounded-lg border border-[#E2E8F0]"
                  />
                ) : (
                  <img
                    src={proofUrl}
                    alt="Learner submitted subscription payment proof"
                    className="mt-3 max-h-[420px] w-full rounded-lg border border-[#E2E8F0] object-contain"
                  />
                )}
              </div>
            ) : (
              <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                No proof file is available.
              </p>
            )}

            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <Button
                type="button"
                size="sm"
                variant="destructive"
                disabled={actionId !== null}
                onClick={() => void handleReject(selectedPayment)}
              >
                Reject Payment
              </Button>
              <Button
                type="button"
                size="sm"
                disabled={actionId !== null}
                onClick={() => void handleApprove(selectedPayment)}
              >
                Approve Payment
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
