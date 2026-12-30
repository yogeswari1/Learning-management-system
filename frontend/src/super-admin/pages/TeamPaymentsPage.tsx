import { useCallback, useEffect, useState } from "react";

import { authenticatedFetch } from "@/lib/api";
import { formatCurrency } from "@/super-admin/utils/currency";

const BASE = "/api/v1/organizations/admin/team-payments";

type TeamPayment = {
  id: string;
  subscription: string;
  organization_name: string;
  submitted_by_email: string;
  amount: string;
  currency: string;
  payment_method: string;
  utr_number: string;
  proof_image: string;
  status: string;
  created_at: string;
};

function formatAmount(amount: string, currency: string) {
  return formatCurrency(amount, currency || "INR");
}

function formatDate(value: string) {
  return new Date(value).toLocaleString("en-IN");
}

async function getData<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    throw new Error(
      data?.detail ||
      data?.non_field_errors?.join(" ") ||
      "Request failed."
    );
  }

  return data as T;
}

export function TeamPaymentsPage() {
  const [payments, setPayments] = useState<TeamPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [selectedPayment, setSelectedPayment] =
    useState<TeamPayment | null>(null);

  const [reason, setReason] = useState("");

  const loadPayments = useCallback(async () => {
    setError("");

    try {
      const response = await authenticatedFetch(
        `${BASE}/pending/`
      );

      const data = await getData<
        TeamPayment[] | { results: TeamPayment[] }
      >(response);

      setPayments(Array.isArray(data) ? data : data.results);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load payments."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  async function approvePayment(payment: TeamPayment) {
    if (
      !window.confirm(
        `Approve ${payment.organization_name}'s payment and activate its Team Plan?`
      )
    ) {
      return;
    }

    setBusyId(payment.id);
    setError("");
    setSuccess("");

    try {
      const response = await authenticatedFetch(
        `${BASE}/${payment.id}/approve/`,
        {
          method: "POST",
        }
      );

      await getData(response);

      setSuccess(
        `${payment.organization_name}'s Team Plan was approved.`
      );

      await loadPayments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Approval failed."
      );
    } finally {
      setBusyId("");
    }
  }

  async function rejectPayment() {
    if (!selectedPayment || !reason.trim()) {
      setError("Please enter a rejection reason.");
      return;
    }

    setBusyId(selectedPayment.id);
    setError("");
    setSuccess("");

    try {
      const response = await authenticatedFetch(
        `${BASE}/${selectedPayment.id}/reject/`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            rejection_reason: reason.trim(),
          }),
        }
      );

      await getData(response);

      setSuccess("Payment was rejected successfully.");
      setSelectedPayment(null);
      setReason("");

      await loadPayments();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Rejection failed."
      );
    } finally {
      setBusyId("");
    }
  }

  return (
    <div className="space-y-6 p-6">
      <div>
        <h1 className="text-2xl font-bold">
          Team Plan Payments
        </h1>

        <p className="mt-1 text-sm text-gray-500">
          Verify organization payments and activate their Team Plans.
        </p>
      </div>

      {error && (
        <div className="rounded border border-red-300 bg-red-50 p-4 text-red-700">
          {error}
        </div>
      )}

      {success && (
        <div className="rounded border border-green-300 bg-green-50 p-4 text-green-700">
          {success}
        </div>
      )}

      {loading ? (
        <p>Loading pending payments...</p>
      ) : payments.length === 0 ? (
        <div className="rounded-lg border p-6">
          No pending Team Plan payments.
        </div>
      ) : (
        <div className="space-y-4">
          {payments.map((payment) => (
            <div
              key={payment.id}
              className="rounded-lg border p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h2 className="text-lg font-semibold">
                    {payment.organization_name}
                  </h2>

                  <p className="text-sm text-gray-500">
                    {payment.submitted_by_email}
                  </p>
                </div>

                <strong className="text-lg">
                  {formatAmount(
                    payment.amount,
                    payment.currency
                  )}
                </strong>
              </div>

              <div className="mt-4 grid gap-3 text-sm md:grid-cols-2">
                <p>
                  <strong>Payment method:</strong>{" "}
                  {payment.payment_method}
                </p>

                <p>
                  <strong>UTR:</strong>{" "}
                  {payment.utr_number}
                </p>

                <p>
                  <strong>Submitted:</strong>{" "}
                  {formatDate(payment.created_at)}
                </p>

                <p>
                  <strong>Status:</strong>{" "}
                  {payment.status}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-3">
                {payment.proof_image && (
                  <a
                    href={payment.proof_image}
                    target="_blank"
                    rel="noreferrer"
                    className="rounded border px-4 py-2 text-sm"
                  >
                    View payment proof
                  </a>
                )}

                <button
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => void approvePayment(payment)}
                  className="rounded bg-green-700 px-4 py-2 text-sm text-white disabled:opacity-50"
                >
                  {busyId === payment.id
                    ? "Processing..."
                    : "Approve payment"}
                </button>

                <button
                  type="button"
                  disabled={Boolean(busyId)}
                  onClick={() => {
                    setSelectedPayment(payment);
                    setReason("");
                    setError("");
                  }}
                  className="rounded border border-red-500 px-4 py-2 text-sm text-red-600 disabled:opacity-50"
                >
                  Reject payment
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {selectedPayment && (
        <div className="rounded-lg border border-red-300 p-5">
          <h2 className="text-lg font-semibold">
            Reject {selectedPayment.organization_name}'s payment
          </h2>

          <label className="mt-4 block text-sm font-medium">
            Rejection reason
          </label>

          <textarea
            required
            maxLength={1000}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            className="mt-2 w-full rounded border p-3"
            rows={4}
            placeholder="Explain why the payment could not be verified."
          />

          <div className="mt-3 flex gap-3">
            <button
              type="button"
              disabled={Boolean(busyId) || !reason.trim()}
              onClick={() => void rejectPayment()}
              className="rounded bg-red-700 px-4 py-2 text-white disabled:opacity-50"
            >
              Confirm rejection
            </button>

            <button
              type="button"
              disabled={Boolean(busyId)}
              onClick={() => {
                setSelectedPayment(null);
                setReason("");
              }}
              className="rounded border px-4 py-2"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}