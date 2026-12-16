import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  ShieldAlert,
} from "lucide-react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/useAuth";
import { ApiError } from "@/lib/api";

interface LocationState {
  from?: {
    pathname?: string;
  };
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

export function LoginPage() {
  const {
    isAuthenticated,
    isInitializing,
    sessionNotice,
    login,
    clearSessionNotice,
  } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const redirectTo =
    (location.state as LocationState | null)?.from?.pathname || "/";

  if (!isInitializing && isAuthenticated) {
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
      await login(email.trim(), password);
      navigate(redirectTo, { replace: true });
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

  return (
    <div className="enterprise-grid flex min-h-screen flex-col bg-background text-foreground">
      {/* Top Enterprise Header */}
      <header className="border-b border-border bg-card/95 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
          <BrandLogo tone="light" />
          <Badge variant="secondary" className="border border-border">
            <Lock className="text-teal" />
            <span className="hidden sm:inline">Restricted Control Plane</span>
            <span className="sm:hidden">Restricted</span>
          </Badge>
        </div>
      </header>

      {/* Centered Enterprise Auth Surface */}
      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6 sm:py-14">
        <div className="w-full max-w-[440px] space-y-6">
          <div className="space-y-2 text-center">
            <p className="text-[11px] font-semibold tracking-[0.14em] text-teal uppercase">
              Administrative Access
            </p>
            <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground sm:text-3xl">
              Sign in to HRX LMS
            </h1>
            <p className="text-sm text-muted-foreground">
              Enter your provisioned Super Administrator credentials to unlock
              the platform console.
            </p>
          </div>

          <Card className="gap-0 overflow-hidden border-border bg-card py-0 shadow-[0_10px_28px_-12px_rgba(20,36,58,0.12)]">
            <div aria-hidden="true" className="h-1 w-full bg-teal" />

            <CardHeader className="space-y-1.5 border-b border-border bg-background/60 px-6 py-4 sm:px-7">
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="text-sm font-semibold tracking-tight text-foreground">
                  Super Admin Sign In
                </CardTitle>
                <Badge variant="teal">JWT Auth</Badge>
              </div>
              <CardDescription className="text-xs text-muted-foreground">
                Single-tenant administrative boundary · No public signup
              </CardDescription>
            </CardHeader>

            <form onSubmit={(e) => void handleSubmit(e)} noValidate>
              <CardContent className="space-y-5 px-6 py-6 sm:px-7">
                {activeBanner && (
                  <div
                    role="alert"
                    className="flex items-start gap-2.5 rounded-lg border border-error/30 bg-error-muted px-3.5 py-3 text-sm text-error-foreground"
                  >
                    <AlertCircle className="mt-0.5 size-4 shrink-0 text-error" />
                    <span>{activeBanner}</span>
                  </div>
                )}

                <div className="space-y-2">
                  <Label
                    htmlFor="email"
                    className="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
                  >
                    Work Email
                  </Label>
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    autoComplete="email"
                    placeholder="superadmin@company.com"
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
                    className="h-10"
                    required
                  />
                  {emailError && (
                    <p
                      id="email-error"
                      className="text-xs font-medium text-error"
                    >
                      {emailError}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="password"
                    className="text-xs font-semibold tracking-wider text-muted-foreground uppercase"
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
                      className="h-10 pr-10"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground"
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
                      className="text-xs font-medium text-error"
                    >
                      {passwordError}
                    </p>
                  )}
                </div>
              </CardContent>

              <CardFooter className="flex flex-col gap-3.5 border-t border-border bg-background/70 px-6 py-5 sm:px-7">
                <Button
                  type="submit"
                  size="lg"
                  className="h-10 w-full font-medium"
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

                <div className="flex items-start justify-center gap-2 text-center text-xs text-muted-foreground">
                  <ShieldAlert className="mt-0.5 size-3.5 shrink-0 text-teal" />
                  <span>
                    Public registration is disabled. Access is provisioned via
                    secure CLI.
                  </span>
                </div>
              </CardFooter>
            </form>
          </Card>

          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-[11px] font-medium text-muted-foreground">
            <span>Single Super Admin Scope</span>
            <span aria-hidden="true" className="text-teal">
              •
            </span>
            <span>Rotating JWT Tokens</span>
            <span aria-hidden="true" className="text-teal">
              •
            </span>
            <span>Server-Side Revocation</span>
          </div>
        </div>
      </main>
    </div>
  );
}
