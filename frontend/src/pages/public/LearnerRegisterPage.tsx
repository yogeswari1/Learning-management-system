import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  CheckCircle2,
  GraduationCap,
  Loader2,
  ShieldAlert,
} from "lucide-react";
import {
  Link,
  useNavigate,
  useSearchParams,
} from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { parseErrorMessage } from "@/lib/api";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const LEARNER_REGISTER_ENDPOINT =
  "/api/v1/learner/auth/register/";

const REDIRECT_DELAY = 3000;

function getPasswordRequirements(password: string) {
  return [
    {
      label: "At least 8 characters",
      valid: password.length >= 8,
    },
    {
      label: "At least one uppercase letter (A-Z)",
      valid: /[A-Z]/.test(password),
    },
    {
      label: "At least one lowercase letter (a-z)",
      valid: /[a-z]/.test(password),
    },
    {
      label: "At least one number (0-9)",
      valid: /\d/.test(password),
    },
    {
      label: "At least one special character (!@#$%)",
      valid: /[^A-Za-z0-9]/.test(password),
    },
  ];
}

function getPasswordError(
  password: string
): string | null {
  const requirements =
    getPasswordRequirements(password);

  const failed = requirements.filter(
    (requirement) => !requirement.valid
  );

  if (failed.length === 0) return null;

  return `Password must contain ${failed
    .map((requirement) =>
      requirement.label.toLowerCase()
    )
    .join(", ")}.`;
}

/**
 * Public Learner self-registration page.
 * Super Admin signup remains disabled.
 */
