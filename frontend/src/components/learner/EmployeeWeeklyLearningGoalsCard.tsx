import { useEffect, useState, type FormEvent } from "react";
import { Check, Flame, Pencil, Target } from "lucide-react";

import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { authenticatedFetch } from "@/lib/api";

interface WeeklyGoalRecord {
  id: string;
  title: string;
  period: string;
  target_hours: number;
  completed_hours: number;
  due_date: string | null;
}

interface WeeklySummary {
  target_hours: number;
  completed_hours: number;
  remaining_hours: number;
  completion_pct: number;
  current_streak: number;
  longest_streak: number;
}

export function EmployeeWeeklyLearningGoalsCard() {
  const [goal, setGoal] = useState<WeeklyGoalRecord | null>(null);
  const [summary, setSummary] = useState<WeeklySummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);
  const [targetInput, setTargetInput] = useState("5");
  const [saving, setSaving] = useState(false);

  const loadGoal = async () => {
    setLoading(true);
    setError("");
    try {
      const res = await authenticatedFetch("/api/v1/organizations/employee/goals/");
      if (!res.ok) throw new Error("Unable to load weekly learning goal.");
      const data = await res.json();
      const weekly = (data?.results ?? []).find(
        (g: WeeklyGoalRecord) => g.period === "weekly"
      ) ?? null;
      setGoal(weekly);
      setSummary(data?.weekly_summary ?? null);
      if (weekly) setTargetInput(String(weekly.target_hours));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load weekly goal.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadGoal();
  }, []);

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const hours = Math.max(1, Math.min(100, Number(targetInput) || 5));
    setSaving(true);
    setError("");
    try {
      const res = await authenticatedFetch("/api/v1/organizations/employee/goals/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Weekly Learning Target",
          period: "weekly",
          target_hours: hours,
          completed_hours: goal?.completed_hours ?? 0,
        }),
      });
      if (!res.ok) throw new Error("Failed to save weekly goal.");
      setEditing(false);
      await loadGoal();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save weekly goal.");
    } finally {
      setSaving(false);
    }
  };

  const targetHours = summary?.target_hours ?? goal?.target_hours ?? 0;
  const completedHours = summary?.completed_hours ?? goal?.completed_hours ?? 0;
  const remainingHours = summary?.remaining_hours ?? Math.max(0, targetHours - completedHours);
  const pct =
    summary?.completion_pct ??
    (targetHours > 0 ? Math.min(100, Math.round((completedHours / targetHours) * 100)) : 0);
  const streakDays = summary?.current_streak ?? 0;
  const longestStreak = summary?.longest_streak ?? 0;

  return (
    <Card className="border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-3">
        <div>
          <CardTitle className="flex items-center gap-2 text-base font-bold text-[#171717] dark:text-white">
            <Target className="size-4 text-[#6D28D9]" />
            <span>Weekly Learning Goals</span>
          </CardTitle>
          <p className="mt-0.5 text-xs text-[#64748B]">
            Track your weekly study target and consecutive active learning days.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1">
            <Flame className="size-3.5 text-amber-500" />
            {streakDays}d streak{longestStreak > 0 ? ` (best ${longestStreak}d)` : ""}
          </Badge>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => setEditing((v) => !v)}
            className="gap-1"
          >
            <Pencil className="size-3" />
            {goal ? "Edit Goal" : "Set Weekly Goal"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">
            {error}
          </p>
        )}

        {editing && (
          <form onSubmit={handleSave} className="flex flex-wrap items-center gap-2 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/50 p-3">
            <label htmlFor="weekly-target-hours" className="text-xs font-semibold text-[#171717]">
              Weekly Target (hours):
            </label>
            <Input
              id="weekly-target-hours"
              type="number"
              min={1}
              max={100}
              value={targetInput}
              onChange={(e) => setTargetInput(e.target.value)}
              className="h-8 w-24"
            />
            <Button type="submit" size="xs" disabled={saving} className="gap-1">
              <Check className="size-3.5" />
              {saving ? "Saving..." : "Save"}
            </Button>
          </form>
        )}

        {loading ? (
          <div className="h-24 animate-pulse rounded-xl bg-[#F8FAFC]" />
        ) : !goal ? (
          <div className="rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] p-4 text-xs text-[#64748B]">
            No weekly learning goal set yet. Click <strong>Set Weekly Goal</strong> to set your weekly hour target.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-slate-800 dark:bg-slate-800/50">
                <p className="text-[11px] font-medium text-[#64748B]">Weekly Target</p>
                <p className="mt-0.5 text-lg font-bold text-[#171717] dark:text-white">
                  {targetHours}h
                </p>
              </div>
              <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 dark:border-emerald-900/50 dark:bg-emerald-950/30">
                <p className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300">
                  Completed
                </p>
                <p className="mt-0.5 text-lg font-bold text-emerald-800 dark:text-emerald-200">
                  {completedHours}h
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 dark:border-slate-800 dark:bg-slate-800/50">
                <p className="text-[11px] font-medium text-[#64748B]">Remaining</p>
                <p className="mt-0.5 text-lg font-bold text-[#171717] dark:text-white">
                  {remainingHours}h
                </p>
              </div>
              <div className="rounded-xl border border-[#DDD6FE] bg-[#F5F3FF]/70 p-3 dark:border-violet-900/50 dark:bg-violet-950/30">
                <p className="text-[11px] font-medium text-[#6D28D9] dark:text-violet-300">
                  Goal Progress
                </p>
                <p className="mt-0.5 text-lg font-bold text-[#6D28D9] dark:text-violet-200">
                  {pct}%
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#64748B]">
                  {completedHours}h of {targetHours}h completed this week
                </span>
                <span className="font-bold text-[#171717] dark:text-white">{pct}%</span>
              </div>
              <ProgressBar value={pct} />
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
