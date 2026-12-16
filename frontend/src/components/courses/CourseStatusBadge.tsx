import { Badge } from "@/components/ui/badge";
import type { CourseStatus } from "@/lib/courses-api";

interface CourseStatusBadgeProps {
  status: CourseStatus;
}

const STATUS_CONFIG: Record<
  CourseStatus,
  { label: string; variant: "success" | "warning" | "secondary" }
> = {
  published: { label: "Published", variant: "success" },
  draft: { label: "Draft", variant: "warning" },
  archived: { label: "Archived", variant: "secondary" },
};

export function CourseStatusBadge({ status }: CourseStatusBadgeProps) {
  const config = STATUS_CONFIG[status] ?? STATUS_CONFIG.draft;
  return <Badge variant={config.variant}>{config.label}</Badge>;
}
