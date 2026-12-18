import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}

/** Calm, uniform empty state panel shared across Super Admin and Learner modules. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: EmptyStateProps) {
  return (
    <Card className="border-dashed border-[#CBD5E1] bg-white">
      <CardContent className="flex flex-col items-center justify-center space-y-2.5 py-12 text-center">
        <div className="flex size-11 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
          <Icon className="size-5" />
        </div>
        <h3 className="text-sm font-bold text-[#171717]">{title}</h3>
        <p className="max-w-md text-xs leading-relaxed text-[#64748B]">
          {description}
        </p>
        {action && <div className="pt-1">{action}</div>}
      </CardContent>
    </Card>
  );
}
