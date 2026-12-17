import { useState } from "react";
import { ArrowRight, Bell, CheckCheck } from "lucide-react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { SampleDataBadge } from "@/components/ui/sample-data-badge";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { cn } from "@/lib/utils";

type FilterState = "all" | "unread" | "read";

export function LearnerNotificationsPage() {
  const {
    notifications,
    unreadNotificationsCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useLearnerDemo();
  const [filter, setFilter] = useState<FilterState>("all");

  const visible = notifications.filter((item) => {
    if (filter === "unread") return !item.read;
    if (filter === "read") return item.read;
    return true;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learner Portal · Alerts"
        title="Notifications"
        description="Review course milestones, assessment availability, certificates, and demo receipts."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SampleDataBadge />
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={unreadNotificationsCount === 0}
              onClick={markAllNotificationsRead}
            >
              <CheckCheck className="size-4 text-[#6D28D9]" />
              <span>Mark All Read ({unreadNotificationsCount})</span>
            </Button>
          </div>
        }
      />

      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3.5">
        {(
          [
            ["all", `All (${notifications.length})`],
            ["unread", `Unread (${unreadNotificationsCount})`],
            ["read", `Read (${notifications.length - unreadNotificationsCount})`],
          ] as const
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setFilter(val)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
              filter === val
                ? "border-[#6D28D9] bg-[#6D28D9] text-white"
                : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#DDD6FE]"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <Card className="border-dashed border-[#CBD5E1] bg-white">
          <CardContent className="flex flex-col items-center justify-center space-y-2 py-12 text-center">
            <Bell className="size-7 text-[#6D28D9]" />
            <p className="text-sm font-bold text-[#171717]">
              No notifications in this filter
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {visible.map((notif) => (
            <Card
              key={notif.id}
              className={cn(
                "border-[#E2E8F0] bg-white transition-colors",
                !notif.read && "border-l-4 border-l-[#6D28D9]"
              )}
            >
              <CardContent className="flex flex-col justify-between gap-4 p-5 sm:flex-row sm:items-center">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={notif.read ? "outline" : "brand"}>
                      {notif.category}
                    </Badge>
                    <span className="text-xs text-[#64748B]">
                      {notif.timeLabel}
                    </span>
                    {!notif.read && (
                      <Badge variant="warning">Unread</Badge>
                    )}
                  </div>
                  <h3 className="text-sm font-bold text-[#171717]">
                    {notif.title}
                  </h3>
                  <p className="text-xs text-[#64748B]">{notif.message}</p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  {!notif.read && (
                    <Button
                      type="button"
                      variant="outline"
                      size="xs"
                      onClick={() => markNotificationRead(notif.id)}
                    >
                      Mark Read
                    </Button>
                  )}
                  <Link
                    to={notif.actionPath}
                    onClick={() => markNotificationRead(notif.id)}
                    className={cn(
                      buttonVariants({ variant: "default", size: "xs" })
                    )}
                  >
                    <span>Open</span>
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
