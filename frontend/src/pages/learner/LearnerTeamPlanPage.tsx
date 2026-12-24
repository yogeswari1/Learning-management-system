import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { authenticatedFetch } from "@/lib/api";

const BASE = "/api/v1/organizations";

type Subscription = {
  id: string;
  seat_count: number;
  billing_interval: string;
  agreed_amount: string | null;
  currency: string;
  status: string;
  started_at: string | null;
  current_period_end: string | null;
};

type Organization = {
  id: string;
  name: string;
  work_email: string;
  status: string;
  member_count: number;
  team_subscription: Subscription | null;
};

type PaymentSettings = {
  upi_id: string;
  account_holder_name: string;
  bank_name: string;
  account_number: string;
  ifsc_code: string;
  branch_name: string;
  instructions: string;
};

type Payment = {
  id: string;
  amount: string;
  currency: string;
  payment_method: string;
  utr_number: string;
  status: string;
  rejection_reason: string;
  created_at: string;
};

const statusLabels: Record<string, string> = {
  pending_pricing: "Waiting for HRX pricing",
  pending_payment: "Payment required",
  pending_approval: "Waiting for payment approval",
  active: "Active",
  expired: "Expired",
  cancelled: "Cancelled",
  approved: "Approved",
  rejected: "Rejected",
};

function formatAmount(amount: string, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
  }).format(Number(amount));
}

function formatDate(value: string | null) {
  if (!value) return "Not available";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getStatusClass(status: string) {
  if (status === "active" || status === "approved") {
    return "bg-green-100 text-green-700";
  }

  if (status === "rejected" || status === "expired") {
    return "bg-red-100 text-red-700";
  }

  return "bg-amber-100 text-amber-700";
}

async function readResponse<T>(response: Response): Promise<T> {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const messages = data && typeof data === "object"
      ? Object.values(data).flat().join(" ")
      : "";

    throw new Error(messages || "Something went wrong.");
  }

  return data as T;
}

function extractList<T>(data: T[] | { results: T[] }): T[] {
  return Array.isArray(data) ? data : data.results;
}

