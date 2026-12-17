import { useState, type FormEvent } from "react";
import { CheckCircle2, RotateCcw, Save } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Switch } from "@/components/shared/Switch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SampleDataBadge } from "@/components/ui/sample-data-badge";
import { Select } from "@/components/ui/select";
import { useLearnerDemo } from "@/context/useLearnerDemo";

export function LearnerSettingsPage() {
  const { preferences, updatePreferences, resetDemoState } = useLearnerDemo();

  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(
    String(preferences.dailyGoalMinutes)
  );
  const [weeklyHoursTarget, setWeeklyHoursTarget] = useState(
    String(preferences.weeklyHoursTarget)
  );
  const [playbackSpeed, setPlaybackSpeed] = useState(preferences.playbackSpeed);
  const [autoplayNextLesson, setAutoplayNextLesson] = useState(
    preferences.autoplayNextLesson
  );
  const [emailDigest, setEmailDigest] = useState(preferences.emailDigest);
  const [assessmentReminders, setAssessmentReminders] = useState(
    preferences.assessmentReminders
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    updatePreferences({
      dailyGoalMinutes: Math.max(10, Number(dailyGoalMinutes) || 45),
      weeklyHoursTarget: Math.max(1, Number(weeklyHoursTarget) || 15),
      playbackSpeed,
      autoplayNextLesson,
      emailDigest,
      assessmentReminders,
    });
    setStatusMessage("Learner study preferences saved in Demo Workspace.");
    window.setTimeout(() => setStatusMessage(null), 2500);
  };

  const handleReset = () => {
    resetDemoState();
    setStatusMessage(
      "All demo enrollments, wishlist items, and assessment attempts have been reset to defaults."
    );
    window.setTimeout(() => setStatusMessage(null), 3000);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learner Portal · Preferences"
        title="Settings"
        description="Configure study pace goals, video playback defaults, and alert preferences."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <SampleDataBadge />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleReset}
            >
              <RotateCcw className="size-4" />
              <span>Reset Demo Data</span>
            </Button>
          </div>
        }
      />

      {statusMessage && (
        <div className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-xs font-semibold text-[#16A34A]">
          <CheckCircle2 className="size-4" />
          <span>{statusMessage}</span>
        </div>
      )}

      <form onSubmit={handleSave} className="grid gap-6 lg:grid-cols-2">
        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader>
            <CardTitle className="text-base font-bold text-[#171717]">
              Study Goals &amp; Playback
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="daily-goal">Daily Study Goal (minutes)</Label>
              <Input
                id="daily-goal"
                type="number"
                min={10}
                max={360}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="weekly-hours">Weekly Target (hours)</Label>
              <Input
                id="weekly-hours"
                type="number"
                min={1}
                max={60}
                value={weeklyHoursTarget}
                onChange={(e) => setWeeklyHoursTarget(e.target.value)}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="playback-speed">Default Lesson Playback Speed</Label>
              <Select
                id="playback-speed"
                value={playbackSpeed}
                onChange={(e) =>
                  setPlaybackSpeed(
                    e.target.value as "1.0x" | "1.25x" | "1.5x"
                  )
                }
              >
                <option value="1.0x">1.0x (Standard)</option>
                <option value="1.25x">1.25x (Focused)</option>
                <option value="1.5x">1.5x (Accelerated)</option>
              </Select>
            </div>
          </CardContent>
        </Card>

        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader>
            <CardTitle className="text-base font-bold text-[#171717]">
              Notification &amp; Automation Toggles
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div>
                <p className="text-xs font-bold text-[#171717]">
                  Autoplay Next Module Lesson
                </p>
                <p className="text-[11px] text-[#64748B]">
                  Automatically advance when completing a lesson video.
                </p>
              </div>
              <Switch
                ariaLabel="Toggle autoplay next lesson"
                checked={autoplayNextLesson}
                onChange={setAutoplayNextLesson}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div>
                <p className="text-xs font-bold text-[#171717]">
                  Weekly Learning Digest
                </p>
                <p className="text-[11px] text-[#64748B]">
                  Receive weekly hours and module streak summaries.
                </p>
              </div>
              <Switch
                ariaLabel="Toggle weekly learning digest"
                checked={emailDigest}
                onChange={setEmailDigest}
              />
            </div>

            <div className="flex items-center justify-between gap-4 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
              <div>
                <p className="text-xs font-bold text-[#171717]">
                  Assessment Deadline Reminders
                </p>
                <p className="text-[11px] text-[#64748B]">
                  Notify before scheduled quiz and evaluation checkpoints.
                </p>
              </div>
              <Switch
                ariaLabel="Toggle assessment reminders"
                checked={assessmentReminders}
                onChange={setAssessmentReminders}
              />
            </div>

            <div className="pt-2">
              <Button type="submit" size="sm">
                <Save className="size-4" />
                <span>Save Settings</span>
              </Button>
            </div>
          </CardContent>
        </Card>
      </form>
    </div>
  );
}
