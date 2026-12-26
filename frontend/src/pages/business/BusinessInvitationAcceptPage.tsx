import { useEffect, useState, type FormEvent } from "react";
import { Building2, CheckCircle2, Loader2, ShieldAlert } from "lucide-react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";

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
import { acceptInvitation, previewInvitation } from "@/lib/business-api";
import { cn } from "@/lib/utils";

export function BusinessInvitationAcceptPage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { isAuthenticated, user } = useBusinessAuth();

  const [token, setToken] = useState(searchParams.get("token") ?? "");
  const [preview, setPreview] = useState<{
    organization_name: string;
    email: string;
    role: string;
    department_name: string;
    team_name: string;
    status: string;
  } | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    const initial = searchParams.get("token");
    if (!initial) return;
    setLoadingPreview(true);
    previewInvitation(initial)
      .then((data) => {
        setPreview(data);
        setError(null);
      })
      .catch((err) => {
        setError(err instanceof Error ? err.message : "Invalid invitation token.");
      })
      .finally(() => setLoadingPreview(false));
  }, [searchParams]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    if (!token.trim()) return;
    setLoadingPreview(true);
    setError(null);
    try {
      const data = await previewInvitation(token.trim());
      setPreview(data);
    } catch (err) {
      setPreview(null);
      setError(err instanceof Error ? err.message : "Invitation not found.");
    } finally {
      setLoadingPreview(false);
    }
  };

  const handleAccept = async () => {
    if (!token.trim()) return;
    setAccepting(true);
    setError(null);
    try {
      const res = await acceptInvitation(token.trim());
      setSuccess(`Welcome to ${res.organization.name}! Redirecting to your Business Dashboard...`);
      setTimeout(() => navigate("/business/dashboard"), 1200);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to accept invitation.");
    } finally {
      setAccepting(false);
    }
  };

  return (
    <div className="mx-auto max-w-lg px-4 py-12">
      <Card className="border-[#E2E8F0] bg-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Building2 className="size-5 text-[#6D28D9]" />
            <span>Accept Organization Invitation</span>
          </CardTitle>
          <CardDescription>
            Join your company&apos;s HRX Business workspace using your invitation token.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={(e) => void handleLookup(e)} className="flex gap-2">
            <div className="flex-1 space-y-1">
              <Label htmlFor="invite-token" className="sr-only">
                Invitation Token
              </Label>
              <Input
                id="invite-token"
                value={token}
                onChange={(e) => setToken(e.target.value)}
                placeholder="Paste invitation UUID token..."
                required
              />
            </div>
            <Button type="submit" variant="outline" size="sm" disabled={loadingPreview}>
              {loadingPreview ? <Loader2 className="animate-spin" /> : "Verify"}
            </Button>
          </form>

          {error && (
            <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700">
              <ShieldAlert className="mt-0.5 size-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {success && (
            <div className="flex items-start gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-xs text-[#16A34A]">
              <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
              <span>{success}</span>
            </div>
          )}

          {preview && (
            <div className="space-y-3 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF]/50 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#171717]">
                  {preview.organization_name}
                </span>
                <Badge variant="brand" className="uppercase">
                  {preview.role.replace("_", " ")}
                </Badge>
              </div>
              <p className="text-[#64748B]">
                Invited Email: <strong className="text-[#171717]">{preview.email}</strong>
              </p>
              {(preview.department_name || preview.team_name) && (
                <p className="text-[#64748B]">
                  Placement: {preview.department_name || "No Dept"} /{" "}
                  {preview.team_name || "No Team"}
                </p>
              )}
              <p className="text-[#64748B]">
                Status: <strong className="capitalize">{preview.status}</strong>
              </p>

              {!isAuthenticated ? (
                <div className="space-y-2 pt-2">
                  <p className="text-amber-700">
                    Sign in with <strong>{preview.email}</strong> to accept this invitation.
                  </p>
                  <div className="flex gap-2">
                    <Link to="/business/sign-in" className={cn(buttonVariants({ size: "sm" }))}>
                      Business Sign In
                    </Link>
                    <Link
                      to="/business/get-started"
                      className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                    >
                      Get Started
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="space-y-2 pt-2">
                  <p className="text-[#64748B]">
                    Signed in as <strong className="text-[#171717]">{user?.email}</strong>
                  </p>
                  <Button
                    type="button"
                    size="sm"
                    disabled={accepting || preview.status !== "pending"}
                    onClick={() => void handleAccept()}
                  >
                    {accepting && <Loader2 className="animate-spin" />}
                    <span>Accept & Join Workspace</span>
                  </Button>
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