export function LearnerTeamPlanPage() {
  const [organization, setOrganization] =
    useState<Organization | null>(null);

  const [settings, setSettings] =
    useState<PaymentSettings | null>(null);

  const [payments, setPayments] = useState<Payment[]>([]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [paymentMethod, setPaymentMethod] = useState("upi");
  const [utr, setUtr] = useState("");
  const [proof, setProof] = useState<File | null>(null);

  const loadData = useCallback(async () => {
    setError("");

    try {
      const [orgResponse, paymentResponse] = await Promise.all([
        authenticatedFetch(`${BASE}/my-organization/`),
        authenticatedFetch(`${BASE}/my-team-payments/`),
      ]);

      if (orgResponse.status === 404) {
        setOrganization(null);
      } else {
        setOrganization(
          await readResponse<Organization>(orgResponse)
        );
      }

      const paymentData = await readResponse<
        Payment[] | { results: Payment[] }
      >(paymentResponse);

      setPayments(extractList(paymentData));

      const settingsResponse = await authenticatedFetch(
        `${BASE}/team-payment-instructions/`
      );

      if (settingsResponse.ok) {
        setSettings(
          await readResponse<PaymentSettings>(settingsResponse)
        );
      } else {
        setSettings(null);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load Team Plan."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const subscription = organization?.team_subscription;

  async function handlePayment(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();
    const form = event.currentTarget;

    if (!subscription || !proof) return;

    if (proof.size > 5 * 1024 * 1024) {
      setError("Payment proof must not exceed 5 MB.");
      return;
    }

    const formData = new FormData();

    formData.append("payment_method", paymentMethod);
    formData.append("utr_number", utr.trim());
    formData.append("proof_image", proof);

    setSubmitting(true);
    setError("");
    setSuccess("");

    try {
      const response = await authenticatedFetch(
        `${BASE}/team-subscriptions/${subscription.id}/submit-payment/`,
        {
          method: "POST",
          body: formData,
        }
      );

      await readResponse(response);

      setUtr("");
      setProof(null);
      form.reset();

      setSuccess(
        "Payment proof submitted successfully. HRX will verify your payment."
      );

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Payment submission failed."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl p-8">
        Loading your Team Plan...
      </div>
    );
  }

  if (!organization) {
    return (
      <div className="mx-auto max-w-5xl p-8">
        <h1 className="text-2xl font-bold">My Team Plan</h1>

        {error ? (
          <p className="mt-4 text-red-600">{error}</p>
        ) : (
          <>
            <p className="mt-4">
              You have not registered an organization yet.
            </p>

            <Link
              to="/team/register"
              className="mt-4 inline-block rounded bg-purple-700 px-4 py-2 text-white"
            >
              Register your team
            </Link>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <div>
        <h1 className="text-3xl font-bold">My Team Plan</h1>
        <p className="mt-1 text-gray-500">
          Manage your organization's subscription and payments.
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

      <section className="rounded-xl border p-6">
        <h2 className="text-xl font-semibold">
          {organization.name}
        </h2>

        <p className="mt-1 text-gray-500">
          {organization.work_email}
        </p>

        {subscription ? (
          <>
            <div className="mt-4">
              <span
                className={`rounded-full px-3 py-1 text-sm ${getStatusClass(
                  subscription.status
                )}`}
              >
                {statusLabels[subscription.status] ??
                  subscription.status}
              </span>
            </div>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <p className="text-sm text-gray-500">Total seats</p>
                <p className="font-semibold">
                  {subscription.seat_count}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-500">Billing</p>
                <p className="font-semibold capitalize">
                  {subscription.billing_interval}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-500">Team members</p>
                <p className="font-semibold">
                  {organization.member_count}
                </p>
              </div>

              <div>
                <p className="text-sm text-gray-500">
                  Agreed amount
                </p>
                <p className="font-semibold">
                  {subscription.agreed_amount
                    ? formatAmount(
                        subscription.agreed_amount,
                        subscription.currency
                      )
                    : "Waiting for HRX"}
                </p>
              </div>
            </div>
          </>
        ) : (
          <p className="mt-4">No Team Plan subscription found.</p>
        )}
      </section>

      {subscription?.status === "pending_pricing" && (
        <section className="rounded-xl border p-6">
          <h2 className="font-semibold">Pricing under review</h2>
          <p className="mt-2 text-gray-500">
            HRX is reviewing your Team Plan requirements. Your
            payment option will appear after the price is confirmed.
          </p>
        </section>
      )}

      {subscription?.status === "pending_payment" && (
        <>
          <section className="rounded-xl border p-6">
            <h2 className="text-xl font-semibold">
              Manual payment details
            </h2>

            {!settings ? (
              <p className="mt-3 text-red-600">
                Payment instructions are currently unavailable.
                Please contact HRX before making payment.
              </p>
            ) : (
              <div className="mt-4 space-y-2">
                {settings.upi_id && (
                  <p>UPI ID: {settings.upi_id}</p>
                )}

                {settings.account_holder_name && (
                  <p>
                    Account holder: {settings.account_holder_name}
                  </p>
                )}

                {settings.bank_name && (
                  <p>Bank: {settings.bank_name}</p>
                )}

                {settings.account_number && (
                  <p>Account number: {settings.account_number}</p>
                )}

                {settings.ifsc_code && (
                  <p>IFSC: {settings.ifsc_code}</p>
                )}

                {settings.branch_name && (
                  <p>Branch: {settings.branch_name}</p>
                )}

                {settings.instructions && (
                  <p className="whitespace-pre-line">
                    {settings.instructions}
                  </p>
                )}
              </div>
            )}
          </section>

          <section className="rounded-xl border p-6">
            <h2 className="text-xl font-semibold">
              Submit payment proof
            </h2>

            <p className="mt-2 font-semibold">
              Amount:{" "}
              {subscription.agreed_amount
                ? formatAmount(
                    subscription.agreed_amount,
                    subscription.currency
                  )
                : "Not confirmed"}
            </p>

            <form
              onSubmit={handlePayment}
              className="mt-4 space-y-4"
            >
              <div>
                <label className="block text-sm font-medium">
                  Payment method
                </label>

                <select
                  value={paymentMethod}
                  onChange={(event) =>
                    setPaymentMethod(event.target.value)
                  }
                  className="mt-1 w-full rounded border p-2"
                >
                  <option value="upi">UPI</option>
                  <option value="bank_transfer">
                    Bank transfer
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium">
                  UTR / Transaction reference
                </label>

                <input
                  required
                  maxLength={100}
                  value={utr}
                  onChange={(event) =>
                    setUtr(event.target.value)
                  }
                  className="mt-1 w-full rounded border p-2"
                  placeholder="Enter transaction reference"
                />
              </div>

              <div>
                <label className="block text-sm font-medium">
                  Payment screenshot or receipt
                </label>

                <input
                  required
                  type="file"
                  accept=".jpg,.jpeg,.png,.webp,.pdf"
                  onChange={(event) =>
                    setProof(event.target.files?.[0] ?? null)
                  }
                  className="mt-1 w-full rounded border p-2"
                />

                <p className="mt-1 text-sm text-gray-500">
                  Maximum file size: 5 MB.
                </p>
              </div>

              <button
                type="submit"
                disabled={
                  submitting ||
                  !settings ||
                  !subscription.agreed_amount
                }
                className="rounded bg-purple-700 px-5 py-2 text-white disabled:opacity-50"
              >
                {submitting ? "Submitting..." : "Submit payment"}
              </button>
            </form>
          </section>
        </>
      )}

      {subscription?.status === "pending_approval" && (
        <section className="rounded-xl border p-6">
          <h2 className="font-semibold">
            Payment submitted
          </h2>

          <p className="mt-2 text-gray-500">
            Your payment proof is waiting for HRX verification.
            Your Team Plan will activate after approval.
          </p>
        </section>
      )}

      {subscription?.status === "active" && (
        <section className="rounded-xl border p-6">
          <h2 className="text-xl font-semibold">
            Subscription period
          </h2>

          <p className="mt-3">
            Started: {formatDate(subscription.started_at)}
          </p>

          <p>
            Valid until:{" "}
            {formatDate(subscription.current_period_end)}
          </p>
        </section>
      )}

      <section className="rounded-xl border p-6">
        <h2 className="text-xl font-semibold">
          Payment history
        </h2>

        {payments.length === 0 ? (
          <p className="mt-3 text-gray-500">
            No payments submitted yet.
          </p>
        ) : (
          <div className="mt-4 space-y-3">
            {payments.map((payment) => (
              <div
                key={payment.id}
                className="rounded border p-4"
              >
                <div className="flex flex-wrap justify-between gap-2">
                  <strong>
                    {formatAmount(
                      payment.amount,
                      payment.currency
                    )}
                  </strong>

                  <span
                    className={`rounded-full px-3 py-1 text-sm ${getStatusClass(
                      payment.status
                    )}`}
                  >
                    {statusLabels[payment.status] ??
                      payment.status}
                  </span>
                </div>

                <p className="mt-2 text-sm">
                  Reference: {payment.utr_number}
                </p>

                <p className="text-sm text-gray-500">
                  Submitted: {formatDate(payment.created_at)}
                </p>

                {payment.rejection_reason && (
                  <p className="mt-2 text-sm text-red-600">
                    Rejection reason: {payment.rejection_reason}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
