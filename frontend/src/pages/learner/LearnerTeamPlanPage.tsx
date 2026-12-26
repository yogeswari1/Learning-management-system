import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CalendarDays,
  CheckCircle2,
  Clock3,
  CreditCard,
  FileText,
  IndianRupee,
  Mail,
  ShieldCheck,
  UploadCloud,
  Users,
  Wallet,
} from "lucide-react";

import { authenticatedFetch } from "@/lib/api";
import { requestTeamRenewal } from "@/lib/team-plan-api";

const BASE = "/api/v1/organizations";

type Subscription = {
  id: string;
  seat_count: number;
  billing_interval: string;
  agreed_amount: string | null;
  currency: string;
  status: string;
  is_renewal?: boolean;
  started_at: string | null;
  current_period_end: string | null;
};

type Organization = {
  id: string;
  name: string;
  work_email: string;
  status: string;
  my_role?: "owner" | "admin" | "member" | null;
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
  pending_pricing: "Pricing under review",
  pending_payment: "Payment required",
  pending_approval: "Payment under review",
  active: "Active",
  expired: "Expired",
  cancelled: "Cancelled",
  approved: "Approved",
  rejected: "Rejected",
  pending: "Pending",
};

function formatAmount(amount: string, currency = "INR") {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(amount));
}

function formatDate(value: string | null) {
  if (!value) return "Not available";

  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function statusStyle(status: string) {
  if (status === "active" || status === "approved") {
    return "border-emerald-200 bg-emerald-50 text-emerald-700";
  }

  if (
    status === "rejected" ||
    status === "expired" ||
    status === "cancelled"
  ) {
    return "border-red-200 bg-red-50 text-red-700";
  }

  return "border-amber-200 bg-amber-50 text-amber-700";
}

function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusStyle(
        status
      )}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {statusLabels[status] ?? status}
    </span>
  );
}

function StatCard({
  icon: Icon,
  label,
  value,
  description,
}: {
  icon: typeof Users;
  label: string;
  value: string | number;
  description: string;
}) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between">
        <p className="text-sm font-medium text-slate-500">
          {label}
        </p>

        <div className="rounded-xl bg-violet-50 p-2.5 text-violet-700">
          <Icon className="h-5 w-5" />
        </div>
      </div>

      <p className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
        {value}
      </p>

      <p className="mt-1 text-xs text-slate-500">
        {description}
      </p>
    </div>
  );
}

function SectionCard({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-slate-900">
        {title}
      </h2>

      {description && (
        <p className="mt-1 text-sm text-slate-500">
          {description}
        </p>
      )}

      <div className="mt-5">{children}</div>
    </section>
  );
}

