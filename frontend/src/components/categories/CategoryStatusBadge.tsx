import { Badge } from "@/components/ui/badge";
import type { CategoryStatus } from "@/lib/categories-api";

interface CategoryStatusBadgeProps {
  status: CategoryStatus;
}

export function CategoryStatusBadge({ status }: CategoryStatusBadgeProps) {
  return status === "active" ? (
    <Badge variant="success">Active</Badge>
  ) : (
    <Badge variant="secondary">Inactive</Badge>
  );
}
