
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  BadgeCheck,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  CircleHelp,
  Clock3,
  CreditCard,
  FileText,
  GraduationCap,
  LoaderCircle,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Upload,
  XCircle,
} from "lucide-react";

import {
  cancelSubscription,
  fetchCurrentSubscription,
  fetchMySubscriptionPayments,
  fetchSubscriptionHistory,
  fetchSubscriptionPaymentInstructions,
  fetchSubscriptionPlans,
  submitSubscriptionPayment,
  type BillingInterval,
  type SubscriptionPaymentInstructions,
  type SubscriptionPaymentMethod,
  type SubscriptionPaymentRecord,
  type SubscriptionPlan,
  type SubscriptionRecord,
} from "@/lib/subscriptions-api";

type BillingCycle = BillingInterval;

function formatPrice(price: string | number, currency: string) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency,
    maximumFractionDigits: 2,
  }).format(Number(price));
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

function getErrorMessage(error: unknown) {
  return error instanceof Error
    ? error.message
    : "Something went wrong. Please try again.";
}

function StatusBadge({
  status,
}: {
  status: SubscriptionRecord["status"];
}) {
  const styles = {
    active: "bg-emerald-50 text-emerald-700",
    cancelled: "bg-amber-50 text-amber-700",
    expired: "bg-slate-100 text-slate-600",
  };

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${styles[status]}`}>
      {status}
    </span>
  );
}

function PaymentStatusBadge({
  status,
}: {
  status: SubscriptionPaymentRecord["status"];
}) {
  const styles = {
    pending: "bg-amber-50 text-amber-700",
    approved: "bg-emerald-50 text-emerald-700",
    rejected: "bg-red-50 text-red-700",
  };

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-bold capitalize ${styles[status]}`}>
      {status}
    </span>
  );
}

const FAQS = [
  {
    question: "What is a learning subscription?",
    answer:
      "A subscription gives you access to courses marked as subscription-eligible while your subscription is active. It is separate from buying an individual course.",
  },
  {
    question: "Will every course be included?",
    answer:
      "No. Only published courses specifically marked as subscription-eligible are included. Other courses can still be purchased individually.",
  },
  {
    question: "How do I pay for a subscription?",
    answer:
      "Choose a plan, transfer the amount using the displayed UPI or bank details, and submit your UTR/reference number with payment proof. An administrator will review your submission.",
  },
  {
    question: "When will my subscription become active?",
    answer:
      "Your subscription becomes active only after an administrator approves your submitted payment.",
  },
  {
    question: "Can I cancel my subscription?",
    answer:
      "Yes. Cancellation is scheduled for the end of your current subscription period. Your access continues until that date.",
  },
  {
    question: "Will the subscription renew automatically?",
    answer:
      "No. There is no automatic recurring billing. You must submit a new manual payment when you want to renew.",
  },
  {
    question: "What happens when my subscription expires?",
    answer:
      "Access to subscription-only courses ends when the subscription period expires. Courses purchased individually remain separate and are not affected.",
  },
];

