import { useState, type FormEvent } from "react";
import {
  AlertCircle,
  Building2,
  CheckCircle2,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { Link } from "react-router-dom";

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
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { submitBusinessDemoRequest } from "@/lib/business-api";
import { cn } from "@/lib/utils";

export function BusinessGetStartedPage() {
  const [companyName, setCompanyName] = useState("");
  const [fullName, setFullName] = useState("");
  const [workEmail, setWorkEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [companySize, setCompanySize] = useState("50-200");
  const [industry, setIndustry] = useState("Technology & Software");
  const [numberOfEmployees, setNumberOfEmployees] = useState("100");
  const [learningRequirements, setLearningRequirements] = useState("");
  const [message, setMessage] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submittedRecord, setSubmittedRecord] = useState<{
    companyName: string;
    workEmail: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() || !fullName.trim() || !workEmail.trim()) {
      setErrorMsg(
        "Organization Name, Contact Person, and Business Email are required."
      );
      return;
    }
    if (password.length < 8) {
      setErrorMsg("Password must be at least 8 characters long.");
      return;
    }
    if (password !== confirmPassword) {
      setErrorMsg("Password and Confirm Password do not match.");
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const parsedEmployees = Number.parseInt(numberOfEmployees, 10);
      await submitBusinessDemoRequest({
        company_name: companyName.trim(),
        full_name: fullName.trim(),
        work_email: workEmail.trim(),
        phone: phone.trim(),
        company_size: companySize,
        industry: industry.trim(),
        number_of_employees: Number.isFinite(parsedEmployees)
          ? parsedEmployees
          : null,
        learning_requirements: learningRequirements.trim(),
        message: message.trim(),
        password,
        confirm_password: confirmPassword,
      });
      setSubmittedRecord({
        companyName: companyName.trim(),
        workEmail: workEmail.trim(),
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Failed to submit organization onboarding request."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#F8FAFC] py-12 text-[#171717] sm:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 space-y-2 text-center">
          <Badge variant="brand">HRX Business · Get Started</Badge>
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Bring HRX Business to your organization
          </h1>
          <p className="mx-auto max-w-2xl text-sm text-[#64748B]">
            Submit your organization details to schedule a tailored demo and provision your isolated enterprise learning workspace.
          </p>
        </div>

        {submittedRecord ? (
          <Card className="mx-auto max-w-2xl border-green-200 bg-white text-center shadow-md">
            <CardContent className="space-y-4 p-8">
              <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-green-100 text-[#16A34A]">
                <CheckCircle2 className="size-6" />
              </div>
              <h2 className="text-xl font-bold text-[#171717]">
                Business Onboarding Request Received
              </h2>
              <p className="text-sm leading-relaxed text-[#64748B]">
                Thank you! Your onboarding request for{" "}
                <strong className="text-[#171717]">
                  {submittedRecord.companyName}
                </strong>{" "}
                ({submittedRecord.workEmail}) has been submitted with{" "}
                <strong className="text-[#6D28D9]">Pending</strong> status. Once a
                Super Admin approves your request, you can sign in directly at{" "}
                <strong className="text-[#171717]">/business/sign-in</strong>{" "}
                using your Business Email and the password you just created.
              </p>
              <div className="flex flex-wrap justify-center gap-3 pt-2">
                <Link
                  to="/business/courses"
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  Explore Business Catalogue
                </Link>
                <Link
                  to="/business"
                  className={cn(buttonVariants({ size: "sm" }))}
                >
                  Return to HRX Business
                </Link>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-8 lg:grid-cols-12">
            <Card className="border-[#E2E8F0] bg-white lg:col-span-8">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Building2 className="size-5 text-[#6D28D9]" />
                  <span>Organization Onboarding &amp; Demo Request</span>
                </CardTitle>
                <CardDescription>
                  Tell us about your team and learning goals.
                </CardDescription>
              </CardHeader>

              <form onSubmit={(e) => void handleSubmit(e)}>
                <CardContent className="space-y-4">
                  {errorMsg && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
                    >
                      <AlertCircle className="mt-0.5 size-4 shrink-0" />
                      <span>{errorMsg}</span>
                    </div>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="gs-org">Organization Name</Label>
                      <Input
                        id="gs-org"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        placeholder="Acme Corporation"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="gs-contact">Contact Person</Label>
                      <Input
                        id="gs-contact"
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="Alex Rivera"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="gs-email">Business Email</Label>
                      <Input
                        id="gs-email"
                        type="email"
                        value={workEmail}
                        onChange={(e) => setWorkEmail(e.target.value)}
                        placeholder="alex@acmecorp.com"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="gs-phone">Phone Number</Label>
                      <Input
                        id="gs-phone"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+1 555 0140"
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="gs-password">Create Admin Password</Label>
                      <Input
                        id="gs-password"
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Minimum 8 characters"
                        required
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="gs-confirm-password">
                        Confirm Password
                      </Label>
                      <Input
                        id="gs-confirm-password"
                        type="password"
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter your password"
                        required
                      />
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="gs-size">Company Size</Label>
                      <Select
                        id="gs-size"
                        value={companySize}
                        onChange={(e) => setCompanySize(e.target.value)}
                      >
                        <option value="1-50">1 - 50</option>
                        <option value="50-200">50 - 200</option>
                        <option value="200-1000">200 - 1,000</option>
                        <option value="1000+">1,000+</option>
                      </Select>
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="gs-industry">Industry</Label>
                      <Input
                        id="gs-industry"
                        value={industry}
                        onChange={(e) => setIndustry(e.target.value)}
                        placeholder="Technology, Finance..."
                      />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="gs-employees">Number of Employees</Label>
                      <Input
                        id="gs-employees"
                        type="number"
                        min={1}
                        value={numberOfEmployees}
                        onChange={(e) => setNumberOfEmployees(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="gs-reqs">Learning Requirements</Label>
                    <Textarea
                      id="gs-reqs"
                      rows={2}
                      value={learningRequirements}
                      onChange={(e) => setLearningRequirements(e.target.value)}
                      placeholder="e.g. Python upskilling, AI literacy, leadership paths..."
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="gs-msg">Message</Label>
                    <Textarea
                      id="gs-msg"
                      rows={3}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Any timeline or rollout details..."
                    />
                  </div>

                  <Button type="submit" size="sm" disabled={submitting}>
                    {submitting && <Loader2 className="animate-spin" />}
                    <span>Submit Request</span>
                  </Button>
                </CardContent>
              </form>
            </Card>

            <Card className="h-fit border-[#E2E8F0] bg-[#171717] text-white lg:col-span-4">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-base text-white">
                  <ShieldCheck className="size-5 text-[#A78BFA]" />
                  <span>Secure Onboarding</span>
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-xs leading-relaxed text-slate-300">
                <p>
                  Organization Administrator accounts are provisioned exclusively through verified enterprise onboarding or authorized invitations—never via open public sign-up.
                </p>
                <p>
                  Already have an Organization Admin account or invitation token?
                </p>
                <div className="flex flex-col gap-2 pt-1">
                  <Link
                    to="/business/sign-in"
                    className={cn(
                      buttonVariants({ size: "sm" }),
                      "w-full bg-[#6D28D9] hover:bg-[#5B21B6]"
                    )}
                  >
                    Sign In to HRX Business
                  </Link>
                  <Link
                    to="/business/invitations/accept"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "sm" }),
                      "w-full border-slate-700 bg-transparent text-white hover:bg-white/10"
                    )}
                  >
                    Accept Invitation Token
                  </Link>
                </div>
              </CardContent>
            </Card>
          </div>
        )}
      </div>
    </div>
  );
}
