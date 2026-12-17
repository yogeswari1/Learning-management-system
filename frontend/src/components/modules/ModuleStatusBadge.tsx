import { Badge } from "@/components/ui/badge";
import type { ModuleStatus } from "@/lib/modules-api";

interface ModuleStatusBadgeProps {
  status: ModuleStatus;
}

export function ModuleStatusBadge({ status }: ModuleStatusBadgeProps) {
  return status === "published" ? (
    <Badge variant="success">Published</Badge>
  ) : (
    <Badge variant="warning">Draft</Badge>
  );
}
