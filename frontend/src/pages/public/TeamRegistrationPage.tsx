import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';

import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  GraduationCap,
  LoaderCircle,
  Users,
} from "lucide-react";
import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authenticatedFetch } from "@/lib/api";
import { getPortalRole } from "@/lib/auth-storage" ;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const industries = [
  "Information Technology",
  "Education",
  "Healthcare",
  "Finance and Banking",
  "Manufacturing",
  "Retail and E-commerce",
  "Consulting",
  "Other",
];

interface ApiErrorResponse {
  detail?: string;
  non_field_errors?: string[];
  [key: string]: unknown;
}

async function getBackendError(response: Response): Promise<{
  message: string;
  fieldErrors: Record<string, string>;
}> {
  try {
    const data = (await response.json()) as ApiErrorResponse;

    if (typeof data.detail === "string") {
      return { message: data.detail, fieldErrors: {} };
    }

    if (Array.isArray(data.non_field_errors)) {
      return {
        message: data.non_field_errors.join(" "),
        fieldErrors: {},
      };
    }

    const fieldErrors: Record<string, string> = {};

    Object.entries(data).forEach(([field, value]) => {
      if (Array.isArray(value) && value.length > 0) {
        fieldErrors[field] = String(value[0]);
      } else if (typeof value === "string") {
        fieldErrors[field] = value;
      }
    });

    return {
      message:
        Object.keys(fieldErrors).length > 0
          ? "Please correct the highlighted fields."
          : "Unable to submit your organization details.",
      fieldErrors,
    };
  } catch {
    return {
      message: "Unable to submit your organization details. Please try again.",
      fieldErrors: {},
    };
  }
}

