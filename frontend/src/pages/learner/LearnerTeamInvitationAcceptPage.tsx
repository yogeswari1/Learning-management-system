import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Clock3,
  Loader2,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import { useAuth } from "@/context/useAuth";
import {
  acceptInvitation,
  declineInvitation,
  fetchPublicInvitationInfo,
  type PublicInvitationInfo,
} from "@/lib/team-plan-api";

export function LearnerTeamInvitationAcceptPage() {
  const { token = "" } = useParams();
  const navigate = useNavigate();
  const { isAuthenticated, isInitializing, user, portalRole } = useAuth();

  const [info, setInfo] = useState<PublicInvitationInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState<"accept" | "decline" | null>(null);
  const [error, setError] = useState("");
  const [resultMessage, setResultMessage] = useState("");

  useEffect(() => {
    let active = true;
    if (!token) {
      setError("Invalid invitation link.");
      setLoading(false);
      return;
    }

    setLoading(true);
    setError("");
    fetchPublicInvitationInfo(token)
      .then((data) => {
        if (active) setInfo(data);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Invitation link is invalid.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [token, isAuthenticated]);

  const returnPath = `/learn/team-invitations/accept/${encodeURIComponent(token)}`;
  const loginUrl = `/login?next=${encodeURIComponent(returnPath)}`;
  const registerUrl = `/learn/register?next=${encodeURIComponent(returnPath)}`;

  async function handleAccept() {
    setActing("accept");
    setError("");
    try {
      const res = await acceptInvitation(token);
      setResultMessage(res.detail);
      setInfo((prev) => (prev ? { ...prev, status: "accepted" } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to accept invitation.");
    } finally {
      setActing(null);
    }
  }

  async function handleDecline() {
    setActing("decline");
    setError("");
    try {
      const res = await declineInvitation(token);
      setResultMessage(res.detail);
      setInfo((prev) => (prev ? { ...prev, status: "declined" } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to decline invitation.");
    } finally {
      setActing(null);
    }
  }

  if (loading || isInitializing) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center p-6">
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm text-slate-600 shadow-sm">
          <Loader2 className="h-4 w-4 animate-spin text-violet-700" />
          Loading invitation details...
        </div>
      </div>
    );
  }

  return (
    <main className="mx-auto flex min-h-[70vh] max-w-xl items-center justify-center px-4 py-12">
      <div className="w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
          <Building2 className="h-7 w-7" />
        </div>

        <h1 className="mt-5 text-center text-2xl font-extrabold text-slate-900">
          Team Plan Invitation
        </h1>

        {error && !info && (
          <div className="mt-6 rounded-xl border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">
            <AlertCircle className="mx-auto mb-2 h-6 w-6" />
            <p>{error}</p>
            <Link
              to="/welcome"
              className="mt-4 inline-block font-semibold text-violet-700 underline"
            >
              Go to HRX Home
            </Link>
          </div>
        )}

        {info && (
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl bg-[#F7F5FA] p-5 text-sm">
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-slate-500">Organization</span>
                <span className="font-bold text-slate-900">{info.organization_name}</span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-slate-500">Role</span>
                <span className="font-semibold text-violet-700">{info.role_display}</span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-slate-500">Invited email</span>
                <span className="font-medium text-slate-800">{info.masked_email}</span>
              </div>
              <div className="flex justify-between gap-3 py-1.5">
                <span className="text-slate-500">Expires on</span>
                <span className="font-medium text-slate-800">
                  {new Date(info.expires_at).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </span>
              </div>
            </div>

            {resultMessage && (
              <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-700">
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                <span>{resultMessage}</span>
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {info.status === "accepted" ? (
              <div className="space-y-4 text-center">
                <div className="inline-flex items-center gap-2 rounded-full bg-emerald-50 px-4 py-1.5 text-sm font-semibold text-emerald-700">
                  <ShieldCheck className="h-4 w-4" />
                  Invitation accepted
                </div>
                <div>
                  <button
                    type="button"
                    onClick={() => navigate("/learn/team-plan")}
                    className="rounded-xl bg-violet-700 px-6 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
                  >
                    Go to My Team Plan
                  </button>
                </div>
              </div>
            ) : info.status === "expired" || info.is_expired ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-800">
                <Clock3 className="mx-auto mb-1.5 h-5 w-5" />
                This invitation has expired. Ask your organization admin to resend a new link.
              </div>
            ) : info.status === "cancelled" || info.status === "declined" ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-sm text-slate-700">
                <XCircle className="mx-auto mb-1.5 h-5 w-5" />
                This invitation is {info.status} and can no longer be used.
              </div>
            ) : !isAuthenticated ? (
              <div className="space-y-3 text-center">
                <p className="text-sm text-slate-600">
                  Sign in or create a learner account using your invited email address to accept this invitation.
                </p>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Link
                    to={loginUrl}
                    state={{ from: { pathname: returnPath } }}
                    className="rounded-xl bg-violet-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-violet-800"
                  >
                    Sign in to accept
                  </Link>
                  <Link
                    to={registerUrl}
                    className="rounded-xl border border-violet-300 px-4 py-2.5 text-sm font-semibold text-violet-700 hover:bg-violet-50"
                  >
                    Create learner account
                  </Link>
                </div>
              </div>
            ) : portalRole !== "learner" ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-center text-sm text-amber-800">
                You are currently signed in as a non-learner account ({user?.email}). Please sign out and sign in with your invited learner account.
              </div>
            ) : info.email_matches === false ? (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-center text-sm text-red-700">
                You are signed in as <strong>{user?.email}</strong>, which does not match the invited email address ({info.masked_email}). Please switch accounts to accept.
              </div>
            ) : (
              <div className="flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  disabled={acting !== null}
                  onClick={() => void handleAccept()}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-violet-700 px-5 py-3 text-sm font-semibold text-white hover:bg-violet-800 disabled:opacity-50"
                >
                  {acting === "accept" && <Loader2 className="h-4 w-4 animate-spin" />}
                  Accept invitation
                </button>
                <button
                  type="button"
                  disabled={acting !== null}
                  onClick={() => void handleDecline()}
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 px-5 py-3 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  {acting === "decline" && <Loader2 className="h-4 w-4 animate-spin" />}
                  Decline
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
