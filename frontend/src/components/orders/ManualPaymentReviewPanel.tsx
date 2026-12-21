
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
import {
  approvePayment,
  fetchPendingPayments,
  rejectPayment,
  type PaymentRecord,
} from "@/lib/payments-api";
import { formatRevenue, formatShortDate } from "@/lib/formatters";

export function ManualPaymentReviewPanel() {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [actionId, setActionId] = useState<string | null>(null);
  const [selectedPayment, setSelectedPayment] =
    useState<PaymentRecord | null>(null);
  const [notice, setNotice] = useState("");

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const records = await fetchPendingPayments();
      setPayments(records);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load pending payments."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const handleApprove = async (payment: PaymentRecord) => {
    const confirmed = window.confirm(
      `Verify the transaction and approve payment for "${payment.course_title}"? This will activate learner enrollment.`
    );

    if (!confirmed) return;

    setActionId(payment.id);
    setNotice("");
    setError("");

    try {
      await approvePayment(payment.id);
      setNotice("Payment approved. Learner enrollment has been activated.");
      setSelectedPayment(null);
      await loadPayments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Payment approval failed."
      );
    } finally {
      setActionId(null);
    }
  };

  const handleReject = async (payment: PaymentRecord) => {
    const reason = window.prompt(
      "Enter the reason for rejecting this payment:"
    );

    if (reason === null) return;

    if (!reason.trim()) {
      setError("A rejection reason is required.");
      return;
    }

    setActionId(payment.id);
    setNotice("");
    setError("");

    try {
      await rejectPayment(payment.id, reason.trim());
      setNotice("Payment rejected successfully.");
      setSelectedPayment(null);
      await loadPayments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Payment rejection failed."
      );
    } finally {
      setActionId(null);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <div className="flex items-center gap-2">
            <Clock3 className="size-5 text-[#D97706]" />
            <h2 className="text-base font-bold text-[#171717]">
              Manual Payment Verification
            </h2>
            <Badge variant="warning">{payments.length} Pending</Badge>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">
            Review learner transaction references and payment proof before
            activating course access.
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
          Loading pending payments...
        </div>
      ) : payments.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-10 text-center">
          <CheckCircle2 className="mx-auto size-8 text-emerald-600" />
          <p className="mt-2 text-sm font-semibold text-[#171717]">
            No pending payments
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            New learner payment submissions will appear here.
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
                    {payment.course_title}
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
          aria-labelledby="payment-proof-title"
          onClick={() => setSelectedPayment(null)}
        >
          <div
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3
                  id="payment-proof-title"
                  className="font-bold text-[#171717]"
                >
                  Payment Proof
                </h3>
                <p className="mt-1 text-xs text-[#64748B]">
                  {selectedPayment.course_title}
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
            </div>

            {selectedPayment.proof_image ? (
              <div className="mt-4">
                <p className="mb-2 text-xs font-semibold text-[#64748B]">
                  Uploaded transaction screenshot
                </p>
                <a
                  href={selectedPayment.proof_image}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-semibold text-[#6D28D9] underline"
                >
                  Open original proof image
                </a>
                <img
                  src={selectedPayment.proof_image}
                  alt="Learner submitted payment proof"
                  className="mt-3 max-h-[420px] w-full rounded-lg border border-[#E2E8F0] object-contain"
                />
              </div>
            ) : (
              <p className="mt-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-800">
                No proof image was uploaded.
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