export function LearnerRegisterPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const rawNext = searchParams.get("next");

  const safeNext =
    rawNext &&
    rawNext.startsWith("/") &&
    !rawNext.startsWith("//")
      ? rawNext
      : null;

  const loginUrl = safeNext
    ? `/login?next=${encodeURIComponent(safeNext)}`
    : "/login";

  const [fullName, setFullName] =
    useState("");

  const [email, setEmail] =
    useState("");

  const [password, setPassword] =
    useState("");

  const [
    confirmPassword,
    setConfirmPassword,
  ] = useState("");

  const [
    fullNameError,
    setFullNameError,
  ] = useState<string | null>(null);

  const [emailError, setEmailError] =
    useState<string | null>(null);

  const [
    passwordError,
    setPasswordError,
  ] = useState<string | null>(null);

  const [
    confirmError,
    setConfirmError,
  ] = useState<string | null>(null);

  const [
    submitError,
    setSubmitError,
  ] = useState<string | null>(null);

  const [
    submitSuccess,
    setSubmitSuccess,
  ] = useState<string | null>(null);

  const [
    isSubmitting,
    setIsSubmitting,
  ] = useState(false);

  const [
    isRegistrationComplete,
    setIsRegistrationComplete,
  ] = useState(false);

  const passwordRequirements =
    getPasswordRequirements(password);

  const isPasswordValid =
    passwordRequirements.every(
      (requirement) => requirement.valid
    );

  /**
   * Redirect only after successful registration.
   */
  useEffect(() => {
    if (!isRegistrationComplete) {
      return;
    }

    const timer = window.setTimeout(() => {
      navigate(loginUrl, {
        replace: true,
        state: {
          registrationSuccess: true,
          registeredEmail: email
            .trim()
            .toLowerCase(),
        },
      });
    }, REDIRECT_DELAY);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    isRegistrationComplete,
    navigate,
    loginUrl,
    email,
  ]);

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (
      isSubmitting ||
      isRegistrationComplete
    ) {
      return;
    }

    setSubmitError(null);
    setSubmitSuccess(null);

    const nextNameErr =
      fullName.trim().length < 2
        ? "Full name must be at least 2 characters."
        : null;

    const nextEmailErr = !email.trim()
      ? "Email address is required."
      : !EMAIL_PATTERN.test(email.trim())
        ? "Enter a valid email address."
        : null;

    const nextPassErr =
      getPasswordError(password);

    const nextConfirmErr =
      confirmPassword !== password
        ? "Passwords do not match."
        : null;

    setFullNameError(nextNameErr);
    setEmailError(nextEmailErr);
    setPasswordError(nextPassErr);
    setConfirmError(nextConfirmErr);

    if (
      nextNameErr ||
      nextEmailErr ||
      nextPassErr ||
      nextConfirmErr
    ) {
      return;
    }

    setIsSubmitting(true);

    try {
      const base = (
        import.meta.env.VITE_API_BASE_URL ?? ""
      ).replace(/\/+$/, "");

      const response = await fetch(
        `${base}${LEARNER_REGISTER_ENDPOINT}`,
        {
          method: "POST",

          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({
            full_name: fullName.trim(),
            email: email
              .trim()
              .toLowerCase(),
            password,
          }),
        }
      );

      if (!response.ok) {
        if (response.status === 404) {
          setSubmitError(
            `Learner self-registration endpoint (${LEARNER_REGISTER_ENDPOINT}) is not enabled on the backend yet.`
          );

          return;
        }

        const message =
          await parseErrorMessage(
            response,
            `Registration failed (HTTP ${response.status}).`
          );

        setSubmitError(message);
        return;
      }

      setSubmitSuccess(
        safeNext
          ? "Account created successfully! Please verify your email and sign in to continue to your invitation. Redirecting to the login page..."
          : "Account created successfully! Please check your inbox for email verification before signing in. Redirecting to the login page..."
      );

      setPassword("");
      setConfirmPassword("");
      setPasswordError(null);
      setConfirmError(null);

      setIsRegistrationComplete(true);
    } catch {
      setSubmitError(
        "Unable to reach registration service. Please ensure the backend API is running."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const isFormDisabled =
    isSubmitting ||
    isRegistrationComplete;

  return (
    <div className="mx-auto flex max-w-[1440px] items-center justify-center px-4 py-12 sm:px-6 lg:px-8">
      <div className="w-full max-w-md space-y-5 rounded-xl border border-[#E2E8F0] bg-white p-7 shadow-sm sm:p-8">

        {/* Page Header */}

        <div className="space-y-2 text-center">
          <div className="mx-auto flex size-11 items-center justify-center rounded-lg bg-[#6D28D9] text-white shadow-2xs">
            <GraduationCap className="size-5" />
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-[#171717]">
            Create a Learner Account
          </h1>

          <p className="text-xs leading-relaxed text-[#64748B]">
            Register as a learner to enroll in HRX LMS courses,
            complete assessments, and earn verified certificates.
          </p>
        </div>

        {/* Error Message */}

        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-xs text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#DC2626]" />

            <span>{submitError}</span>
          </div>
        )}

        {/* Success Message */}

        {submitSuccess && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-start gap-2.5 rounded-lg border border-green-200 bg-green-50 px-3.5 py-3 text-xs text-green-800"
          >
            <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#16A34A]" />

            <div className="space-y-1">
              <p className="font-semibold">
                Account Created Successfully!
              </p>

              <p>{submitSuccess}</p>

              <Link
                to={loginUrl}
                replace
                state={{
                  registrationSuccess: true,
                  registeredEmail: email
                    .trim()
                    .toLowerCase(),
                }}
                className="inline-block font-semibold text-green-800 underline"
              >
                Go to Login Now
              </Link>
            </div>
          </div>
        )}

        {/* Registration Form */}

        <form
          onSubmit={(event) =>
            void handleSubmit(event)
          }
          noValidate
          className="space-y-4"
        >
          {/* Full Name */}

          <div className="space-y-1.5">
            <Label htmlFor="learner-full-name">
              Full Name
            </Label>

            <Input
              id="learner-full-name"
              placeholder="Priya Nair"
              value={fullName}
              onChange={(event) => {
                setFullName(event.target.value);

                if (fullNameError) {
                  setFullNameError(null);
                }
              }}
              aria-invalid={Boolean(
                fullNameError
              )}
              disabled={isFormDisabled}
              required
            />

            {fullNameError && (
              <p className="text-xs font-medium text-[#DC2626]">
                {fullNameError}
              </p>
            )}
          </div>

          {/* Email */}

          <div className="space-y-1.5">
            <Label htmlFor="learner-email">
              Email Address
            </Label>

            <Input
              id="learner-email"
              type="email"
              placeholder="learner@company.com"
              value={email}
              onChange={(event) => {
                setEmail(event.target.value);

                if (emailError) {
                  setEmailError(null);
                }
              }}
              aria-invalid={Boolean(emailError)}
              disabled={isFormDisabled}
              required
            />

            {emailError && (
              <p className="text-xs font-medium text-[#DC2626]">
                {emailError}
              </p>
            )}
          </div>

          {/* Password */}

          <div className="space-y-1.5">
            <Label htmlFor="learner-password">
              Password
            </Label>

            <Input
              id="learner-password"
              type="password"
              placeholder="Enter a strong password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);

                if (passwordError) {
                  setPasswordError(null);
                }
              }}
              aria-invalid={Boolean(
                passwordError
              )}
              aria-describedby="password-requirements"
              disabled={isFormDisabled}
              required
            />

            <div
              id="password-requirements"
              className="space-y-1.5 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3"
            >
              <p className="text-xs font-semibold text-[#334155]">
                Password must contain:
              </p>

              {passwordRequirements.map(
                (requirement) => (
                  <div
                    key={requirement.label}
                    className="flex items-center gap-2 text-xs"
                  >
                    <CheckCircle2
                      className={`size-3.5 shrink-0 ${
                        requirement.valid
                          ? "text-green-600"
                          : "text-[#94A3B8]"
                      }`}
                    />

                    <span
                      className={
                        requirement.valid
                          ? "text-green-700"
                          : "text-[#64748B]"
                      }
                    >
                      {requirement.label}
                    </span>
                  </div>
                )
              )}
            </div>

            {passwordError && (
              <p className="text-xs font-medium text-[#DC2626]">
                {passwordError}
              </p>
            )}

            {password.length > 0 &&
              isPasswordValid && (
                <p className="flex items-center gap-1 text-xs font-medium text-green-700">
                  <CheckCircle2 className="size-3.5" />
                  Password meets all requirements.
                </p>
              )}
          </div>

          {/* Confirm Password */}

          <div className="space-y-1.5">
            <Label htmlFor="learner-confirm-password">
              Confirm Password
            </Label>

            <Input
              id="learner-confirm-password"
              type="password"
              placeholder="Re-enter password"
              value={confirmPassword}
              onChange={(event) => {
                setConfirmPassword(
                  event.target.value
                );

                if (confirmError) {
                  setConfirmError(null);
                }
              }}
              aria-invalid={Boolean(
                confirmError
              )}
              disabled={isFormDisabled}
              required
            />

            {confirmError && (
              <p className="text-xs font-medium text-[#DC2626]">
                {confirmError}
              </p>
            )}

            {confirmPassword.length > 0 &&
              confirmPassword === password && (
                <p className="flex items-center gap-1 text-xs font-medium text-green-700">
                  <CheckCircle2 className="size-3.5" />
                  Passwords match.
                </p>
              )}
          </div>

          {/* Submit Button */}

          <Button
            type="submit"
            size="lg"
            className="w-full"
            disabled={isFormDisabled}
          >
            {isRegistrationComplete ? (
              <>
                <CheckCircle2 />
                <span>
                  Account Created
                </span>
              </>
            ) : isSubmitting ? (
              <>
                <Loader2 className="animate-spin" />
                <span>Registering...</span>
              </>
            ) : (
              "Register as Learner"
            )}
          </Button>
        </form>

        {/* Security Information */}

        <div className="flex items-start gap-2 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3.5 py-2.5 text-xs text-[#5B21B6]">
          <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-[#6D28D9]" />

          <span>
            This form is for Learner accounts only.
            Super Admin public registration remains disabled.
          </span>
        </div>

        {/* Login Link */}

        <p className="text-center text-xs text-[#64748B]">
          Already have an account?{" "}

          <Link
            to={loginUrl}
            className="font-semibold text-[#6D28D9] hover:underline"
          >
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}