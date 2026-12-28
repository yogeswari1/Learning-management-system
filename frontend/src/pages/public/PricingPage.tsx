
import { useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Check,
  ChevronDown,
  CircleHelp,
  GraduationCap,
  LoaderCircle,
  ShieldCheck,
  Sparkles,
  Users,
  Building2,
  BarChart3,
  BookOpen,
  BriefcaseBusiness,
  Headphones,
  Layers3,
  LockKeyhole,
  Settings2,
  Globe,
} from "lucide-react";
import { Link } from "react-router-dom";

import {
  fetchPublicSubscriptionPlans,
  fetchPublicTeamPlanPricing,
  type BillingInterval,
  type SubscriptionPlan,
  type TeamPlanPricing,
} from "@/lib/subscriptions-api";

type LoadState = "loading" | "ready" | "error";

const teamFeatures = [
  {
    icon: BookOpen,
    title: "Centralized learning",
    description: "Discuss access to HRX's published learning catalog for your team.",
  },
  {
    icon: Users,
    title: "2–50 team members",
    description: "Plan learning access for small teams, startups and growing businesses.",
  },
  {
    icon: Layers3,
    title: "Team learning requirements",
    description: "Discuss course collections, learning assignments and team onboarding.",
  },
  {
    icon: BarChart3,
    title: "Progress and reporting",
    description: "Define the progress tracking and reporting your team needs.",
  },
  {
    icon: Settings2,
    title: "Team setup",
    description: "Discuss how learner access and team administration should work.",
  },
  {
    icon: BriefcaseBusiness,
    title: "Annual team pricing",
    description: "Transparent annual pricing calculated per team member.",
  },
];

const enterpriseFeatures = [
  {
    icon: BookOpen,
    title: "Organization-wide learning",
    description: "Discuss learning access across departments and business units.",
  },
  {
    icon: Settings2,
    title: "Advanced administration",
    description: "Define organization-level roles, access policies and administration needs.",
  },
  {
    icon: BarChart3,
    title: "Advanced reporting requirements",
    description: "Discuss organization-wide learning reports and analytics.",
  },
  {
    icon: Layers3,
    title: "Custom learning requirements",
    description: "Discuss custom learning paths, course collections and content needs.",
  },
  {
    icon: LockKeyhole,
    title: "Security and integrations",
    description: "Discuss SSO, LMS, HR systems and integration feasibility.",
  },
  {
    icon: Headphones,
    title: "Dedicated onboarding discussion",
    description: "Plan implementation, onboarding and ongoing support requirements.",
  },
];

const comparisonGroups = [
  {
    title: "Learner experience",
    rows: [
      {
        feature: "Individual learning access",
        personal: "Available",
        team: "Team setup discussion",
        enterprise: "Organization setup",
      },
      {
        feature: "Published course catalog",
        personal: "Subscription-eligible courses",
        team: "Confirm course scope",
        enterprise: "Confirm course scope",
      },
      {
        feature: "Individual course purchases",
        personal: "Available separately",
        team: "Discuss requirements",
        enterprise: "Discuss requirements",
      },
      {
        feature: "Learning for multiple users",
        personal: "1 learner",
        team: "2–50 people",
        enterprise: "51+ people",
      },
    ],
  },
  {
    title: "Team and administration",
    rows: [
      {
        feature: "Team onboarding",
        personal: "Not applicable",
        team: "Discuss setup",
        enterprise: "Custom setup discussion",
      },
      {
        feature: "Team-level course assignments",
        personal: "Not applicable",
        team: "Discuss requirements",
        enterprise: "Discuss requirements",
      },
      {
        feature: "Organization-level administration",
        personal: "Not applicable",
        team: "Discuss requirements",
        enterprise: "Custom scope discussion",
      },
      {
        feature: "Custom learning paths",
        personal: "Not applicable",
        team: "Discuss requirements",
        enterprise: "Discuss requirements",
      },
    ],
  },
  {
    title: "Analytics and support",
    rows: [
      {
        feature: "Learning progress reporting",
        personal: "Learner account",
        team: "Discuss reporting needs",
        enterprise: "Advanced reporting discussion",
      },
      {
        feature: "Organization-wide analytics",
        personal: "Not applicable",
        team: "Not included in current quote",
        enterprise: "Discuss requirements",
      },
      {
        feature: "Custom integrations",
        personal: "Not applicable",
        team: "Discuss feasibility",
        enterprise: "Discuss feasibility",
      },
      {
        feature: "Onboarding support",
        personal: "Standard account access",
        team: "Discuss requirements",
        enterprise: "Dedicated onboarding discussion",
      },
    ],
  },
];

