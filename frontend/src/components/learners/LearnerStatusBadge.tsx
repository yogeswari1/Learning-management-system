import { Badge } from "@/components/ui/badge";
import type { LearnerStatus } from "@/lib/learners-api";

interface LearnerStatusBadgeProps {
  status: LearnerStatus;
}

const STATUS_META: Record<
  LearnerStatus,
  { label: string; variant: "success" | "secondary" | "error" }
> = {
  active: { label: "Active", variant: "success" },
  inactive: { label: "Inactive", variant: "secondary" },
  suspended: { label: "Suspended", variant: "error" },
};

export function LearnerStatusBadge({ status }: LearnerStatusBadgeProps) {
  const meta = STATUS_META[status] ?? STATUS_META.active;
  return <Badge variant={meta.variant}>{meta.label}</Badge>;
}