function Notice({
  type,
  message,
}: {
  type: "error" | "success";
  message: string;
}) {
  const isError = type === "error";

  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
        isError
          ? "border-red-200 bg-red-50 text-red-700"
          : "border-emerald-200 bg-emerald-50 text-emerald-700"
      }`}
    >
      {isError ? (
        <AlertCircle className="h-5 w-5 shrink-0" />
      ) : (
        <CheckCircle2 className="h-5 w-5 shrink-0" />
      )}

      <span>{message}</span>
    </div>
  );
}

async function readResponse<T>(
  response: Response
): Promise<T> {
  const data = await response.json().catch(() => null);

  if (!response.ok) {
    const messages =
      data && typeof data === "object"
        ? Object.values(data).flat().join(" ")
        : "";

    throw new Error(messages || "Something went wrong.");
  }

  return data as T;
}

function extractList<T>(
  data: T[] | { results: T[] }
): T[] {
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
  const [renewing, setRenewing] = useState(false);
  const [renewalSubscription, setRenewalSubscription] = useState<Subscription | null>(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [paymentMethod, setPaymentMethod] =
    useState("upi");

  const [utr, setUtr] = useState("");
  const [proof, setProof] = useState<File | null>(null);

  const loadData = useCallback(async () => {
    setError("");

    try {
      const [orgResponse, paymentResponse] =
        await Promise.all([
          authenticatedFetch(
            `${BASE}/my-organization/`
          ),
          authenticatedFetch(
            `${BASE}/my-team-payments/`
          ),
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

      const settingsResponse =
        await authenticatedFetch(
          `${BASE}/team-payment-instructions/`
        );

      if (settingsResponse.ok) {
        setSettings(
          await readResponse<PaymentSettings>(
            settingsResponse
          )
        );
      } else {
        setSettings(null);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load Team Plan."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // A newly requested renewal is the payment target even while the old plan remains active.
  const subscription = renewalSubscription ?? organization?.team_subscription;
  const canRequestRenewal =
    organization?.my_role === "owner" &&
    (subscription?.status === "active" || subscription?.status === "expired");

  const totalSeats = subscription?.seat_count ?? 0;
  const occupiedSeats = organization?.member_count ?? 0;

  const availableSeats = Math.max(
    totalSeats - occupiedSeats,
    0
  );

  const utilization =
    totalSeats > 0
      ? Math.min(
          (occupiedSeats / totalSeats) * 100,
          100
        )
      : 0;

  const steps = [
    { key: "pending_pricing", label: "Pricing" },
    { key: "pending_payment", label: "Payment" },
    { key: "pending_approval", label: "Verification" },
    { key: "active", label: "Activation" },
  ];

  const currentStep = subscription
    ? steps.findIndex(
        (step) => step.key === subscription.status
      )
    : -1;

  async function handleRenewal() {
    if (!canRequestRenewal || renewing) return;

    setRenewing(true);
    setError("");
    setSuccess("");

    try {
      // Empty payload reuses the existing agreed seats and billing cycle.
      const result = await requestTeamRenewal();
      setRenewalSubscription(result.subscription);
      setSuccess(result.detail);
      await loadData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to request renewal.");
    } finally {
      setRenewing(false);
    }
  }

  async function handlePayment(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    const form = event.currentTarget;

    if (!subscription || !proof) return;

    if (proof.size > 5 * 1024 * 1024) {
      setError(
        "Payment proof must not exceed 5 MB."
      );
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

      if (renewalSubscription?.id === subscription.id) {
        setRenewalSubscription((current) =>
          current ? { ...current, status: "pending_approval" } : current
        );
      }

      setUtr("");
      setProof(null);
      form.reset();

      setSuccess(
        "Payment proof submitted successfully. HRX will verify your payment."
      );

      await loadData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Payment submission failed."
      );
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 p-6">
        <div className="h-40 animate-pulse rounded-3xl bg-slate-200" />

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[1, 2, 3, 4].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse rounded-2xl bg-slate-200"
            />
          ))}
        </div>

        <div className="h-72 animate-pulse rounded-2xl bg-slate-200" />
      </div>
    );
  }

  if (!organization) {
    return (
      <div className="mx-auto max-w-5xl p-6">
        <SectionCard title="My Team Plan">
          {error ? (
            <Notice type="error" message={error} />
          ) : (
            <div className="py-10 text-center">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                <Building2 className="h-8 w-8" />
              </div>

              <h2 className="mt-5 text-xl font-bold text-slate-900">
                Create your organization's Team Plan
              </h2>

              <p className="mt-2 text-sm text-slate-500">
                Register your organization to manage team
                learning and subscription payments.
              </p>

              <Link
                to="/team/register"
                className="mt-6 inline-flex items-center gap-2 rounded-xl bg-violet-700 px-5 py-3 font-semibold text-white hover:bg-violet-800"
              >
                Register your team
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </SectionCard>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 p-4 md:p-8">
      {/* Organization header */}

      <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#32105f] via-[#58209b] to-[#7c3aed] p-6 text-white shadow-lg md:p-8">
        <div className="relative z-10 flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div className="flex items-center gap-4">
            <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-white/15">
              <Building2 className="h-7 w-7" />
            </div>

            <div>
              <p className="text-sm text-violet-200">
                My Team Plan
              </p>

              <h1 className="mt-1 text-2xl font-bold md:text-3xl">
                {organization.name}
              </h1>

              <p className="mt-2 flex items-center gap-2 text-sm text-violet-100">
                <Mail className="h-4 w-4" />
                {organization.work_email}
              </p>
            </div>
          </div>

          <div className="flex flex-col gap-2 md:items-end">
            {subscription && (
              <StatusBadge
                status={subscription.status}
              />
            )}

            <p className="text-xs text-violet-200">
              Organization: {organization.status}
            </p>
          </div>
        </div>
      </section>

      {error && (
        <Notice type="error" message={error} />
      )}

      {success && (
        <Notice type="success" message={success} />
      )}

      {subscription && (
        <>
          {/* Subscription summary */}

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              icon={Users}
              label="Total seats"
              value={totalSeats}
              description="Purchased team capacity"
            />

            <StatCard
              icon={Users}
              label="Occupied seats"
              value={occupiedSeats}
              description={`${availableSeats} seats available`}
            />

            <StatCard
              icon={CalendarDays}
              label="Billing cycle"
              value={
                subscription.billing_interval
                  .charAt(0)
                  .toUpperCase() +
                subscription.billing_interval.slice(1)
              }
              description="Subscription frequency"
            />

            <StatCard
              icon={IndianRupee}
              label="Agreed amount"
              value={
                subscription.agreed_amount
                  ? formatAmount(
                      subscription.agreed_amount,
                      subscription.currency
                    )
                  : "Pending"
              }
              description="Confirmed subscription price"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {/* Seat utilization */}

            <SectionCard
              title="Seat utilization"
              description="Track your organization's learning capacity."
            >
              <div className="flex items-end justify-between">
                <div>
                  <p className="text-3xl font-bold text-slate-900">
                    {occupiedSeats}

                    <span className="text-lg text-slate-400">
                      {" "}/ {totalSeats}
                    </span>
                  </p>

                  <p className="mt-1 text-sm text-slate-500">
                    Seats occupied
                  </p>
                </div>

                <span className="rounded-lg bg-violet-50 px-3 py-1 text-sm font-semibold text-violet-700">
                  {Math.round(utilization)}%
                </span>
              </div>

              <div className="mt-5 h-3 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-violet-600 transition-all"
                  style={{ width: `${utilization}%` }}
                />
              </div>

              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-slate-500">
                  Available seats
                </span>

                <span className="font-semibold text-slate-900">
                  {availableSeats}
                </span>
              </div>

              {subscription.status === "active" && (
                <Link
                  to="/learn/team-members"
                  className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl border border-violet-200 bg-violet-50 px-4 py-3 text-sm font-semibold text-violet-700 transition hover:bg-violet-100"
                >
                  <Users className="h-4 w-4" />
                  Manage Team Members
                  <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </SectionCard>

            {/* Subscription journey */}

            <SectionCard
              title="Subscription journey"
              description="Follow your Team Plan activation."
            >
              <div className="space-y-4">
                {steps.map((step, index) => {
                  const completed =
                    currentStep >= 0 &&
                    index < currentStep;

                  const current =
                    index === currentStep;

                  return (
                    <div
                      key={step.key}
                      className="flex items-center gap-3"
                    >
                      <div
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                          completed
                            ? "bg-emerald-100 text-emerald-700"
                            : current
                              ? "bg-violet-600 text-white"
                              : "bg-slate-100 text-slate-400"
                        }`}
                      >
                        {completed ? (
                          <CheckCircle2 className="h-5 w-5" />
                        ) : (
                          <span className="text-sm font-semibold">
                            {index + 1}
                          </span>
                        )}
                      </div>

                      <div>
                        <p className="text-sm font-semibold text-slate-800">
                          {step.label}
                        </p>

                        <p className="text-xs text-slate-500">
                          {completed
                            ? "Completed"
                            : current
                              ? "Current stage"
                              : "Upcoming"}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </SectionCard>

            {/* Subscription validity */}

            <SectionCard
              title="Plan validity"
              description="Your subscription period."
            >
              <div className="flex items-center gap-3 rounded-xl bg-violet-50 p-4">
                <CalendarDays className="h-8 w-8 text-violet-700" />

                <div>
                  <p className="text-xs text-slate-500">
                    Valid until
                  </p>

                  <p className="font-bold text-slate-900">
                    {formatDate(
                      subscription.current_period_end
                    )}
                  </p>
                </div>
              </div>

              <div className="mt-5 space-y-4 text-sm">
                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">
                    Started on
                  </span>

                  <span className="font-medium text-slate-900">
                    {formatDate(subscription.started_at)}
                  </span>
                </div>

                <div className="flex justify-between gap-3">
                  <span className="text-slate-500">
                    Plan status
                  </span>

                  <StatusBadge
                    status={subscription.status}
                  />
                </div>
              </div>
            </SectionCard>
          </div>

          {/* Status messages */}

          {subscription.status === "pending_pricing" && (
            <section className="flex gap-4 rounded-2xl border border-violet-200 bg-violet-50 p-6">
              <Clock3 className="h-6 w-6 shrink-0 text-violet-700" />

              <div>
                <h2 className="font-bold text-violet-900">
                  Your pricing is under review
                </h2>

                <p className="mt-1 text-sm leading-6 text-violet-700">
                  HRX is reviewing your Team Plan requirements.
                  Your confirmed quotation and payment options
                  will appear here after pricing is finalized.
                </p>
              </div>
            </section>
          )}

          {subscription.status === "pending_approval" && (
            <section className="flex gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-6">
              <Clock3 className="h-6 w-6 shrink-0 text-amber-700" />

              <div>
                <h2 className="font-bold text-amber-900">
                  Payment verification in progress
                </h2>

                <p className="mt-1 text-sm leading-6 text-amber-700">
                  Your payment proof has been submitted.
                  HRX will verify the transaction and activate
                  your Team Plan after approval.
                </p>
              </div>
            </section>
          )}

          {/* Active plan and team management */}

          {subscription.status === "active" && (
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6">
              <div className="flex items-start gap-4">
                <ShieldCheck className="h-7 w-7 shrink-0 text-emerald-700" />

                <div>
                  <h2 className="text-lg font-bold text-emerald-900">
                    Your Team Plan is active
                  </h2>

                  <p className="mt-1 text-sm leading-6 text-emerald-700">
                    Your subscription is active until{" "}
                    <strong>
                      {formatDate(
                        subscription.current_period_end
                      )}
                    </strong>
                    . Manage your team members, assign courses,
                    and track your organization's learning.
                  </p>

                  <div className="mt-5 flex flex-wrap gap-3">
                    <Link
                      to="/learn/team-members"
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-3 text-sm font-semibold text-white transition hover:bg-violet-800"
                    >
                      <Users className="h-5 w-5" />
                      Manage Team Members
                      <ArrowRight className="h-4 w-4" />
                    </Link>

                    <Link
                      to="/learn/team-courses"
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-700 bg-white px-5 py-3 text-sm font-semibold text-violet-700 transition hover:bg-violet-50"
                    >
                      <FileText className="h-5 w-5" />
                      Manage Team Courses
                      <ArrowRight className="h-4 w-4" />
                    </Link>

                    <Link
                      to="/learn/team-analytics"
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-violet-700 bg-white px-5 py-3 text-sm font-semibold text-violet-700 transition hover:bg-violet-50"
                    >
                      <FileText className="h-5 w-5" />
                      Learning Analytics
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  {canRequestRenewal && (
                    <button
                      type="button"
                      onClick={() => void handleRenewal()}
                      disabled={renewing}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-emerald-700 bg-white px-5 py-3 text-sm font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                    >
                      <CalendarDays className="h-5 w-5" />
                      {renewing ? "Requesting renewal..." : "Renew Team Plan"}
                    </button>
                  )}
                  </div>
                </div>
              </div>
            </section>
          )}

          {subscription.status === "expired" && canRequestRenewal && (
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6">
              <h2 className="font-bold text-amber-900">Your Team Plan has expired</h2>
              <p className="mt-2 text-sm text-amber-800">
                Request renewal using your existing plan terms. Submit manual payment proof after pricing is confirmed.
              </p>
              <button
                type="button"
                onClick={() => void handleRenewal()}
                disabled={renewing}
                className="mt-4 rounded-xl bg-violet-700 px-5 py-3 font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
              >
                {renewing ? "Requesting renewal..." : "Renew Team Plan"}
              </button>
            </section>
          )}

          {/* Payment section */}

          {subscription.status === "pending_payment" && (
            <div className="grid gap-6 lg:grid-cols-2">
              <SectionCard
                title="Manual payment details"
                description="Use the HRX-provided payment information."
              >
                {!settings ? (
                  <Notice
                    type="error"
                    message="Payment instructions are currently unavailable. Please contact HRX before making payment."
                  />
                ) : (
                  <div className="space-y-4">
                    {settings.upi_id && (
                      <div className="rounded-xl border border-violet-200 bg-violet-50 p-4">
                        <p className="text-xs font-medium text-violet-700">
                          UPI ID
                        </p>

                        <p className="mt-1 break-all text-lg font-bold text-violet-900">
                          {settings.upi_id}
                        </p>
                      </div>
                    )}

                    <div className="divide-y divide-slate-100">
                      {[
                        [
                          "Account holder",
                          settings.account_holder_name,
                        ],
                        [
                          "Bank name",
                          settings.bank_name,
                        ],
                        [
                          "Account number",
                          settings.account_number,
                        ],
                        [
                          "IFSC code",
                          settings.ifsc_code,
                        ],
                        [
                          "Branch",
                          settings.branch_name,
                        ],
                      ]
                        .filter(([, value]) => value)
                        .map(([label, value]) => (
                          <div
                            key={label}
                            className="flex flex-wrap justify-between gap-2 py-3 text-sm"
                          >
                            <span className="text-slate-500">
                              {label}
                            </span>

                            <span className="break-all font-semibold text-slate-900">
                              {value}
                            </span>
                          </div>
                        ))}
                    </div>

                    {settings.instructions && (
                      <div className="rounded-xl bg-slate-50 p-4">
                        <p className="mb-2 text-sm font-semibold text-slate-800">
                          Important instructions
                        </p>

                        <p className="whitespace-pre-line text-sm leading-6 text-slate-600">
                          {settings.instructions}
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </SectionCard>

              <SectionCard
                title="Submit payment proof"
                description="Upload your transaction receipt for verification."
              >
                <div className="rounded-xl bg-violet-50 p-4">
                  <p className="text-sm text-violet-700">
                    Total amount payable
                  </p>

                  <p className="mt-1 text-3xl font-bold text-violet-900">
                    {subscription.agreed_amount
                      ? formatAmount(
                          subscription.agreed_amount,
                          subscription.currency
                        )
                      : "Not confirmed"}
                  </p>
                </div>

                <form
                  onSubmit={handlePayment}
                  className="mt-5 space-y-4"
                >
                  <div>
                    <label className="text-sm font-semibold text-slate-700">
                      Payment method
                    </label>

                    <select
                      value={paymentMethod}
                      onChange={(event) =>
                        setPaymentMethod(
                          event.target.value
                        )
                      }
                      className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3 py-3 text-sm outline-none focus:border-violet-600"
                    >
                      <option value="upi">UPI</option>

                      <option value="bank_transfer">
                        Bank transfer
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-slate-700">
                      UTR / Transaction reference
                    </label>

                    <input
                      required
                      maxLength={100}
                      value={utr}
                      onChange={(event) =>
                        setUtr(event.target.value)
                      }
                      placeholder="Enter transaction reference"
                      className="mt-2 w-full rounded-xl border border-slate-300 px-3 py-3 text-sm outline-none focus:border-violet-600"
                    />
                  </div>

                  <div>
                    <label className="text-sm font-semibold text-slate-700">
                      Payment screenshot or receipt
                    </label>

                    <label className="mt-2 flex cursor-pointer flex-col items-center rounded-xl border-2 border-dashed border-slate-300 p-6 text-center hover:border-violet-500 hover:bg-violet-50">
                      <UploadCloud className="h-8 w-8 text-violet-700" />

                      <span className="mt-2 text-sm font-semibold text-slate-700">
                        {proof
                          ? proof.name
                          : "Choose a file"}
                      </span>

                      <span className="mt-1 text-xs text-slate-500">
                        JPG, PNG, WEBP or PDF — maximum 5 MB
                      </span>

                      <input
                        required
                        type="file"
                        accept=".jpg,.jpeg,.png,.webp,.pdf"
                        onChange={(event) =>
                          setProof(
                            event.target.files?.[0] ?? null
                          )
                        }
                        className="sr-only"
                      />
                    </label>
                  </div>

                  <button
                    type="submit"
                    disabled={
                      submitting ||
                      !settings ||
                      !subscription.agreed_amount
                    }
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-3 font-semibold text-white hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <CreditCard className="h-5 w-5" />

                    {submitting
                      ? "Submitting payment..."
                      : "Submit payment proof"}
                  </button>
                </form>
              </SectionCard>
            </div>
          )}
        </>
      )}

      {!subscription && (
        <SectionCard title="Subscription">
          <p className="text-sm text-slate-500">
            No Team Plan subscription was found for this
            organization.
          </p>
        </SectionCard>
      )}

      {/* Payment history */}

      <SectionCard
        title="Payment history"
        description="Review your organization's submitted transactions."
      >
        {payments.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-300 px-4 py-10 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
              <Wallet className="h-7 w-7" />
            </div>

            <p className="mt-4 font-semibold text-slate-800">
              No transactions yet
            </p>

            <p className="mt-1 text-sm text-slate-500">
              Your submitted payments will appear here.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {payments.map((payment) => (
              <div
                key={payment.id}
                className="rounded-xl border border-slate-200 p-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="rounded-xl bg-violet-50 p-3 text-violet-700">
                      <FileText className="h-5 w-5" />
                    </div>

                    <div>
                      <p className="text-lg font-bold text-slate-900">
                        {formatAmount(
                          payment.amount,
                          payment.currency
                        )}
                      </p>

                      <p className="text-xs text-slate-500">
                        {payment.payment_method === "upi"
                          ? "UPI payment"
                          : "Bank transfer"}
                      </p>
                    </div>
                  </div>

                  <StatusBadge
                    status={payment.status}
                  />
                </div>

                <div className="mt-4 grid gap-3 rounded-lg bg-slate-50 p-3 text-sm sm:grid-cols-2">
                  <div>
                    <p className="text-xs text-slate-500">
                      Transaction reference
                    </p>

                    <p className="mt-1 break-all font-medium text-slate-800">
                      {payment.utr_number}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-500">
                      Submitted on
                    </p>

                    <p className="mt-1 font-medium text-slate-800">
                      {formatDate(payment.created_at)}
                    </p>
                  </div>
                </div>

                {payment.rejection_reason && (
                  <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">
                    Rejection reason:{" "}
                    {payment.rejection_reason}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