const faqs = [
  {
    question: "What is included in the Personal Plan?",
    answer:
      "The Personal Plan provides access to published courses that are marked as subscription-eligible. Available features are displayed in your selected subscription plan.",
  },
  {
    question: "How do I start my subscription?",
    answer:
      "Click Start your subscription, sign in to your learner account, and choose an available subscription plan from your subscription dashboard.",
  },
  {
    question: "How can I pay for my Personal Plan?",
    answer:
      "HRX supports manual UPI and bank-transfer payments. Submit your transaction reference and payment proof for administrator verification.",
  },
  {
    question: "When will my Personal Plan become active?",
    answer:
      "Your subscription becomes active after the administrator reviews and approves your submitted payment.",
  },
  {
    question: "What is the Team Plan?",
    answer:
      "The Team Plan is intended for organizations with 2–50 people. HRX publishes an annual per-seat price. Your organization total is calculated according to the number of seats selected.",
  },
  {
    question: "How is Team Plan pricing calculated?",
    answer:
      "The annual Team Plan price is calculated by multiplying the published annual price per seat by the number of team members selected.",
  },
  {
    question: "How can an organization register for the Team Plan?",
    answer:
      "Sign in with your existing learner account, open Team Plan registration, provide your organization details and select the required number of seats.",
  },
  {
    question: "What is the Enterprise Plan?",
    answer:
      "The Enterprise Plan is intended for larger organizations. Contact HRX to discuss organization-wide learning requirements, custom scope, integrations and pricing.",
  },
  {
    question: "Can I purchase individual courses?",
    answer:
      "Yes. Courses that are not subscription-eligible can still be purchased individually through the existing course purchase process.",
  },
];

