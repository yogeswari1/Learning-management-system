import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  Building2,
  CheckCircle2,
  Loader2,
  Lock,
  Mail,
} from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useBusinessAuth } from "@/context/useBusinessAuth";
import { cn } from "@/lib/utils";

export function BusinessSignInPage() {
  const { isAuthenticated, isInitializing, canManage, signIn, sessionNotice } =
    useBusinessAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isInitializing && isAuthenticated) {
    return (
      <Navigate
        to={canManage ? "/business/dashboard" : "/business/dashboard/my-learning"}
        replace
      />
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) {
      setErrorMsg("Business email and password are required.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await signIn(email.trim(), password);
      navigate(
        result.canManage
          ? "/business/dashboard"
          : "/business/dashboard/my-learning",
        { replace: true }
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to sign in to HRX Business."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8FAFC] py-14 text-[#171717] sm:py-20">
      <div className="mx-auto grid max-w-5xl items-center gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
        {/* Left Enterprise Info */}
        <div className="space-y-5 lg:col-span-6">
          <Badge variant="brand">HRX Business · Organization Sign In</Badge>
          <h1 className="text-3xl font-extrabold tracking-tight text-[#171717] sm:text-4xl">
            Sign in to your organization workspace
          </h1>
          <p className="text-sm leading-relaxed text-[#64748B]">
            Access your company&apos;s isolated HRX Business dashboard to manage employees, assign courses and learning paths, and track organization-wide skill growth.
          </p>
          <div className="space-y-2.5 pt-1 text-xs text-[#334155]">
            {[
              "Dedicated Business-scoped authentication & session isolation",
              "Organization Admin, Team Manager, and Employee access",
              "Real-time analytics, learning paths, and CSV reporting",
            ].map((item) => (
              <div key={item} className="flex items-center gap-2">
                <CheckCircle2 className="size-4 shrink-0 text-[#6D28D9]" />
                <span>{item}</span>
              </div>
            ))}
          </div>
          <div className="pt-2 text-xs text-[#64748B]">
            New to HRX Business?{" "}
            <Link
              to="/business/get-started"
              className="font-semibold text-[#6D28D9] hover:underline"
            >
              Get Started / Request a Demo
            </Link>
          </div>
        </div>

        {/* Right Sign In Card */}
        <Card className="border-[#E2E8F0] bg-white shadow-lg lg:col-span-6">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <Building2 className="size-5 text-[#6D28D9]" />
              <span>HRX Business Sign In</span>
            </CardTitle>
            <CardDescription>
              Enter your authorized organization email and password.
            </CardDescription>
          </CardHeader>

          <form onSubmit={(e) => void handleSubmit(e)}>
            <CardContent className="space-y-4">
              {sessionNotice && (
                <div
                  role="status"
                  className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800"
                >
                  {sessionNotice}
                </div>
              )}

              {errorMsg && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                >
                  <AlertCircle className="mt-0.5 size-4 shrink-0" />
                  <span>{errorMsg}</span>
                </div>
              )}

              <div className="space-y-1.5">
                <Label htmlFor="biz-login-email">Business Email</Label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
                  <Input
                    id="biz-login-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="admin@company.com"
                    className="pl-9"
                    required
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="biz-login-password">Password</Label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
                  <Input
                    id="biz-login-password"
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter your password"
                    className="pl-9"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="sm"
                disabled={submitting}
                className="w-full"
              >
                {submitting ? (
                  <Loader2 className="animate-spin" />
                ) : (
                  <ArrowRight className="size-4" />
                )}
                <span>Sign In to Business Dashboard</span>
              </Button>

              <div className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
                <Link
                  to="/business/invitations/accept"
                  className="font-medium text-[#6D28D9] hover:underline"
                >
                  Have an invite token?
                </Link>
                <Link
                  to="/business/get-started"
                  className={cn(
                    buttonVariants({ variant: "ghost", size: "xs" })
                  )}
                >
                  Request Onboarding
                </Link>
              </div>
            </CardContent>
          </form>
        </Card>
      </div>
    </div>
  );
}
