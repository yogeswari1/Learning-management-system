import { useEffect, useState, type FormEvent } from "react";
import { Award, Plus, Target, Trophy } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authenticatedFetch } from "@/lib/api";

interface GoalItem {
  id: string;
  title: string;
  period: string;
  target_hours: number;
  completed_hours: number;
  due_date: string | null;
}

interface LeaderboardEntry {
  employee_id: string;
  name: string;
  role: string;
  points: number;
  completed_courses: number;
  is_current_user: boolean;
}

export function EmployeeLearningGoalsPage() {
  const [goals, setGoals] = useState<GoalItem[]>([]);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [points, setPoints] = useState(0);
  const [title, setTitle] = useState("");
  const [period, setPeriod] = useState<"weekly" | "monthly">("weekly");
  const [targetHours, setTargetHours] = useState("5");
  const [saving, setSaving] = useState(false);

  const loadData = () => {
    authenticatedFetch("/api/v1/organizations/employee/goals/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.results && setGoals(d.results));

    authenticatedFetch("/api/v1/organizations/employee/hub/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setLeaderboard(d.leaderboard || []);
          setPoints(d.gamification?.points ?? 0);
        }
      });
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateGoal = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const res = await authenticatedFetch("/api/v1/organizations/employee/goals/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          period,
          target_hours: Number(targetHours) || 5,
        }),
      });
      if (res.ok) {
        setTitle("");
        loadData();
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Goals & Leaderboard"
        description="Set weekly or monthly learning targets and track your organization ranking."
        badge={`${points} pts`}
      />

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs lg:col-span-7 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Target className="size-5 text-[#6D28D9]" />
            <h2 className="text-base font-bold text-[#171717] dark:text-white">
              My Learning Goals
            </h2>
          </div>

          <form onSubmit={handleCreateGoal} className="grid gap-2 sm:grid-cols-12">
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Complete 5 hours of React & TypeScript"
              className="sm:col-span-6"
            />
            <select
              value={period}
              onChange={(e) => setPeriod(e.target.value as "weekly" | "monthly")}
              className="h-9 rounded-lg border border-[#E2E8F0] bg-white px-2.5 text-xs font-medium sm:col-span-2 dark:border-slate-700 dark:bg-slate-800"
            >
              <option value="weekly">Weekly</option>
              <option value="monthly">Monthly</option>
            </select>
            <Input
              type="number"
              min={1}
              max={100}
              value={targetHours}
              onChange={(e) => setTargetHours(e.target.value)}
              className="sm:col-span-2"
            />
            <Button type="submit" size="sm" disabled={saving} className="gap-1 sm:col-span-2">
              <Plus className="size-3.5" />
              Add
            </Button>
          </form>

          <div className="space-y-3">
            {goals.length === 0 ? (
              <p className="text-xs text-[#64748B]">No goals created yet. Add your first goal above.</p>
            ) : (
              goals.map((g) => {
                const pct = Math.min(100, Math.round((g.completed_hours / Math.max(1, g.target_hours)) * 100));
                return (
                  <div
                    key={g.id}
                    className="space-y-2 rounded-xl border border-[#F1F5F9] bg-[#F8FAFC] p-3.5 dark:border-slate-800 dark:bg-slate-800/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs font-bold text-[#171717] dark:text-white">{g.title}</p>
                      <Badge variant="brand" className="capitalize">
                        {g.period}
                      </Badge>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                      <span>
                        {g.completed_hours} / {g.target_hours} hrs
                      </span>
                      <span className="font-bold text-[#171717] dark:text-white">{pct}%</span>
                    </div>
                    <ProgressBar value={pct} />
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section className="space-y-4 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs lg:col-span-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Trophy className="size-5 text-amber-500" />
            <h2 className="text-base font-bold text-[#171717] dark:text-white">
              Organization Leaderboard
            </h2>
          </div>

          <div className="space-y-2.5">
            {leaderboard.map((entry, idx) => (
              <div
                key={entry.employee_id}
                className={`flex items-center justify-between rounded-xl border p-3 ${
                  entry.is_current_user
                    ? "border-[#DDD6FE] bg-[#F5F3FF] dark:border-violet-800 dark:bg-violet-950/40"
                    : "border-[#F1F5F9] bg-[#F8FAFC] dark:border-slate-800 dark:bg-slate-800/50"
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span className="flex size-6 items-center justify-center rounded-full bg-[#6D28D9] text-xs font-bold text-white">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="text-xs font-bold text-[#171717] dark:text-white">
                      {entry.name} {entry.is_current_user ? "(You)" : ""}
                    </p>
                    <p className="text-[11px] text-[#64748B]">
                      {entry.completed_courses} completed courses
                    </p>
                  </div>
                </div>
                <Badge variant="outline" className="gap-1">
                  <Award className="size-3 text-amber-500" />
                  {entry.points} pts
                </Badge>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