function formatPlanPrice(plan: SubscriptionPlan): string {
  const amount = Number(plan.price);

  if (!Number.isFinite(amount)) {
    return String(plan.price);
  }

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: plan.currency || "INR",
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${plan.currency || "INR"} ${amount.toLocaleString("en-IN")}`;
  }
}

function formatTeamPrice(pricing: TeamPlanPricing): string | null {
  if (
    !pricing.is_active ||
    pricing.price_per_seat === null ||
    pricing.price_per_seat === undefined
  ) {
    return null;
  }

  const amount = Number(pricing.price_per_seat);

  if (!Number.isFinite(amount) || amount <= 0) {
    return null;
  }

  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: pricing.currency || "INR",
      maximumFractionDigits: 2,
    }).format(amount);
  } catch {
    return `${pricing.currency || "INR"} ${amount.toLocaleString("en-IN")}`;
  }
}

function SectionHeading({
  eyebrow,
  title,
  description,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
}) {
  return (
    <div className="mx-auto max-w-3xl text-center">
      {eyebrow && (
        <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.18em] text-[#6D28D9]">
          {eyebrow}
        </p>
      )}

      <h2 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
        {title}
      </h2>

      {description && (
        <p className="mt-4 text-sm leading-7 text-[#6A6F73] sm:text-base">
          {description}
        </p>
      )}
    </div>
  );
}

export function PricingPage() {
  const [plans, setPlans] = useState<SubscriptionPlan[]>([]);
  const [loadState, setLoadState] = useState<LoadState>("loading");

  const [teamPricing, setTeamPricing] =
    useState<TeamPlanPricing | null>(null);

  const [teamPricingState, setTeamPricingState] =
    useState<LoadState>("loading");

  const [billing, setBilling] = useState<BillingInterval>("monthly");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  useEffect(() => {
    let isMounted = true;

    fetchPublicSubscriptionPlans()
      .then((result) => {
        if (!isMounted) return;

        setPlans(result);
        setLoadState("ready");
      })
      .catch(() => {
        if (!isMounted) return;
        setLoadState("error");
      });

    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;

    fetchPublicTeamPlanPricing()
      .then((result) => {
        if (!isMounted) return;

        setTeamPricing(result);
        setTeamPricingState("ready");
      })
      .catch(() => {
        if (!isMounted) return;
        setTeamPricingState("error");
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const availablePlans = useMemo(() => {
    return plans
      .filter((plan) => plan.billing_interval === billing)
      .sort((a, b) => Number(a.price) - Number(b.price));
  }, [plans, billing]);

  const personalPlan = availablePlans[0] ?? null;

  const formattedTeamPrice = teamPricing
    ? formatTeamPrice(teamPricing)
    : null;

  return (
    <main className="min-h-screen bg-white text-[#1C1D1F]">
      {/* HERO */}
      <section className="bg-[#F7F5FA] px-4 pb-14 pt-14 sm:pb-20 sm:pt-20">
        <div className="mx-auto max-w-5xl text-center">
          <p className="mb-4 text-sm font-bold uppercase tracking-[0.18em] text-[#6D28D9]">
            HRX Learning Plans
          </p>

          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
            Choose a plan for success
          </h1>

          <p className="mx-auto mt-6 max-w-3xl text-base leading-8 text-[#6A6F73] sm:text-lg">
            Don't want to buy courses one by one? Choose a learning plan
            designed for you, your team or your entire organization.
          </p>
        </div>
      </section>

      {/* PRICING CARDS */}
      <section id="plans" className="scroll-mt-24 px-4 py-16 sm:py-0">
        <div className="mx-auto max-w-7xl">
          {/* PERSONAL BILLING SELECTOR */}
          <div className="mb-10 mt-9 flex flex-wrap items-center justify-center gap-3">
            <span className="text-sm font-semibold text-[#6A6F73]">
              Personal Plan billing:
            </span>

            <div className="inline-flex rounded-lg border border-[#D1D7DC] bg-white p-1">
              <button
                type="button"
                onClick={() => setBilling("monthly")}
                aria-pressed={billing === "monthly"}
                className={`rounded-md px-5 py-2.5 text-sm font-bold transition ${
                  billing === "monthly"
                    ? "bg-[#6D28D9] text-white"
                    : "text-[#6A6F73] hover:bg-[#F7F5FA]"
                }`}
              >
                Monthly
              </button>

              <button
                type="button"
                onClick={() => setBilling("yearly")}
                aria-pressed={billing === "yearly"}
                className={`rounded-md px-5 py-2.5 text-sm font-bold transition ${
                  billing === "yearly"
                    ? "bg-[#6D28D9] text-white"
                    : "text-[#6A6F73] hover:bg-[#F7F5FA]"
                }`}
              >
                Yearly
              </button>
            </div>
          </div>

          {loadState === "loading" && (
            <div className="flex min-h-64 flex-col items-center justify-center gap-3 text-[#6A6F73]">
              <LoaderCircle className="size-8 animate-spin text-purple-700" />
              <p>Loading available subscription plans...</p>
            </div>
          )}

          {loadState === "error" && (
            <div className="mx-auto max-w-xl rounded-xl border border-red-200 bg-red-50 p-8 text-center">
              <CircleHelp className="mx-auto size-8 text-red-500" />

              <h2 className="mt-3 text-xl font-bold">
                Unable to load pricing
              </h2>

              <p className="mt-2 text-sm text-red-700">
                Personal subscription plans are temporarily unavailable.
                Please try again.
              </p>

              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-5 rounded-md bg-[#6D28D9] px-5 py-3 text-sm font-bold text-white hover:bg-purple-800"
              >
                Try again
              </button>
            </div>
          )}

          {loadState === "ready" && (
            <div className="grid items-stretch gap-6 lg:grid-cols-3">
              {/* PERSONAL PLAN */}
              <article className="flex flex-col overflow-hidden rounded-xl border border-[#D1D7DC] bg-white shadow-sm">
                <div className="h-2 bg-[#6D28D9]" />

                <div className="min-h-[140px] bg-[#F0EEF6] px-6 py-6">
                  <div className="flex items-center gap-2">
                    <GraduationCap className="size-5 text-[#6D28D9]" />
                    <h2 className="text-xl font-extrabold">
                      Personal Plan
                    </h2>
                  </div>

                  <p className="mt-2 text-sm text-[#6A6F73]">
                    Build your skills and achieve your goals.
                  </p>

                  <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-[#475569]">
                    <Users className="size-4" />
                    For 1 individual
                  </p>
                </div>

                <div className="flex flex-1 flex-col px-6 py-7">
                  <div className="min-h-[112px]">
                    {personalPlan ? (
                      <>
                        <p className="text-xs font-semibold text-[#6A6F73]">
                          Starting at
                        </p>

                        <p className="mt-1 text-3xl font-extrabold">
                          {formatPlanPrice(personalPlan)}
                          <span className="text-sm font-medium text-[#6A6F73]">
                            /{billing === "monthly" ? "month" : "year"}
                          </span>
                        </p>

                        <p className="mt-2 text-xs text-[#6A6F73]">
                          Billed{" "}
                          {billing === "monthly" ? "monthly" : "annually"}.
                          Manage your subscription through your account.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="text-xl font-extrabold">
                          No {billing} plan available
                        </p>
                        <p className="mt-2 text-xs text-[#6A6F73]">
                          Check the other billing option or visit subscriptions.
                        </p>
                      </>
                    )}
                  </div>

                  <Link
                    to="/learn/subscriptions"
                    className="mt-3 flex min-h-12 w-full items-center justify-center rounded-md bg-[#6D28D9] px-4 py-3 text-center text-sm font-bold text-white transition hover:bg-purple-800"
                  >
                    Start your subscription
                    <ArrowRight className="ml-2 size-4" />
                  </Link>

                  <div className="mt-8">
                    <h3 className="mb-4 text-sm font-extrabold">
                      Personal Plan includes:
                    </h3>

                    {personalPlan ? (
                      personalPlan.features.length > 0 ? (
                        <ul className="space-y-3">
                          {personalPlan.features.map((feature, index) => (
                            <li
                              key={`${personalPlan.id}-${index}`}
                              className="flex gap-3 text-sm leading-6 text-[#475569]"
                            >
                              <Check className="mt-1 size-4 shrink-0 text-[#287D55]" />
                              <span>{feature}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-[#6A6F73]">
                          View plan details in your subscription dashboard.
                        </p>
                      )
                    ) : (
                      <p className="text-sm text-[#6A6F73]">
                        Visit the subscription page to see available plans.
                      </p>
                    )}
                  </div>

                  <p className="mt-auto pt-8 text-center text-xs text-[#6A6F73]">
                    Individual learning subscription.
                  </p>
                </div>
              </article>

              {/* TEAM PLAN */}
              <article className="relative flex flex-col overflow-hidden rounded-xl border-2 border-[#D1D7DC] bg-white shadow-sm">
                <div className="absolute right-4 top-5 rounded-full bg-[#6D28D9] px-3 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white">
                  For growing teams
                </div>

                <div className="h-2 bg-[#6D28D9]" />

                <div className="min-h-[140px] bg-[#F0EEF6] px-6 py-6">
                  <div className="flex items-center gap-2">
                    <Users className="size-5 text-[#6D28D9]" />
                    <h2 className="text-xl font-extrabold">
                      Team Plan
                    </h2>
                  </div>

                  <p className="mt-2 text-sm text-[#6A6F73]">
                    Develop skills across your team.
                  </p>

                  <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-[#475569]">
                    <Users className="size-4" />
                    For 2–50 people
                  </p>
                </div>

                <div className="flex flex-1 flex-col px-6 py-7">
                  <div className="min-h-[112px]">
                    <p className="text-xs font-semibold text-[#6A6F73]">
                      Annual Team subscription
                    </p>

                    {teamPricingState === "loading" ? (
                      <div className="mt-3 flex items-center gap-2 text-sm text-[#6A6F73]">
                        <LoaderCircle className="size-4 animate-spin text-purple-700" />
                        Loading Team Plan price...
                      </div>
                    ) : formattedTeamPrice ? (
                      <>
                        <p className="mt-1 text-3xl font-extrabold">
                          {formattedTeamPrice}
                          <span className="text-sm font-medium text-[#6A6F73]">
                            {" "}/ seat / year
                          </span>
                        </p>

                        <p className="mt-2 text-xs leading-5 text-[#6A6F73]">
                          Annual price per team member. Total price is
                          calculated according to the number of seats selected.
                        </p>
                      </>
                    ) : (
                      <>
                        <p className="mt-1 text-2xl font-extrabold">
                          Custom team pricing
                        </p>

                        <p className="mt-2 text-xs leading-5 text-[#6A6F73]">
                          {teamPricingState === "error"
                            ? "Team Plan pricing is temporarily unavailable. Please try again later."
                            : "HRX has not published the annual per-seat price yet."}
                        </p>
                      </>
                    )}
                  </div>

                  <Link
                    to="/team/register"
                    className="mt-3 flex min-h-12 w-full items-center justify-center rounded-md border-2 border-[#6D28D9] bg-[#6D28D9] px-4 py-3 text-sm font-bold text-white transition hover:bg-purple-800"
                  >
                    Register your team
                    <ArrowRight className="ml-2 size-4" />
                  </Link>

                  <div className="mt-8">
                    <h3 className="mb-5 text-sm font-extrabold">
                      Team Plan requirements:
                    </h3>

                    <ul className="space-y-4">
                      {teamFeatures.map((feature) => {
                        const Icon = feature.icon;

                        return (
                          <li
                            key={feature.title}
                            className="flex gap-3"
                          >
                            <Icon className="mt-1 size-4 shrink-0 text-[#6D28D9]" />
                            <div>
                              <p className="text-sm font-bold text-[#1C1D1F]">
                                {feature.title}
                              </p>
                              <p className="mt-1 text-xs leading-5 text-[#6A6F73]">
                                {feature.description}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <p className="mt-auto pt-8 text-center text-xs leading-5 text-[#6A6F73]">
                    Annual per-seat pricing. Final subscription activation
                    follows HRX payment verification.
                  </p>
                </div>
              </article>

              {/* ENTERPRISE PLAN */}
              <article className="flex flex-col overflow-hidden rounded-xl border border-[#D1D7DC] bg-white shadow-sm">
                <div className="h-2 bg-[#6D28D9]" />

                <div className="min-h-[140px] bg-[#F0EEF6] px-6 py-6">
                  <div className="flex items-center gap-2">
                    <Building2 className="size-5 text-[#6D28D9]" />
                    <h2 className="text-xl font-extrabold">
                      Enterprise Plan
                    </h2>
                  </div>

                  <p className="mt-2 text-sm text-[#6A6F73]">
                    Scale learning across your organization.
                  </p>

                  <p className="mt-4 flex items-center gap-2 text-sm font-semibold text-[#475569]">
                    <Building2 className="size-4" />
                    For 51+ people
                  </p>
                </div>

                <div className="flex flex-1 flex-col px-6 py-7">
                  <div className="min-h-[112px]">
                    <p className="text-xs font-semibold text-[#6A6F73]">
                      Organization subscription
                    </p>

                    <p className="mt-1 text-2xl font-extrabold">
                      Custom enterprise pricing
                    </p>

                    <p className="mt-2 text-xs leading-5 text-[#6A6F73]">
                      Tailored pricing based on organization size, scope
                      and requirements.
                    </p>
                  </div>

                  <Link
                    to="/business"
                    className="mt-3 flex min-h-12 w-full items-center justify-center rounded-md border-2 border-[#6D28D9] bg-[#6D28D9] px-4 py-3 text-sm font-bold text-white transition hover:bg-purple-800"
                  >
                    Request a demo
                    <ArrowRight className="ml-2 size-4" />
                  </Link>

                  <div className="mt-8">
                    <h3 className="mb-5 text-sm font-extrabold">
                      Enterprise requirements:
                    </h3>

                    <ul className="space-y-4">
                      {enterpriseFeatures.map((feature) => {
                        const Icon = feature.icon;

                        return (
                          <li
                            key={feature.title}
                            className="flex gap-3"
                          >
                            <Icon className="mt-1 size-4 shrink-0 text-[#6D28D9]" />
                            <div>
                              <p className="text-sm font-bold text-[#1C1D1F]">
                                {feature.title}
                              </p>
                              <p className="mt-1 text-xs leading-5 text-[#6A6F73]">
                                {feature.description}
                              </p>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>

                  <p className="mt-auto pt-8 text-center text-xs leading-5 text-[#6A6F73]">
                    Enterprise scope and availability are confirmed
                    after discussing your requirements.
                  </p>
                </div>
              </article>
            </div>
          )}

          <p className="mx-auto mt-7 max-w-3xl text-center text-xs leading-6 text-[#6A6F73]">
            Team and Enterprise features shown above describe requirements
            that can be discussed with HRX. They are not a representation
            that those capabilities are already enabled or included in a
            purchased subscription.
          </p>
        </div>
      </section>

      {/* PLAN COMPARISON */}
      <section
        id="compare-plans"
        className="border-y border-[#E4E4E7] bg-[#F7F7FA] px-4 py-16 sm:py-20"
      >
        <div className="mx-auto max-w-7xl">
          <SectionHeading
            eyebrow="Compare plans"
            title="Compare plans and features"
            description="Review the learning options and organization requirements for each HRX plan."
          />

          <div className="mt-12 overflow-hidden rounded-xl border border-[#D1D7DC] bg-white shadow-sm">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead>
                  <tr className="border-b border-[#D1D7DC] bg-[#F8F7FA]">
                    <th className="w-[34%] px-6 py-6 text-sm font-extrabold">
                      Features
                    </th>
                    <th className="px-5 py-6 text-center">
                      <p className="text-base font-extrabold">
                        Personal
                      </p>
                      <p className="mt-1 text-xs font-normal text-[#6A6F73]">
                        Individual
                      </p>
                    </th>
                    <th className="border-x border-[#E4E4E7] bg-[#F5F0FF] px-5 py-6 text-center">
                      <p className="text-base font-extrabold text-[#6D28D9]">
                        Team
                      </p>
                      <p className="mt-1 text-xs font-normal text-[#6A6F73]">
                        2–50 people
                      </p>
                    </th>
                    <th className="px-5 py-6 text-center">
                      <p className="text-base font-extrabold">
                        Enterprise
                      </p>
                      <p className="mt-1 text-xs font-normal text-[#6A6F73]">
                        51+ people
                      </p>
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {comparisonGroups.map((group) => (
                    <>
                      <tr
                        key={`${group.title}-heading`}
                        className="bg-[#F0EEF6]"
                      >
                        <td
                          colSpan={4}
                          className="px-6 py-4 text-sm font-extrabold text-[#35205F]"
                        >
                          {group.title}
                        </td>
                      </tr>

                      {group.rows.map((row) => (
                        <tr
                          key={row.feature}
                          className="border-t border-[#E4E4E7] transition hover:bg-[#FCFBFE]"
                        >
                          <td className="px-6 py-5 text-sm font-semibold text-[#1C1D1F]">
                            {row.feature}
                          </td>

                          <td className="px-5 py-5 text-center text-xs leading-5 text-[#475569]">
                            {row.personal}
                          </td>

                          <td className="border-x border-[#E4E4E7] bg-[#FCFAFF] px-5 py-5 text-center text-xs leading-5 text-[#475569]">
                            {row.team}
                          </td>

                          <td className="px-5 py-5 text-center text-xs leading-5 text-[#475569]">
                            {row.enterprise}
                          </td>
                        </tr>
                      ))}
                    </>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="mt-6 flex items-start gap-2 text-xs leading-6 text-[#6A6F73]">
            <CircleHelp className="mt-1 size-4 shrink-0" />
            <p>
              Team and Enterprise capabilities and availability are subject
              to confirmation by HRX. Contact our team before making an
              organization-wide purchase.
            </p>
          </div>
        </div>
      </section>

      {/* BENEFITS */}
      <section className="px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <SectionHeading
            title="Learning that moves you forward"
            description="Discover learning opportunities and develop skills with HRX Learning."
          />

          <div className="mt-11 grid gap-6 md:grid-cols-3">
            <div className="rounded-xl border border-[#D1D7DC] bg-white p-7">
              <GraduationCap className="size-8 text-[#6D28D9]" />
              <h3 className="mt-4 text-lg font-bold">
                Explore courses
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#6A6F73]">
                Discover courses across different subjects and professional skills.
              </p>
            </div>

            <div className="rounded-xl border border-[#D1D7DC] bg-white p-7">
              <Sparkles className="size-8 text-[#6D28D9]" />
              <h3 className="mt-4 text-lg font-bold">
                Learn at your own pace
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#6A6F73]">
                Continue developing your knowledge through eligible learning content.
              </p>
            </div>

            <div className="rounded-xl border border-[#D1D7DC] bg-white p-7">
              <ShieldCheck className="size-8 text-[#6D28D9]" />
              <h3 className="mt-4 text-lg font-bold">
                Verified payments
              </h3>
              <p className="mt-2 text-sm leading-6 text-[#6A6F73]">
                Personal subscription payments are reviewed before activation.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="border-t border-[#E4E4E7] px-4 py-16 sm:py-20">
        <div className="mx-auto max-w-3xl">
          <SectionHeading
            title="Frequently asked questions"
            description="Find answers about HRX Personal, Team and Enterprise plans."
          />

          <div className="mt-9 divide-y divide-[#D1D7DC] border-y border-[#D1D7DC]">
            {faqs.map((faq, index) => (
              <div key={faq.question} className="py-5">
                <button
                  type="button"
                  onClick={() =>
                    setOpenFaq(openFaq === index ? null : index)
                  }
                  aria-expanded={openFaq === index}
                  className="flex w-full items-center justify-between gap-4 text-left"
                >
                  <span className="font-bold">{faq.question}</span>

                  <ChevronDown
                    className={`size-5 shrink-0 text-[#6A6F73] transition-transform ${
                      openFaq === index ? "rotate-180" : ""
                    }`}
                  />
                </button>

                {openFaq === index && (
                  <p className="mt-3 pr-8 text-sm leading-7 text-[#6A6F73]">
                    {faq.answer}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FINAL CTA */}
      <section className="bg-[#21143F] px-4 py-16 text-center text-white sm:py-20">
        <div className="mx-auto max-w-3xl">
          <Globe className="mx-auto size-9 text-purple-200" />

          <h2 className="mt-5 text-3xl font-extrabold sm:text-4xl">
            Ready to start learning?
          </h2>

          <p className="mx-auto mt-4 max-w-xl text-sm leading-7 text-purple-100/80 sm:text-base">
            Explore available courses and find the right learning
            opportunities for your goals.
          </p>

          <Link
            to="/explore"
            className="mt-8 inline-flex items-center justify-center rounded-md bg-white px-8 py-3.5 text-sm font-bold text-[#5421A8] transition hover:bg-purple-50"
          >
            Explore courses
            <ArrowRight className="ml-2 size-4" />
          </Link>
        </div>
      </section>
    </main>
  );
}
