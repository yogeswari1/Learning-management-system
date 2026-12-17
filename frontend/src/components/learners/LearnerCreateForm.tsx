import { useState, type FormEvent } from "react";
import { AlertCircle, AlertTriangle, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";

import { Button, buttonVariants } from "@/components/ui/button";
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
import { Select } from "@/components/ui/select";
import { ApiError } from "@/lib/api";
import {
  LEARNERS_ENDPOINT,
  type CreateLearnerPayload,
  type LearnerStatus,
} from "@/lib/learners-api";
import { cn } from "@/lib/utils";

interface LearnerCreateFormProps {
  cancelTo: string;
  onSubmit: (payload: CreateLearnerPayload) => Promise<void>;
}

interface FieldErrors {
  full_name?: string;
  email?: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function LearnerCreateForm({
  cancelTo,
  onSubmit,
}: LearnerCreateFormProps) {
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [organization, setOrganization] = useState("");
  const [department, setDepartment] = useState("");
  const [status, setStatus] = useState<LearnerStatus>("active");

  const [errors, setErrors] = useState<FieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitStatusCode, setSubmitStatusCode] = useState<number | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validate = (): FieldErrors => {
    const next: FieldErrors = {};
    if (fullName.trim().length < 2) {
      next.full_name = "Full name must be at least 2 characters.";
    }
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      next.email = "Email address is required.";
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      next.email = "Enter a valid email address.";
    }
    return next;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSubmitError(null);
    setSubmitStatusCode(null);

    const validationErrors = validate();
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) {
      return;
    }

    setIsSubmitting(true);
    try {
      await onSubmit({
        full_name: fullName.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim() || undefined,
        organization: organization.trim() || undefined,
        department: department.trim() || undefined,
        status,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        setSubmitStatusCode(err.status);
        setSubmitError(err.message);
      } else if (err instanceof Error) {
        setSubmitError(err.message);
      } else {
        setSubmitError("Unable to create learner account.");
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardHeader className="border-b border-[#E2E8F0] bg-[#F8FAFC] px-6 py-4">
        <CardTitle className="text-base font-bold text-[#171717]">
          Learner Profile Details
        </CardTitle>
        <CardDescription className="text-xs text-[#64748B]">
          Submits via POST {LEARNERS_ENDPOINT}
        </CardDescription>
      </CardHeader>

      <form onSubmit={(e) => void handleSubmit(e)} noValidate>
        <CardContent className="space-y-5 px-6 py-6">
          {submitError && (
            <div
              role="alert"
              className={cn(
                "flex items-start gap-2.5 rounded-lg border px-3.5 py-3 text-sm",
                submitStatusCode === 404
                  ? "border-warning/35 bg-warning-muted text-warning-foreground"
                  : "border-error/30 bg-error-muted text-error-foreground"
              )}
            >
              {submitStatusCode === 404 ? (
                <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
              ) : (
                <AlertCircle className="mt-0.5 size-4 shrink-0 text-error" />
              )}
              <div className="space-y-1">
                <p className="font-medium">{submitError}</p>
                {submitStatusCode === 404 && (
                  <p className="text-xs">
                    Backend endpoint{" "}
                    <code className="rounded bg-card/80 px-1 py-0.5 font-mono text-[11px] text-foreground">
                      POST {LEARNERS_ENDPOINT}
                    </code>{" "}
                    is not implemented yet.
                  </p>
                )}
              </div>
            </div>
          )}

          <div className="grid gap-5 md:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="learner-full-name">Full Name</Label>
              <Input
                id="learner-full-name"
                name="full_name"
                placeholder="e.g. Priya Nair"
                value={fullName}
                onChange={(e) => {
                  setFullName(e.target.value);
                  if (errors.full_name) {
                    setErrors((prev) => ({ ...prev, full_name: undefined }));
                  }
                }}
                aria-invalid={Boolean(errors.full_name)}
                aria-describedby={
                  errors.full_name ? "learner-name-error" : undefined
                }
                disabled={isSubmitting}
                required
              />
              {errors.full_name && (
                <p
                  id="learner-name-error"
                  className="text-xs font-medium text-error"
                >
                  {errors.full_name}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="learner-email">Email Address</Label>
              <Input
                id="learner-email"
                name="email"
                type="email"
                placeholder="priya.nair@enterprise.com"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) {
                    setErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                aria-invalid={Boolean(errors.email)}
                aria-describedby={
                  errors.email ? "learner-email-error" : undefined
                }
                disabled={isSubmitting}
                required
              />
              {errors.email && (
                <p
                  id="learner-email-error"
                  className="text-xs font-medium text-error"
                >
                  {errors.email}
                </p>
              )}
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="learner-organization">Organization (Optional)</Label>
              <Input
                id="learner-organization"
                name="organization"
                placeholder="e.g. Acme Corp"
                value={organization}
                onChange={(e) => setOrganization(e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="learner-department">Department (Optional)</Label>
              <Input
                id="learner-department"
                name="department"
                placeholder="e.g. Information Security"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                disabled={isSubmitting}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="learner-phone">Phone (Optional)</Label>
              <Input
                id="learner-phone"
                name="phone"
                placeholder="+1-555-0140"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={isSubmitting}
              />
            </div>
          </div>

          <div className="max-w-xs space-y-2">
            <Label htmlFor="learner-status">Initial Account Status</Label>
            <Select
              id="learner-status"
              name="status"
              value={status}
              onChange={(e) => setStatus(e.target.value as LearnerStatus)}
              disabled={isSubmitting}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-end gap-2.5 border-t border-border bg-background/70 px-6 py-4">
          <Link
            to={cancelTo}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Cancel
          </Link>
          <Button type="submit" size="sm" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <Loader2 className="animate-spin" />
                <span>Adding Learner...</span>
              </>
            ) : (
              <span>Add Learner</span>
            )}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
