import { useEffect, useState } from "react";
import { Bell, Calendar, PlayCircle } from "lucide-react";
import { Link } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { authenticatedFetch } from "@/lib/api";
import { cn } from "@/lib/utils";

interface CalendarEvent {
  id: string;
  course_id: string;
  title: string;
  date: string;
  is_mandatory: boolean;
  status: string;
}

interface ReminderItem {
  id: string;
  course_id: string;
  title: string;
  due_date: string;
  is_mandatory: boolean;
  overdue: boolean;
  days_left: number;
}

export function EmployeeLearningCalendarPage() {
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [reminders, setReminders] = useState<ReminderItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authenticatedFetch("/api/v1/organizations/employee/hub/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setEvents(d.calendar_events || []);
          setReminders(d.reminders || []);
        }
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Calendar & Training Reminders"
        description="Upcoming course due dates, mandatory training deadlines, and schedule reminders."
        badge="Schedule"
      />

      {loading ? (
        <div className="h-48 animate-pulse rounded-2xl border border-[#E2E8F0] bg-white" />
      ) : (
        <div className="grid gap-6 lg:grid-cols-12">
          <section className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Calendar className="size-5 text-[#6D28D9]" />
              <h2 className="text-base font-bold text-[#171717] dark:text-white">
                Upcoming Deadlines
              </h2>
            </div>
            {events.map((ev) => (
              <div
                key={ev.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-[#171717] dark:text-white">
                    {ev.title}
                  </p>
                  <div className="mt-1 flex items-center gap-2 text-[11px] text-[#64748B]">
                    <span>Due: {ev.date}</span>
                    {ev.is_mandatory && <Badge variant="destructive">Mandatory</Badge>}
                    <Badge variant="outline">{ev.status}</Badge>
                  </div>
                </div>
                <Link
                  to={`/learn/courses/${encodeURIComponent(ev.course_id)}/play`}
                  className={cn(buttonVariants({ variant: "outline", size: "xs" }), "gap-1")}
                >
                  <PlayCircle className="size-3.5" />
                  Open
                </Link>
              </div>
            ))}
          </section>

          <section className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2">
              <Bell className="size-5 text-amber-500" />
              <h2 className="text-base font-bold text-[#171717] dark:text-white">
                Training Reminders
              </h2>
            </div>
            {reminders.length === 0 ? (
              <p className="text-xs text-[#64748B]">All training deadlines are up to date.</p>
            ) : (
              reminders.map((r) => (
                <div
                  key={r.id}
                  className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-950"
                >
                  <p className="font-bold">{r.title}</p>
                  <p className="mt-0.5 text-[11px]">
                    {r.overdue
                      ? `Overdue by ${Math.abs(r.days_left)} days`
                      : `Due in ${r.days_left} days (${r.due_date})`}
                  </p>
                </div>
              ))
            )}
          </section>
        </div>
      )}
    </div>
  );
}
