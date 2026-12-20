import { useEffect, useState, type FormEvent } from "react";
import {
  AlertCircle,
  ArrowRight,
  BarChart3,
  BookOpen,
  CheckCircle2,
  Clock,
  FileVideo,
  GraduationCap,
  Loader2,
  MessageSquare,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/useAuth";
import { ApiError } from "@/lib/api";
import {
  fetchLearnerInstructorOnboarding,
  submitInstructorApplication,
  type LearnerOnboardingState,
} from "@/lib/instructors-api";

const BENEFITS = [
  {
    icon: BookOpen,
    title: "Structured Course Creation",
    detail:
      "Design multi-section courses with rich descriptions, learning outcomes, and clear skill tracks.",
  },
  {
    icon: FileVideo,
    title: "Video & Document Teaching",
    detail:
      "Combine HD video lessons, lecture notes, downloadable workbooks, and starter code templates.",
  },
  {
    icon: MessageSquare,
    title: "Active Student Engagement",
    detail:
      "Answer Q&A questions, publish cohort announcements, and evaluate graded assignments.",
  },
  {
    icon: BarChart3,
    title: "Actionable Learning Analytics",
    detail:
      "Track real student enrollments, completion rates, ratings, and transparent revenue metrics.",
  },
] as const;

export function TeachWithHrxPage() {
  const { user, switchPortal, refreshUserProfile } = useAuth();
  const navigate = useNavigate();

  const [state, setState] = useState<LearnerOnboardingState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [email, setEmail] = useState(user?.email ?? "");
  const [professionalExperience, setProfessionalExperience] = useState("");
  const [areaOfExpertise, setAreaOfExpertise] = useState("");
  const [teachingExperience, setTeachingExperience] = useState("");
  const [biography, setBiography] = useState("");
  const [portfolioUrl, setPortfolioUrl] = useState("");
  const [profilePhotoName, setProfilePhotoName] = useState("");
  const [resumeFileName, setResumeFileName] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitSuccess, setSubmitSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchLearnerInstructorOnboarding()
      .then((res) => {
        if (active) {
          setState(res);
          setLoadError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(
            err instanceof Error
              ? err.message
              : "Unable to load instructor onboarding status."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleOpenInstructorPortal = async () => {
    setSwitching(true);
    setSubmitError(null);
    try {
      await switchPortal("instructor");
      navigate("/instructor");
    } catch (err) {
      setSubmitError(
        err instanceof Error ? err.message : "Unable to switch to Instructor Portal."
      );
    } finally {
      setSwitching(false);
    }
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setSubmitSuccess(null);

    if (fullName.trim().length < 2) {
      setSubmitError("Full name is required.");
      return;
    }
    if (!areaOfExpertise.trim() || !professionalExperience.trim() || !teachingExperience.trim()) {
      setSubmitError(
        "Please complete Area of Expertise, Professional Experience, and Teaching Experience."
      );
      return;
    }
    if (biography.trim().length < 20) {
      setSubmitError("Short biography must be at least 20 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await submitInstructorApplication({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        area_of_expertise: areaOfExpertise.trim(),
        professional_experience: professionalExperience.trim(),
        teaching_experience: teachingExperience.trim(),
        biography: biography.trim(),
        portfolio_url: portfolioUrl.trim(),
        profile_photo_name: profilePhotoName,
        resume_file_name: resumeFileName,
      });
      setState((prev) => ({
        is_instructor: res.is_instructor,
        instructor_status: res.instructor_status,
        can_publish_directly: prev?.can_publish_directly ?? false,
        application: res.application,
        profile: prev?.profile ?? null,
      }));
      setSubmitSuccess(
        "Your instructor application has been submitted and is pending Super Admin review."
      );
      await refreshUserProfile().catch(() => null);
    } catch (err) {
      setSubmitError(
        err instanceof ApiError || err instanceof Error
          ? err.message
          : "Failed to submit instructor application."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const statusValue =
    state?.instructor_status ?? user?.instructor_status ?? "none";
  const isApproved = Boolean(state?.is_instructor || user?.is_instructor);
  const isPending = statusValue === "pending";
  const isRejected = statusValue === "rejected";
  const isSuspended = statusValue === "suspended" || statusValue === "deactivated";

  return (
    <div className="space-y-6">
      {/* Hero Onboarding Header */}
      <section className="rounded-2xl border border-[#DDD6FE] bg-gradient-to-br from-[#F5F3FF] via-white to-white p-6 sm:p-8">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <Badge variant="brand">
              <Sparkles className="size-3" />
              <span>Teach on HRX · Instructor Program</span>
            </Badge>
            <h1 className="text-2xl font-extrabold tracking-tight text-[#171717] sm:text-3xl">
              Share Your Knowledge. Inspire Growth.
            </h1>
            <p className="text-sm leading-relaxed text-[#64748B]">
              Become an HRX Instructor and help learners develop real-world skills
              through structured, engaging learning experiences.
            </p>
          </div>

          {isApproved && (
            <Button
              type="button"
              size="lg"
              disabled={switching}
              onClick={() => void handleOpenInstructorPortal()}
            >
              {switching ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <GraduationCap className="size-4" />
              )}
              <span>
                {switching
                  ? "Opening Instructor Portal..."
                  : "Switch to Instructor Dashboard"}
              </span>
              <ArrowRight className="size-4" />
            </Button>
          )}
        </div>
      </section>

      {/* Benefits Grid */}
      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {BENEFITS.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title} className="border-[#E2E8F0] bg-white">
              <CardContent className="space-y-2.5 p-4">
                <div className="flex size-9 items-center justify-center rounded-lg bg-[#F5F3FF] text-[#6D28D9]">
                  <Icon className="size-4" />
                </div>
                <h2 className="text-sm font-bold text-[#171717]">{item.title}</h2>
                <p className="text-xs leading-relaxed text-[#64748B]">
                  {item.detail}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </section>

      {loadError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{loadError}</span>
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700"
        >
          <AlertCircle className="mt-0.5 size-4 shrink-0" />
          <span>{submitError}</span>
        </div>
      )}

      {submitSuccess && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
          <span>{submitSuccess}</span>
        </div>
      )}

      {/* Status Banners */}
      {!loading && isApproved && (
        <Card className="border-emerald-200 bg-emerald-50/70">
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-emerald-700" />
              <div>
                <h2 className="text-sm font-bold text-emerald-950">
                  Your Instructor Profile is Approved
                </h2>
                <p className="mt-0.5 text-xs text-emerald-800">
                  Switch seamlessly between Learner and Instructor workspaces using
                  your active account session—no additional sign-in required.
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              disabled={switching}
              onClick={() => void handleOpenInstructorPortal()}
            >
              <span>Open Instructor Portal</span>
              <ArrowRight className="size-4" />
            </Button>
          </CardContent>
        </Card>
      )}

      {!loading && isPending && state?.application && (
        <Card className="border-amber-200 bg-amber-50/80">
          <CardContent className="flex items-start gap-3 p-5">
            <Clock className="mt-0.5 size-5 shrink-0 text-amber-700" />
            <div className="space-y-1 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold text-amber-950">
                  Application Status: Pending Super Admin Review
                </span>
                <Badge variant="warning">Pending</Badge>
              </div>
              <p className="text-amber-900">
                Expertise: <strong>{state.application.area_of_expertise}</strong> ·
                Submitted as {state.application.email}. Duplicate pending
                applications are automatically prevented while under review.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {!loading && isRejected && state?.application && (
        <Card className="border-red-200 bg-red-50/80">
          <CardContent className="flex items-start gap-3 p-5">
            <XCircle className="mt-0.5 size-5 shrink-0 text-red-700" />
            <div className="space-y-1 text-xs text-red-900">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-bold">
                  Previous Application Was Not Approved
                </span>
                <Badge variant="destructive">Rejected</Badge>
              </div>
              <p>
                <strong>Reviewer Feedback:</strong>{" "}
                {state.application.rejection_reason || "No notes provided."}
              </p>
              <p className="text-red-800">
                You may update your experience details below and resubmit for review.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {!loading && isSuspended && (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="p-5 text-xs text-red-800">
            <p className="font-bold capitalize">
              Instructor Profile Status: {statusValue}
            </p>
            <p className="mt-1">
              Instructor tools are temporarily unavailable while your instructor
              profile is {statusValue}. Please contact a Super Admin.
            </p>
          </CardContent>
        </Card>
      )}

      {/* Application Form (hidden when already approved or pending) */}
      {!loading && !loadError && !isApproved && !isPending && !isSuspended && (
        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader className="border-b border-[#E2E8F0]">
            <CardTitle className="text-base font-bold text-[#171717]">
              Instructor Onboarding Application
            </CardTitle>
            <CardDescription className="text-xs text-[#64748B]">
              Submitted under your existing HRX account ({user?.email}). Once a
              Super Admin approves your profile, Teach on HRX opens the
              Instructor Dashboard automatically.
            </CardDescription>
          </CardHeader>
          <CardContent className="p-6">
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="inst-full-name">Full Name</Label>
                  <Input
                    id="inst-full-name"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Priya Nair"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inst-email">Account Email</Label>
                  <Input
                    id="inst-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inst-expertise">Area of Expertise</Label>
                  <Input
                    id="inst-expertise"
                    value={areaOfExpertise}
                    onChange={(e) => setAreaOfExpertise(e.target.value)}
                    placeholder="e.g., Full Stack Python & React, AWS Cloud"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inst-prof-exp">Professional Experience</Label>
                  <Input
                    id="inst-prof-exp"
                    value={professionalExperience}
                    onChange={(e) => setProfessionalExperience(e.target.value)}
                    placeholder="e.g., 7+ years Senior Staff Engineer"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inst-teach-exp">Teaching Experience</Label>
                  <Input
                    id="inst-teach-exp"
                    value={teachingExperience}
                    onChange={(e) => setTeachingExperience(e.target.value)}
                    placeholder="e.g., Corporate workshops & 150+ mentored engineers"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inst-portfolio">Portfolio / LinkedIn URL</Label>
                  <Input
                    id="inst-portfolio"
                    type="url"
                    value={portfolioUrl}
                    onChange={(e) => setPortfolioUrl(e.target.value)}
                    placeholder="https://portfolio.example.com"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inst-photo">Profile Photo (optional)</Label>
                  <Input
                    id="inst-photo"
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      setProfilePhotoName(e.target.files?.[0]?.name ?? "")
                    }
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inst-resume">Resume / Portfolio PDF</Label>
                  <Input
                    id="inst-resume"
                    type="file"
                    accept=".pdf,.doc,.docx"
                    onChange={(e) =>
                      setResumeFileName(e.target.files?.[0]?.name ?? "")
                    }
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="inst-bio">Short Biography</Label>
                <Textarea
                  id="inst-bio"
                  rows={4}
                  value={biography}
                  onChange={(e) => setBiography(e.target.value)}
                  placeholder="Describe your background, the technical topics you plan to teach on HRX, and how learners will benefit..."
                  required
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <Button type="submit" disabled={submitting}>
                  {submitting ? (
                    <>
                      <Loader2 className="size-4 animate-spin" />
                      <span>Submitting Application...</span>
                    </>
                  ) : (
                    <span>Submit Instructor Application</span>
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
