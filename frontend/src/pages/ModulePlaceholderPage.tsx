import { ArrowLeft, Clock3 } from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { NavItem } from "@/config/navigation";
import { cn } from "@/lib/utils";

interface ModulePlaceholderPageProps {
  item: NavItem;
}

export function ModulePlaceholderPage({ item }: ModulePlaceholderPageProps) {
  const Icon = item.icon;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-1">
          <p className="text-[11px] font-semibold tracking-[0.12em] text-teal uppercase">
            HRX LMS · Module Shell
          </p>
          <h1 className="text-2xl font-semibold tracking-[-0.02em] text-foreground">
            {item.label}
          </h1>
          <p className="text-sm text-muted-foreground">{item.description}</p>
        </div>

        <Badge variant="warning" className="w-fit px-3 py-1">
          <Clock3 />
          Phase 1 Shell · Scheduled
        </Badge>
      </div>

      <Card>
        <CardHeader className="border-b border-border bg-background/60">
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-lg border border-teal-soft/45 bg-card text-teal shadow-xs">
              <Icon className="size-5" />
            </div>
            <div>
              <CardTitle className="text-base">{item.label} Workspace</CardTitle>
              <CardDescription>
                Navigation route and layout boundary established.
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4 pt-5">
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            This module is wired into the HRX LMS Super Admin dashboard shell
            for Phase 1 navigation verification. Business logic, tables, and API
            integrations will be introduced in a subsequent phase.
          </p>
          <Link
            to="/"
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            <ArrowLeft className="text-teal" />
            <span>Back to Dashboard</span>
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