export function LearnerSubscriptionsPage() {
  const [billingCycle, setBillingCycle] =
    useState<BillingCycle>("monthly");

  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [current, setCurrent] =
    useState<SubscriptionRecord | null>(null);
  const [history, setHistory] = useState<SubscriptionRecord[]>([]);
  const [payments, setPayments] =
    useState<SubscriptionPaymentRecord[]>([]);

  const [selectedPlan, setSelectedPlan] =
    useState<SubscriptionPlan | null>(null);
  const [instructions, setInstructions] =
    useState<SubscriptionPaymentInstructions | null>(null);

  const [paymentMethod, setPaymentMethod] =
    useState<SubscriptionPaymentMethod>("upi");
  const [utrNumber, setUtrNumber] = useState("");
  const [proofImage, setProofImage] = useState<File | null>(null);

  const [loading, setLoading] = useState(true);
  const [instructionsLoading, setInstructionsLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const loadData = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [
        plansData,
        currentData,
        historyData,
        paymentsData,
      ] = await Promise.all([
        fetchSubscriptionPlans(),
        fetchCurrentSubscription(),
        fetchSubscriptionHistory(),
        fetchMySubscriptionPayments(),
      ]);

      setPlans(plansData);
      setCurrent(currentData.subscription);
      setHistory(historyData);
      setPayments(paymentsData);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const visiblePlans = useMemo(
    () =>
      plans.filter(
        (plan) => plan.billing_interval === billingCycle
      ),
    [plans, billingCycle]
  );

  const pendingPayment = payments.find(
    (payment) => payment.status === "pending"
  );

  const openPaymentForm = async (plan: SubscriptionPlan) => {
    if (current) {
      setError(
        "You already have an active subscription. You cannot submit another subscription payment right now."
      );
      return;
    }

    if (pendingPayment) {
      setError(
        "You already have a subscription payment awaiting administrator review. Please wait for the review before submitting another payment."
      );
      return;
    }

    setError("");
    setSuccess("");
    setSelectedPlan(plan);
    setInstructions(null);
    setInstructionsLoading(true);

    try {
      const data = await fetchSubscriptionPaymentInstructions();
      setInstructions(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setInstructionsLoading(false);
    }
  };

  const closePaymentForm = () => {
    if (actionLoading) return;

    setSelectedPlan(null);
    setInstructions(null);
    setUtrNumber("");
    setProofImage(null);
    setError("");
  };

  const handleSubmitPayment = async (
    event: React.FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (!selectedPlan) return;

    if (!utrNumber.trim()) {
      setError("Please enter your UTR/reference number.");
      return;
    }

    if (!proofImage) {
      setError("Please upload your payment proof.");
      return;
    }

    if (proofImage.size > 5 * 1024 * 1024) {
      setError("Payment proof must not exceed 5 MB.");
      return;
    }

    setActionLoading(true);
    setError("");
    setSuccess("");

    try {
      await submitSubscriptionPayment({
        planId: selectedPlan.id,
        paymentMethod,
        utrNumber: utrNumber.trim(),
        proofImage,
      });

      setSuccess(
        "Your payment proof has been submitted successfully. Your subscription will become active after administrator approval."
      );

      setSelectedPlan(null);
      setInstructions(null);
      setUtrNumber("");
      setProofImage(null);

      await loadData();
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  const handleCancel = async () => {
    if (!current || current.cancel_at_period_end) return;

    const confirmed = window.confirm(
      `Schedule cancellation for ${current.plan.name}?\n\nYour subscription access will continue until ${formatDate(
        current.current_period_end
      )}.`
    );

    if (!confirmed) return;

    setActionLoading(true);
    setError("");

    try {
      await cancelSubscription();
      await loadData();
      setSuccess(
        "Your subscription cancellation has been scheduled."
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <main className="space-y-10 pb-10">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-[#17112B] px-6 py-10 text-white sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -right-20 -top-24 size-72 rounded-full bg-[#7C3AED]/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 size-72 rounded-full bg-[#A855F7]/20 blur-3xl" />

        <div className="relative grid gap-8 lg:grid-cols-[1.4fr_0.6fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-2 rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-semibold text-purple-100">
              <Sparkles className="size-3.5" />
              HRX LEARN SUBSCRIPTIONS
            </span>

            <h1 className="mt-5 max-w-2xl text-3xl font-bold leading-tight sm:text-5xl">
              Learn more skills.
              <span className="block text-purple-300">
                Unlock more possibilities.
              </span>
            </h1>

            <p className="mt-4 max-w-xl text-sm leading-7 text-purple-100/80 sm:text-base">
              Choose a learning plan, complete your manual payment,
              and unlock eligible courses after payment approval.
            </p>

            <a
              href="#subscription-plans"
              className="mt-7 inline-flex h-11 items-center gap-2 rounded-lg bg-white px-5 text-sm font-semibold text-[#5B21B6] hover:bg-purple-50"
            >
              Explore plans
              <ArrowRight className="size-4" />
            </a>
          </div>

          <div className="hidden justify-center lg:flex">
            <div className="flex size-52 items-center justify-center rounded-full border border-white/15 bg-white/5">
              <GraduationCap className="size-20 text-purple-200" />
            </div>
          </div>
        </div>
      </section>

      {/* Payment information */}
      <section className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-blue-700" />
        <div>
          <h2 className="text-sm font-bold text-blue-900">
            Secure manual payment review
          </h2>
          <p className="mt-1 text-xs leading-6 text-blue-800">
            Transfer the subscription amount using the configured UPI
            or bank details. Submit your transaction reference and
            payment proof. Access is granted only after administrator
            approval.
          </p>
        </div>
      </section>

      {/* Error and success */}
      {error && (
        <div
          role="alert"
          className="flex items-start justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setError("")}
            className="shrink-0 font-bold"
          >
            Close
          </button>
        </div>
      )}

      {success && (
        <div
          role="status"
          className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-800"
        >
          {success}
        </div>
      )}

      {/* Current subscription */}
      <section className="rounded-2xl border border-[#E8E5EF] bg-white p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#7C3AED]">
              Subscription management
            </p>
            <h2 className="mt-2 text-xl font-bold text-[#171717]">
              Your current plan
            </h2>
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading || actionLoading}
            className="inline-flex items-center gap-2 rounded-lg border border-[#E5E1EC] px-3 py-2 text-xs font-semibold text-[#4C1D95] hover:bg-[#F8F5FF] disabled:opacity-50"
          >
            <RefreshCw className="size-3.5" />
            Refresh
          </button>
        </div>

        {loading ? (
          <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
            <LoaderCircle className="size-4 animate-spin" />
            Loading subscription details...
          </div>
        ) : current ? (
          <div className="mt-5 rounded-xl border border-[#E8E5EF] bg-[#FAF9FC] p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-[#171717]">
                  {current.plan.name}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {formatPrice(current.plan.price, current.plan.currency)}{" "}
                  / {current.plan.billing_interval}
                </p>
              </div>
              <StatusBadge status={current.status} />
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <div className="flex items-start gap-3">
                <CalendarDays className="size-5 text-[#7C3AED]" />
                <div>
                  <p className="text-xs text-slate-500">Started on</p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {formatDate(current.started_at)}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Clock3 className="size-5 text-[#7C3AED]" />
                <div>
                  <p className="text-xs text-slate-500">
                    Current period ends
                  </p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">
                    {formatDate(current.current_period_end)}
                  </p>
                </div>
              </div>
            </div>

            {current.cancel_at_period_end ? (
              <div className="mt-5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs leading-6 text-amber-800">
                Cancellation is scheduled. Your subscription access
                continues until {formatDate(current.current_period_end)}.
              </div>
            ) : (
              <button
                type="button"
                onClick={() => void handleCancel()}
                disabled={actionLoading}
                className="mt-5 inline-flex h-10 items-center gap-2 rounded-lg border border-red-200 bg-white px-4 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
              >
                {actionLoading ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <XCircle className="size-4" />
                )}
                Cancel subscription
              </button>
            )}
          </div>
        ) : (
          <div className="mt-5 rounded-xl border border-dashed border-[#D8D2E3] bg-[#FAF9FC] px-5 py-8 text-center">
            <BadgeCheck className="mx-auto size-8 text-[#A78BFA]" />
            <h3 className="mt-3 text-sm font-bold text-[#171717]">
              No active subscription
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Choose a plan and submit your payment for administrator review.
            </p>
          </div>
        )}
      </section>

      {/* Plans */}
      <section id="subscription-plans" className="scroll-mt-8 space-y-6">
        <div className="text-center">
          <p className="text-xs font-bold uppercase tracking-wider text-[#7C3AED]">
            Choose your membership
          </p>
          <h2 className="mt-2 text-2xl font-bold text-[#171717] sm:text-3xl">
            Choose a plan that works for you
          </h2>
          <p className="mt-3 text-sm text-slate-500">
            Plans and prices are loaded from the backend.
          </p>
        </div>

        <div className="flex justify-center">
          <div className="inline-flex rounded-full border border-[#E5E1EC] bg-[#F5F3F8] p-1">
            {(["monthly", "yearly"] as BillingCycle[]).map((cycle) => (
              <button
                key={cycle}
                type="button"
                onClick={() => setBillingCycle(cycle)}
                aria-pressed={billingCycle === cycle}
                className={`rounded-full px-5 py-2 text-xs font-semibold capitalize ${
                  billingCycle === cycle
                    ? "bg-white text-[#6D28D9] shadow-sm"
                    : "text-slate-500"
                }`}
              >
                {cycle}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-10 text-sm text-slate-500">
            <LoaderCircle className="mr-2 size-4 animate-spin" />
            Loading plans...
          </div>
        ) : visiblePlans.length === 0 ? (
          <div className="rounded-xl border border-dashed border-[#D8D2E3] bg-white p-8 text-center">
            <CreditCard className="mx-auto size-8 text-[#A78BFA]" />
            <h3 className="mt-3 text-sm font-bold text-[#171717]">
              No {billingCycle} plans available
            </h3>
            <p className="mt-2 text-xs text-slate-500">
              Active subscription plans have not been configured in
              the backend yet.
            </p>
          </div>
        ) : (
          <div className="flex w-full flex-wrap justify-center gap-6">
            {visiblePlans.map((plan) => (
              <article
                key={plan.id}
                className="flex w-full max-w-md flex-col rounded-2xl border border-[#E8E5EF] bg-white p-6 shadow-sm"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-[#171717]">
                      {plan.name}
                    </h3>
                    <p className="mt-2 text-xs leading-6 text-slate-500">
                      {plan.description}
                    </p>
                  </div>
                  <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F3EFFF] text-[#6D28D9]">
                    <BadgeCheck className="size-5" />
                  </div>
                </div>

                <div className="mt-7">
                  <span className="text-3xl font-bold text-[#171717]">
                    {formatPrice(plan.price, plan.currency)}
                  </span>
                  <span className="ml-2 text-xs text-slate-500">
                    / {plan.billing_interval}
                  </span>
                </div>

                <div className="my-6 h-px bg-[#EEEAF3]" />

                <p className="text-xs font-bold uppercase tracking-wide text-slate-500">
                  What's included
                </p>

                <ul className="mt-4 flex-1 space-y-3">
                  {plan.features.map((feature, index) => (
                    <li
                      key={`${plan.id}-${index}`}
                      className="flex items-start gap-2.5 text-sm text-slate-700"
                    >
                      <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => void openPaymentForm(plan)}
                  disabled={
                    Boolean(current) ||
                    Boolean(pendingPayment) ||
                    actionLoading ||
                    instructionsLoading
                  }
                  className="mt-7 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#6D28D9] px-4 text-sm font-semibold text-white hover:bg-[#5B21B6] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {pendingPayment
                    ? "Payment under review"
                    : current
                      ? "Already subscribed"
                      : "Choose plan"}
                  <ArrowRight className="size-4" />
                </button>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Manual payment form */}
      {selectedPlan && (
        <section
          id="subscription-payment"
          className="scroll-mt-6 rounded-2xl border border-[#E8E5EF] bg-white p-6 shadow-sm sm:p-8"
        >
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#7C3AED]">
                Manual checkout
              </p>
              <h2 className="mt-2 text-xl font-bold text-[#171717]">
                Complete your subscription payment
              </h2>
              <p className="mt-2 text-sm text-slate-500">
                Transfer the amount and submit your transaction details.
              </p>
            </div>

            <button
              type="button"
              onClick={closePaymentForm}
              disabled={actionLoading}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              Close
            </button>
          </div>

          <div className="mt-6 rounded-xl bg-[#F8F5FF] p-5">
            <p className="text-xs font-semibold text-[#6D28D9]">
              Selected plan
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="font-bold text-[#171717]">
                  {selectedPlan.name}
                </h3>
                <p className="mt-1 text-xs capitalize text-slate-500">
                  {selectedPlan.billing_interval} subscription
                </p>
              </div>
              <p className="text-xl font-bold text-[#171717]">
                {formatPrice(selectedPlan.price, selectedPlan.currency)}
              </p>
            </div>
          </div>

          {instructionsLoading ? (
            <div className="flex items-center gap-2 py-8 text-sm text-slate-500">
              <LoaderCircle className="size-4 animate-spin" />
              Loading payment instructions...
            </div>
          ) : instructions ? (
            <form onSubmit={handleSubmitPayment} className="mt-7 space-y-7">
              <div>
                <h3 className="text-sm font-bold text-[#171717]">
                  1. Payment instructions
                </h3>

                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("upi")}
                    className={`rounded-xl border p-4 text-left ${
                      paymentMethod === "upi"
                        ? "border-[#7C3AED] bg-[#F8F5FF]"
                        : "border-[#E8E5EF] bg-white"
                    }`}
                  >
                    <p className="text-sm font-bold text-[#171717]">
                      UPI payment
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Transfer using the configured UPI ID.
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setPaymentMethod("bank_transfer")}
                    className={`rounded-xl border p-4 text-left ${
                      paymentMethod === "bank_transfer"
                        ? "border-[#7C3AED] bg-[#F8F5FF]"
                        : "border-[#E8E5EF] bg-white"
                    }`}
                  >
                    <p className="text-sm font-bold text-[#171717]">
                      Bank transfer
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Transfer directly to the configured bank account.
                    </p>
                  </button>
                </div>

                <div className="mt-4 rounded-xl border border-[#E8E5EF] bg-[#FAF9FC] p-5">
                  {paymentMethod === "upi" ? (
                    <div>
                      <p className="text-xs text-slate-500">UPI ID</p>
                      <p className="mt-2 break-all text-lg font-bold text-[#4C1D95]">
                        {instructions.upi_id || "UPI details not configured"}
                      </p>
                      <p className="mt-3 text-xs text-slate-500">
                        Account holder: {instructions.account_holder_name || "Not provided"}
                      </p>
                    </div>
                  ) : (
                    <div className="grid gap-4 sm:grid-cols-2">
                      {[
                        ["Account holder", instructions.account_holder_name],
                        ["Bank name", instructions.bank_name],
                        ["Account number", instructions.account_number],
                        ["IFSC code", instructions.ifsc_code],
                        ["Branch", instructions.branch_name],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <p className="text-xs text-slate-500">{label}</p>
                          <p className="mt-1 break-all text-sm font-bold text-[#171717]">
                            {value || "Not provided"}
                          </p>
                        </div>
                      ))}
                    </div>
                  )}

                  {instructions.instructions && (
                    <div className="mt-5 border-t border-[#E8E5EF] pt-4">
                      <p className="text-xs font-bold text-[#171717]">
                        Additional instructions
                      </p>
                      <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-600">
                        {instructions.instructions}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div>
                <h3 className="text-sm font-bold text-[#171717]">
                  2. Submit transaction details
                </h3>

                <div className="mt-4 space-y-5">
                  <div>
                    <label
                      htmlFor="subscription-utr"
                      className="mb-2 block text-xs font-semibold text-slate-700"
                    >
                      UTR / transaction reference number
                    </label>
                    <input
                      id="subscription-utr"
                      type="text"
                      value={utrNumber}
                      onChange={(event) => setUtrNumber(event.target.value)}
                      placeholder="Enter your transaction reference number"
                      maxLength={100}
                      required
                      className="h-11 w-full rounded-lg border border-[#DDD8E7] px-3 text-sm outline-none focus:border-[#7C3AED] focus:ring-2 focus:ring-purple-100"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="subscription-proof"
                      className="mb-2 block text-xs font-semibold text-slate-700"
                    >
                      Payment screenshot or receipt
                    </label>

                    <label
                      htmlFor="subscription-proof"
                      className="flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-[#CFC6E0] bg-[#FAF9FC] px-5 py-7 text-center hover:bg-[#F5F1FF]"
                    >
                      <Upload className="size-7 text-[#7C3AED]" />
                      <span className="mt-3 text-sm font-semibold text-[#4C1D95]">
                        Choose payment proof
                      </span>
                      <span className="mt-1 text-xs text-slate-500">
                        JPG, PNG, WEBP or PDF · Maximum 5 MB
                      </span>
                      {proofImage && (
                        <span className="mt-3 flex items-center gap-2 text-xs font-semibold text-emerald-700">
                          <FileText className="size-4" />
                          {proofImage.name}
                        </span>
                      )}
                    </label>

                    <input
                      id="subscription-proof"
                      type="file"
                      accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf"
                      required
                      className="sr-only"
                      onChange={(event) => {
                        const file = event.target.files?.[0] ?? null;
                        setProofImage(file);
                      }}
                    />
                  </div>
                </div>
              </div>

              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                <p className="text-xs leading-6 text-amber-800">
                  Please verify the payment amount and recipient before
                  transferring. Your subscription will remain inactive
                  until an administrator verifies and approves your
                  payment submission.
                </p>
              </div>

              <button
                type="submit"
                disabled={actionLoading || !utrNumber.trim() || !proofImage}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#6D28D9] px-5 text-sm font-semibold text-white hover:bg-[#5B21B6] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {actionLoading ? (
                  <LoaderCircle className="size-4 animate-spin" />
                ) : (
                  <ArrowRight className="size-4" />
                )}
                Submit payment for review
              </button>
            </form>
          ) : (
            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
              Payment instructions are currently unavailable. Please
              contact the administrator or try again later.
            </div>
          )}
        </section>
      )}

      {/* Payment history */}
      <section className="rounded-2xl border border-[#E8E5EF] bg-white p-6">
        <h2 className="text-lg font-bold text-[#171717]">
          Subscription payment history
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Track submitted payments and administrator review status.
        </p>

        {loading ? (
          <p className="mt-5 text-sm text-slate-500">
            Loading payment history...
          </p>
        ) : payments.length === 0 ? (
          <p className="mt-5 rounded-lg bg-[#FAF9FC] p-5 text-center text-xs text-slate-500">
            No subscription payments submitted yet.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {payments.map((payment) => (
              <div
                key={payment.id}
                className="rounded-xl border border-[#EEEAF3] p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-bold text-[#171717]">
                      {payment.plan.name}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      {formatPrice(payment.amount, payment.currency)} ·{" "}
                      {payment.payment_method === "upi" ? "UPI" : "Bank transfer"}
                    </p>
                    <p className="mt-1 break-all text-xs text-slate-500">
                      Reference: {payment.utr_number}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Submitted {formatDate(payment.created_at)}
                    </p>
                  </div>
                  <PaymentStatusBadge status={payment.status} />
                </div>

                {payment.status === "rejected" && payment.rejection_reason && (
                  <div className="mt-3 rounded-lg bg-red-50 p-3 text-xs leading-5 text-red-700">
                    <strong>Rejection reason:</strong>{" "}
                    {payment.rejection_reason}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Benefits */}
      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            icon: BookOpen,
            title: "Eligible course access",
            description: "Access courses included in the subscription catalogue.",
          },
          {
            icon: GraduationCap,
            title: "Self-paced learning",
            description: "Learn at your own pace while your plan is active.",
          },
          {
            icon: Clock3,
            title: "Flexible duration",
            description: "Choose a monthly or yearly subscription period.",
          },
          {
            icon: ShieldCheck,
            title: "Payment verification",
            description: "Subscriptions activate after administrator approval.",
          },
        ].map((benefit) => {
          const Icon = benefit.icon;

          return (
            <article
              key={benefit.title}
              className="rounded-2xl border border-[#E8E5EF] bg-white p-5"
            >
              <div className="flex size-10 items-center justify-center rounded-xl bg-[#F3EFFF] text-[#6D28D9]">
                <Icon className="size-5" />
              </div>
              <h3 className="mt-4 text-sm font-bold text-[#171717]">
                {benefit.title}
              </h3>
              <p className="mt-2 text-xs leading-6 text-slate-500">
                {benefit.description}
              </p>
            </article>
          );
        })}
      </section>

      {/* Subscription history */}
      <section className="rounded-2xl border border-[#E8E5EF] bg-white p-6">
        <h2 className="text-lg font-bold text-[#171717]">
          Subscription history
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Your previous and current subscription records.
        </p>

        {loading ? (
          <p className="mt-5 text-sm text-slate-500">
            Loading history...
          </p>
        ) : history.length === 0 ? (
          <p className="mt-5 rounded-lg bg-[#FAF9FC] p-5 text-center text-xs text-slate-500">
            No subscription history available.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {history.map((record) => (
              <div
                key={record.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#EEEAF3] p-4"
              >
                <div>
                  <p className="text-sm font-bold text-[#171717]">
                    {record.plan.name}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Started {formatDate(record.started_at)}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Period ends {formatDate(record.current_period_end)}
                  </p>
                </div>
                <div className="text-right">
                  <StatusBadge status={record.status} />
                  <p className="mt-2 text-xs font-semibold text-slate-700">
                    {formatPrice(record.plan.price, record.plan.currency)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Individual purchases */}
      <section className="flex flex-col gap-4 rounded-2xl border border-[#E8E5EF] bg-[#FAF9FC] p-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-bold text-[#171717]">
            Prefer buying courses individually?
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            Individual course purchases remain available separately.
          </p>
        </div>
        <a
          href="/learn/explore"
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg border border-[#D8D2E3] bg-white px-4 text-xs font-semibold text-[#4C1D95] hover:bg-[#F5F3FF]"
        >
          Browse courses
          <ArrowRight className="size-4" />
        </a>
      </section>

      {/* FAQ */}
      <section className="mx-auto max-w-3xl space-y-5">
        <div className="text-center">
          <CircleHelp className="mx-auto size-8 text-[#7C3AED]" />
          <h2 className="mt-3 text-2xl font-bold text-[#171717]">
            Frequently asked questions
          </h2>
        </div>

        <div className="space-y-3">
          {FAQS.map((faq) => (
            <details
              key={faq.question}
              className="group rounded-xl border border-[#E8E5EF] bg-white p-4"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-semibold text-[#252033]">
                {faq.question}
                <span className="text-lg text-[#7C3AED]">+</span>
              </summary>
              <p className="mt-3 border-t border-[#F0EDF4] pt-3 text-sm leading-7 text-slate-500">
                {faq.answer}
              </p>
            </details>
          ))}
        </div>
      </section>
    </main>
  );
}