export function TeamRegistrationPage() {
  const [organizationName, setOrganizationName] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [contactName, setContactName] = useState("");
  const [phone, setPhone] = useState("");
  const [industry, setIndustry] = useState("");
  const [teamSize, setTeamSize] = useState("5");
  const [requirements, setRequirements] = useState("");
  const [password, setPassword] = useState("");

  const isLoggedInLearner = getPortalRole() === "learner";

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const navigate = useNavigate();
  const [checkingOrganization, setCheckingOrganization] = useState(true);

  useEffect(() => {
    let active = true;

    const checkExistingOrganization = async () => {
      if (!isLoggedInLearner) {
        setCheckingOrganization(false);
        return;
      }

      try {
        const response = await authenticatedFetch(
          "/api/v1/organizations/my-organization/"
        );

        if (!active) return;

        if (response.ok) {
          navigate("/learn/team-plan", { replace: true });
          return;
        }

        if (response.status === 404) {
          setCheckingOrganization(false);
          return;
        }

        console.error("Organization check failed:", response.status);
      } catch (error) {
        console.error("Organization check failed:", error);
      }
    };

    void checkExistingOrganization();

    return () => {
      active = false;
    };
  }, [navigate]);

  const [isSubmitting, setIsSubmitting] = useState(false);

  if (checkingOrganization) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setSubmitError("");

    const nextErrors: Record<string, string> = {};

    if (organizationName.trim().length < 2) {
      nextErrors.organizationName = "Enter your organization name.";
    }

    if (!EMAIL_PATTERN.test(workEmail.trim())) {
      nextErrors.workEmail = "Enter a valid work email address.";
    }

    if (contactName.trim().length < 2) {
      nextErrors.contactName = "Enter the contact person's full name.";
    }

    if (!/^[0-9+\-\s()]{7,15}$/.test(phone.trim())) {
      nextErrors.phone = "Enter a valid contact number.";
    }

    if (!industry) {
      nextErrors.industry = "Select your industry.";
    }

    const seats = Number(teamSize);

    if (!Number.isInteger(seats) || seats < 2 || seats > 50) {
      nextErrors.teamSize = "Team size must be between 2 and 50.";
    }

    if (!isLoggedInLearner && password.length < 8) {
      nextErrors.password = "Password must contain at least 8 characters.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);

    try {
      const registrationFetch = isLoggedInLearner
        ? authenticatedFetch
        : fetch;

      const registrationUrl = isLoggedInLearner
        ? "/api/v1/organizations/register/"
        : "/api/v1/organizations/register-public/";

      const response = await registrationFetch(
        registrationUrl,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            name: organizationName.trim(),
            work_email: workEmail.trim().toLowerCase(),
            contact_name: contactName.trim(),
            phone: phone.trim(),
            industry,
            requirements: requirements.trim(),
            seat_count: seats,
            billing_interval: "yearly",
            ...(!isLoggedInLearner ? { password } : {}),
          }),
        }
      );

      if (!response.ok) {
        const backendError = await getBackendError(response);

        const fieldMapping: Record<string, string> = {
          name: "organizationName",
          work_email: "workEmail",
          contact_name: "contactName",
          phone: "phone",
          industry: "industry",
          seat_count: "teamSize",
          email: "workEmail",
          full_name: "contactName",
          password: "password",
        };

        const mappedErrors: Record<string, string> = {};

        Object.entries(backendError.fieldErrors).forEach(
          ([field, message]) => {
            const mappedField = fieldMapping[field];

            if (mappedField) {
              mappedErrors[mappedField] = message;
            }
          }
        );

        setErrors((previous) => ({
          ...previous,
          ...mappedErrors,
        }));

        setSubmitError(backendError.message);
        return;
      }

      setSubmitted(true);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <main className="min-h-screen bg-[#F7F5FA] px-4 py-16">
        <div className="mx-auto max-w-xl rounded-2xl border border-[#E2E8F0] bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-green-50">
            <CheckCircle2 className="size-8 text-green-600" />
          </div>

          <h1 className="mt-5 text-2xl font-extrabold">
            Team registration submitted!
          </h1>

          <p className="mt-3 text-sm leading-7 text-[#64748B]">
            Your organization registration has been received.
            HRX will review your requirements and confirm your
            custom Team Plan pricing.
          </p>

          <div className="mt-6 rounded-xl bg-[#F7F5FA] p-4 text-left">
            <p className="text-sm font-bold">Registration details</p>
            <p className="mt-2 text-sm text-[#64748B]">
              Organization: {organizationName}
            </p>
            <p className="mt-1 text-sm text-[#64748B]">
              Team size: {teamSize} members
            </p>
            <p className="mt-1 text-sm text-[#64748B]">
              Status: Pending pricing confirmation
            </p>
          </div>

          <p className="mt-5 text-xs leading-6 text-[#64748B]">
            No payment has been initiated. Your Team Plan will
            become active only after pricing confirmation and
            payment approval.
          </p>

          <Link
            to={isLoggedInLearner ? "/learn/team-plan" : "/login"}
            className="mt-7 inline-block text-sm font-semibold text-[#6D28D9] hover:underline"
          >
            {isLoggedInLearner ? "View My Team Plan" : "Sign in to view My Team Plan"}
          </Link>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#F7F5FA] text-[#1C1D1F]">
      <section className="border-b border-[#E9E5F0] bg-white px-4 py-4">
        <div className="mx-auto flex max-w-7xl items-center justify-between">
          <Link
            to="/pricing"
            className="flex items-center gap-2 text-sm font-semibold text-[#6D28D9]"
          >
            <ArrowLeft className="size-4" />
            Back to pricing
          </Link>

          <div className="flex items-center gap-2">
            <GraduationCap className="size-6 text-[#6D28D9]" />
            <span className="text-lg font-extrabold">
              HRX Learning
            </span>
          </div>
        </div>
      </section>

      <section className="px-4 py-12 sm:py-16">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[1fr_380px]">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.18em] text-[#6D28D9]">
              HRX Team Plan
            </p>

            <h1 className="mt-4 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">
              Bring learning to your entire team.
            </h1>

            <p className="mt-4 max-w-2xl text-sm leading-7 text-[#64748B] sm:text-base">
              Tell us about your organization and learning goals.
              We'll use these details to prepare your Team Plan requirements.
            </p>

            <div className="mt-8 rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-sm sm:p-8">
              <div className="mb-7 flex items-center gap-3">
                <div className="flex size-11 items-center justify-center rounded-xl bg-[#F0EEF6]">
                  <Building2 className="size-5 text-[#6D28D9]" />
                </div>

                <div>
                  <h2 className="text-lg font-extrabold">
                    Organization details
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Fields marked with * are required.
                  </p>
                </div>
              </div>

              <form onSubmit={handleSubmit} noValidate className="space-y-5">
                <div className="space-y-1.5">
                  <Label htmlFor="organizationName">
                    Organization name *
                  </Label>
                  <Input
                    id="organizationName"
                    value={organizationName}
                    placeholder="Enter your company name"
                    onChange={(e) => setOrganizationName(e.target.value)}
                  />
                  {errors.organizationName && (
                    <p className="text-xs text-red-600">
                      {errors.organizationName}
                    </p>
                  )}
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="contactName">Contact person *</Label>
                    <Input
                      id="contactName"
                      value={contactName}
                      placeholder="Full name"
                      onChange={(e) => setContactName(e.target.value)}
                    />
                    {errors.contactName && (
                      <p className="text-xs text-red-600">
                        {errors.contactName}
                      </p>
                    )}
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="phone">Phone number *</Label>
                    <Input
                      id="phone"
                      type="tel"
                      value={phone}
                      placeholder="+91 9876543210"
                      onChange={(e) => setPhone(e.target.value)}
                    />
                    {errors.phone && (
                      <p className="text-xs text-red-600">
                        {errors.phone}
                      </p>
                    )}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="workEmail">Work email address *</Label>
                  <Input
                    id="workEmail"
                    type="email"
                    value={workEmail}
                    placeholder="name@company.com"
                    onChange={(e) => setWorkEmail(e.target.value)}
                  />
                  {errors.workEmail && (
                    <p className="text-xs text-red-600">
                      {errors.workEmail}
                    </p>
                  )}
                </div>

                {!isLoggedInLearner && (
                  <div className="space-y-1.5">
                    <Label htmlFor="password">
                      Create account password *
                    </Label>
                    <Input
                      id="password"
                      type="password"
                      value={password}
                      autoComplete="new-password"
                      placeholder="Minimum 8 characters"
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    {errors.password && (
                      <p className="text-xs text-red-600">
                        {errors.password}
                      </p>
                    )}
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label htmlFor="industry">Industry *</Label>
                  <select
                    id="industry"
                    value={industry}
                    onChange={(e) => setIndustry(e.target.value)}
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#6D28D9]"
                  >
                    <option value="">Select your industry</option>
                    {industries.map((item) => (
                      <option key={item} value={item}>
                        {item}
                      </option>
                    ))}
                  </select>
                  {errors.industry && (
                    <p className="text-xs text-red-600">
                      {errors.industry}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="teamSize">
                    Number of team members *
                  </Label>
                  <Input
                    id="teamSize"
                    type="number"
                    min={2}
                    max={50}
                    value={teamSize}
                    onChange={(e) => setTeamSize(e.target.value)}
                  />
                  <p className="text-xs text-[#64748B]">
                    Team Plan supports 2-50 people.
                  </p>
                  {errors.teamSize && (
                    <p className="text-xs text-red-600">
                      {errors.teamSize}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="requirements">
                    What are your team's learning goals?
                  </Label>
                  <textarea
                    id="requirements"
                    rows={4}
                    value={requirements}
                    onChange={(e) => setRequirements(e.target.value)}
                    placeholder="Tell us about your team's learning requirements..."
                    className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-[#6D28D9]"
                  />
                </div>

                {submitError && (
                  <div
                    role="alert"
                    className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                  >
                    {submitError}
                  </div>
                )}

                {!isLoggedInLearner && (
                  <p className="text-center text-sm text-[#64748B]">
                    Already have a learner account?{" "}
                    <Link
                      to="/login"
                      className="font-semibold text-[#6D28D9] hover:underline"
                    >
                      Sign in
                    </Link>
                  </p>
                )}

                <Button
                  type="submit"
                  size="lg"
                  className="w-full"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <LoaderCircle className="mr-2 size-4 animate-spin" />
                      Submitting registration...
                    </>
                  ) : (
                    <>
                      Continue to team setup
                      <ArrowRight className="ml-2 size-4" />
                    </>
                  )}
                </Button>

                <p className="text-center text-xs leading-5 text-[#64748B]">
                  Submitting this form does not initiate payment.
                  HRX will confirm your custom pricing separately.
                </p>
              </form>
            </div>
          </div>

          <aside>
            <div className="rounded-2xl bg-[#21143F] p-7 text-white shadow-sm lg:sticky lg:top-8">
              <div className="flex size-12 items-center justify-center rounded-xl bg-white/10">
                <Users className="size-6" />
              </div>

              <h2 className="mt-5 text-xl font-extrabold">
                Team Plan
              </h2>

              <p className="mt-2 text-sm text-purple-100/80">
                Learning solutions for growing organizations.
              </p>

              <div className="my-6 border-t border-white/15" />

              <p className="text-sm font-bold">Designed for</p>
              <p className="mt-1 text-3xl font-extrabold">
                2-50 people
              </p>

              <ul className="mt-7 space-y-4 text-sm text-purple-100/90">
                <li className="flex gap-3">
                  <CheckCircle2 className="size-5 shrink-0" />
                  Centralized team learning
                </li>
                <li className="flex gap-3">
                  <CheckCircle2 className="size-5 shrink-0" />
                  Team learning requirements
                </li>
                <li className="flex gap-3">
                  <CheckCircle2 className="size-5 shrink-0" />
                  Progress and reporting discussion
                </li>
                <li className="flex gap-3">
                  <CheckCircle2 className="size-5 shrink-0" />
                  Annual team pricing discussion
                </li>
              </ul>

              <div className="mt-8 rounded-xl bg-white/10 p-4">
                <p className="text-xs leading-6 text-purple-100/90">
                  Final features, pricing and availability will be
                  confirmed by HRX before purchase.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </section>
    </main>
  );
}