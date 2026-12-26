import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";

import { SessionLoadingScreen } from "@/components/ProtectedRoute";
import { BrandLogo } from "@/components/BrandLogo";
import { DemoCredentialsPanel } from "@/components/auth/DemoCredentialsPanel";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  getConfiguredDemoCredentials,
  type DemoCredentialsConfig,
} from "@/config/demo-credentials";
import { useAuth } from "@/context/useAuth";
import { ApiError } from "@/lib/api";
import { cn } from "@/lib/utils";

interface LocationState {
  from?: {
    pathname?: string;
  };
  signingOut?: boolean;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validateEmailValue(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) {
    return "Work email is required.";
  }
  if (!EMAIL_PATTERN.test(trimmed)) {
    return "Enter a valid work email address.";
  }
  return null;
}

function validatePasswordValue(value: string): string | null {
  if (!value) {
    return "Password is required.";
  }
  return null;
}

interface LoginPageProps {
  demoCredentialsOverride?: DemoCredentialsConfig;
}

/** Vertex-inspired clean white Super Admin sign-in card over #F8FAFC surface. */
export function LoginPage({ demoCredentialsOverride }: LoginPageProps = {}) {
  const {
    isAuthenticated,
    isInitializing,
    portalRole,
    sessionNotice,
    login,
    loginLearner,
    clearSessionNotice,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loginRole, setLoginRole] = useState<"super_admin" | "learner">(() => {
    const params = new URLSearchParams(location.search);
    const next = params.get("next") || "";
    const stateFrom = (location.state as LocationState | null)?.from?.pathname || "";
    return next.startsWith("/learn") || stateFrom.startsWith("/learn")
      ? "learner"
      : "super_admin";
  });
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [demoLoadingRole, setDemoLoadingRole] = useState<
    "super_admin" | "learner" | "employee" | null
  >(null);

  const locationState = location.state as LocationState | null;
  const searchParams = new URLSearchParams(location.search);
  const nextParam = searchParams.get("next");
  const safeNext =
    nextParam && nextParam.startsWith("/") && !nextParam.startsWith("//")
      ? nextParam
      : null;
  const fromPath = locationState?.from?.pathname || safeNext || undefined;
  const learnerRedirectTo =
    fromPath &&
    (fromPath.startsWith("/learn") || fromPath === "/team/register")
      ? fromPath
      : "/learn";

  const redirectTo =
    portalRole === "learner"
      ? learnerRedirectTo
      : portalRole === "instructor"
        ? fromPath && fromPath.startsWith("/instructor")
          ? fromPath
          : "/instructor"
        : fromPath &&
            !fromPath.startsWith("/learn") &&
            !fromPath.startsWith("/instructor")
          ? fromPath
          : "/";

  if (!isInitializing && isAuthenticated) {
    if (locationState?.signingOut) {
      return <SessionLoadingScreen />;
    }
    return <Navigate to={redirectTo} replace />;
  }

  const handleEmailChange = (nextValue: string) => {
    setEmail(nextValue);
    if (emailError) {
      setEmailError(validateEmailValue(nextValue));
    }
    if (submitError) {
      setSubmitError(null);
    }
  };

  const handlePasswordChange = (nextValue: string) => {
    setPassword(nextValue);
    if (passwordError) {
      setPasswordError(validatePasswordValue(nextValue));
    }
    if (submitError) {
      setSubmitError(null);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    clearSessionNotice();

    const nextEmailError = validateEmailValue(email);
    const nextPasswordError = validatePasswordValue(password);
    setEmailError(nextEmailError);
    setPasswordError(nextPasswordError);

    if (nextEmailError || nextPasswordError) {
      return;
    }

    setIsSubmitting(true);
    try {
      if (loginRole === "learner") {
        await loginLearner(email.trim(), password);
        navigate(learnerRedirectTo, { replace: true });
      } else {
          await login(email.trim(), password);
          navigate("/", { replace: true });
    }

    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else if (err instanceof Error) {
        setSubmitError(err.message);
      } else {
        setSubmitError("Unable to complete sign in. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeBanner = submitError || sessionNotice;
  const demoConfig = demoCredentialsOverride ?? getConfiguredDemoCredentials();

  const handleDemoLogin = async (
    role: "super_admin" | "learner",
    demoEmail: string,
    demoPassword: string
  ) => {
    setEmailError(null);
    setPasswordError(null);
    setSubmitError(null);
    clearSessionNotice();
    setIsSubmitting(true);
    setDemoLoadingRole(role);
    try {
      if (role === "learner") {
        await loginLearner(demoEmail.trim(), demoPassword);
        navigate(learnerRedirectTo, { replace: true });
      } else {
        await login(demoEmail.trim(), demoPassword);
        navigate("/", { replace: true });
      }
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitError(err.message);
      } else if (err instanceof Error) {
        setSubmitError(err.message);
      } else {
        setSubmitError("Unable to complete sign in. Please try again.");
      }
    } finally {
      setIsSubmitting(false);
      setDemoLoadingRole(null);
    }
  };

  const handleMissingDemoConfig = (role: "super_admin" | "learner" | "employee") => {
    clearSessionNotice();
    setSubmitError(
      role === "learner"
        ? "Demo Learner account is not configured in this environment."
        : role === "employee"
          ? "Demo Employee account is not configured in this environment."
          : "Demo Super Admin account is not configured in this environment."
    );
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#171717]">
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <Link to="/welcome" className="shrink-0">
            <BrandLogo tone="light" />
          </Link>
          <div className="flex items-center gap-2.5">
            <Link
              to="/welcome"
              className={cn(
                buttonVariants({ variant: "outline", size: "xs" }),
                "hidden sm:inline-flex"
              )}
            >
              <ArrowLeft className="text-[#6D28D9]" />
              <span>Public Home</span>
            </Link>
            <Badge
              variant="outline"
              className="border-[#E2E8F0] text-[#64748B]"
            >
              <Lock className="text-[#6D28D9]" />
              <span className="hidden sm:inline">Restricted Control Plane</span>
              <span className="sm:hidden">Restricted</span>
            </Badge>
          </div>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md space-y-5">
          <div className="w-full rounded-xl border border-[#E2E8F0] bg-white p-7 shadow-sm space-y-6">
            <div className="space-y-2 text-center">
              <div className="mx-auto flex size-11 items-center justify-center rounded-lg bg-[#6D28D9] text-white shadow-xs">
                <ShieldCheck className="size-6" />
              </div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#171717]">
                Sign in to HRX LMS
              </h1>
               <p className="text-xs text-[#64748B]">
  {loginRole === "learner"
    ? "Sign in with your Learner account"
    : "Authorized Super Administrators only · Enter provisioned console credentials"}
</p>
            </div>
                                  <div className="grid grid-cols-2 gap-2">
  <Button
    type="button"
    variant={loginRole === "super_admin" ? "default" : "outline"}
    onClick={() => setLoginRole("super_admin")}
    disabled={isSubmitting}
  >
    Super Admin
  </Button>

  <Button
    type="button"
    variant={loginRole === "learner" ? "default" : "outline"}
    onClick={() => setLoginRole("learner")}
    disabled={isSubmitting}
  >
    Learner
  </Button>
</div>
            <form
              onSubmit={(e) => void handleSubmit(e)}
              noValidate
              className="space-y-4"
            >
              {activeBanner && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-[#DC2626]"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0 text-[#DC2626]" />
                  <span>{activeBanner}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label
                  htmlFor="email"
                  className="text-xs font-semibold text-[#171717]"
                >
                  Work Email
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  placeholder={
  loginRole === "learner"
    ? "learner@example.com"
    : "superadmin@company.com"
}
                  value={email}
                  onChange={(e) => handleEmailChange(e.target.value)}
                  onBlur={() => {
                    if (email.trim()) {
                      setEmailError(validateEmailValue(email));
                    }
                  }}
                  aria-invalid={Boolean(emailError)}
                  aria-describedby={emailError ? "email-error" : undefined}
                  disabled={isSubmitting}
                  required
                />
                {emailError && (
                  <p
                    id="email-error"
                    className="text-xs font-medium text-[#DC2626]"
                  >
                    {emailError}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="password"
                  className="text-xs font-semibold text-[#171717]"
                >
                  Password
                </Label>
                <div className="relative">
                  <Input
                    id="password"
                    name="password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(e) => handlePasswordChange(e.target.value)}
                    aria-invalid={Boolean(passwordError)}
                    aria-describedby={
                      passwordError ? "password-error" : undefined
                    }
                    disabled={isSubmitting}
                    className="pr-10"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-[#64748B] transition-colors hover:text-[#171717]"
                    aria-label={
                      showPassword ? "Hide password" : "Show password"
                    }
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
                {passwordError && (
                  <p
                    id="password-error"
                    className="text-xs font-medium text-[#DC2626]"
                  >
                    {passwordError}
                  </p>
                )}
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="animate-spin" />
                    Signing in...
                  </>
                ) : (
                  "Sign In to Portal"
                )}
              </Button>
            </form>

            <div className="flex items-start justify-center gap-2 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3.5 py-2.5 text-xs text-[#5B21B6]">
              <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-[#6D28D9]" />
              <span>
                Super Admin public registration is disabled. Provisioning is
                CLI-only.
              </span>
            </div>

            <p className="text-center text-xs text-[#64748B]">
              New learner?{" "}
              <Link
                to={
                  safeNext
                    ? `/learn/register?next=${encodeURIComponent(safeNext)}`
                    : "/learn/register"
                }
                className="font-semibold text-[#6D28D9] hover:underline"
              >
                Register as Learner
              </Link>
            </p>
          </div>

          <DemoCredentialsPanel
            config={demoConfig}
            isSubmitting={isSubmitting}
            loadingRole={demoLoadingRole}
            onLoginAsSuperAdmin={(demoEmail, demoPassword) =>
              void handleDemoLogin("super_admin", demoEmail, demoPassword)
            }
            onLoginAsLearner={(demoEmail, demoPassword) =>
              void handleDemoLogin("learner", demoEmail, demoPassword)
            }
            onMissingConfig={handleMissingDemoConfig}
          />

          <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-center shadow-2xs">
            <p className="mb-2 text-xs font-medium text-[#64748B]">
              Enterprise Employee Demo Session (HRX Technologies)
            </p>
            <Button
              type="button"
              variant="outline"
              disabled={isSubmitting}
              onClick={() =>
                void handleDemoLogin("learner", "demo.employee@hrxlms.com", "Employee@123")
              }
              className="w-full border-[#6D28D9]/40 text-[#6D28D9] hover:bg-[#F5F3FF]"
            >
              Demo Employee
            </Button>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-[#64748B]">
            <span>Super Admin Scope</span>
            <span aria-hidden="true" className="text-[#6D28D9]">
              •
            </span>
            <span>Rotating JWT Tokens</span>
            <span aria-hidden="true" className="text-[#6D28D9]">
              •
            </span>
            <span>Server-Side Revocation</span>
          </div>
        </div>
      </main>
    </div>
  );
}