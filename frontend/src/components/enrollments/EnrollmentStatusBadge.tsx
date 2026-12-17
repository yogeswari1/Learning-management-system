import { Badge } from "@/components/ui/badge";
import type { EnrollmentStatus } from "@/lib/enrollments-api";

interface EnrollmentStatusBadgeProps {
  status: EnrollmentStatus;
}

const STATUS_META: Record<
  EnrollmentStatus,
  { label: string; variant: "teal" | "success" | "error" }
> = {
  active: { label: "Active", variant: "teal" },
  completed: { label: "Completed", variant: "success" },
  cancelled: { label: "Cancelled", variant: "error" },
};

export function EnrollmentStatusBadge({ status }: EnrollmentStatusBadgeProps) {
  const meta = STATUS_META[status] ?? {
    label: status,
    variant: "teal" as const,
  };

  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}
