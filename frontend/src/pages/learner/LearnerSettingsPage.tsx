
import { useEffect, useState, type FormEvent } from "react";
import {
  Bell,
  CheckCircle2,
  Eye,
  EyeOff,
  GraduationCap,
  LockKeyhole,
  RotateCcw,
  Save,
  ShieldCheck,
  UserRound,
} from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Switch } from "@/components/shared/Switch";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import {
  changeLearnerPassword,
  fetchLearnerSettings,
  updateLearnerSettings,
} from "@/lib/learner-account-api";

export function LearnerSettingsPage() {
  const { resetDemoState } = useLearnerDemo();

  const [dailyGoalMinutes, setDailyGoalMinutes] = useState("30");
  const [weeklyHoursTarget, setWeeklyHoursTarget] = useState("5");
  const [playbackSpeed, setPlaybackSpeed] = useState("1.0");
  const [autoplayNextLesson, setAutoplayNextLesson] = useState(true);
  const [emailDigest, setEmailDigest] = useState(true);
  const [assessmentReminders, setAssessmentReminders] = useState(true);
  const [profilePublic, setProfilePublic] = useState(false);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    fetchLearnerSettings()
      .then((settings) => {
        if (!active) return;

        setDailyGoalMinutes(String(settings.daily_goal_minutes));
        setWeeklyHoursTarget(String(settings.weekly_hours_target));
        setPlaybackSpeed(String(settings.playback_speed));
        setAutoplayNextLesson(settings.autoplay_next_lesson);
        setEmailDigest(settings.email_digest);
        setAssessmentReminders(settings.assessment_reminders);
        setProfilePublic(settings.profile_public);
      })
      .catch((error: Error) => {
        if (active) setErrorMessage(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const dailyGoal = Number(dailyGoalMinutes);
    const weeklyTarget = Number(weeklyHoursTarget);

    if (!Number.isInteger(dailyGoal) || dailyGoal < 5 || dailyGoal > 600) {
      setErrorMessage("Daily goal must be between 5 and 600 minutes.");
      return;
    }

    if (
      !Number.isInteger(weeklyTarget) ||
      weeklyTarget < 1 ||
      weeklyTarget > 168
    ) {
      setErrorMessage("Weekly target must be between 1 and 168 hours.");
      return;
    }

    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const updated = await updateLearnerSettings({
        daily_goal_minutes: dailyGoal,
        weekly_hours_target: weeklyTarget,
        playback_speed: Number(playbackSpeed),
        autoplay_next_lesson: autoplayNextLesson,
        email_digest: emailDigest,
        assessment_reminders: assessmentReminders,
        profile_public: profilePublic,
      });

      setDailyGoalMinutes(String(updated.daily_goal_minutes));
      setWeeklyHoursTarget(String(updated.weekly_hours_target));
      setPlaybackSpeed(String(updated.playback_speed));
      setAutoplayNextLesson(updated.autoplay_next_lesson);
      setEmailDigest(updated.email_digest);
      setAssessmentReminders(updated.assessment_reminders);
      setProfilePublic(updated.profile_public);

      setStatusMessage("Your settings have been saved successfully.");
      window.setTimeout(() => setStatusMessage(null), 3000);
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "Unable to save settings.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (
    event: FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();

    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword || !newPassword || !confirmPassword) {
      setPasswordError("Please complete all password fields.");
      return;
    }

    if (newPassword.length < 8) {
      setPasswordError("New password must contain at least 8 characters.");
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      return;
    }

    if (currentPassword === newPassword) {
      setPasswordError(
        "New password must be different from your current password.",
      );
      return;
    }

    setPasswordSaving(true);

    try {
      const response = await changeLearnerPassword({
        current_password: currentPassword,
        new_password: newPassword,
        confirm_password: confirmPassword,
      });

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordSuccess(response.detail);
    } catch (error) {
      setPasswordError(
        error instanceof Error
          ? error.message
          : "Unable to change your password.",
      );
    } finally {
      setPasswordSaving(false);
    }
  };

  const handleReset = () => {
    const confirmed = window.confirm(
      "Reset demo learning data? This affects demo enrollments, wishlist items and assessment attempts. Your account profile and saved settings will not be changed.",
    );

    if (!confirmed) return;

    resetDemoState();
    setStatusMessage("Demo learning data has been reset.");
    window.setTimeout(() => setStatusMessage(null), 3000);
  };

  const sectionHeading = (
    title: string,
    description: string,
    icon: typeof GraduationCap,
  ) => {
    const Icon = icon;

    return (
      <div className="flex items-start gap-3 border-b border-[#F0EAF5] pb-4">
        <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F4ECFC] text-[#7136B8]">
          <Icon className="size-5" />
        </div>
        <div>
          <h2 className="text-sm font-bold text-[#241039]">{title}</h2>
          <p className="mt-1 text-xs leading-5 text-[#64748B]">
            {description}
          </p>
        </div>
      </div>
    );
  };

  const preferenceRow = (
    title: string,
    description: string,
    checked: boolean,
    onChange: (value: boolean) => void,
    ariaLabel: string,
  ) => (
    <div className="flex items-center justify-between gap-5 py-4">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[#241039]">{title}</p>
        <p className="mt-1 text-xs leading-5 text-[#64748B]">
          {description}
        </p>
      </div>
      <Switch
        ariaLabel={ariaLabel}
        checked={checked}
        onChange={onChange}
      />
    </div>
  );

  return (
    <div className="space-y-6 pb-10">
      <PageHeader
        eyebrow="LEARNER PORTAL · ACCOUNT"
        title="Settings"
        description="Manage your learning preferences, notifications and account security."
      />

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-xl border border-green-200 bg-green-50 px-4 py-3 text-sm font-medium text-green-700"
        >
          <CheckCircle2 className="size-4 shrink-0" />
          {statusMessage}
        </div>
      )}

      <div className="space-y-5">
        {loading ? (
          <Card className="border-[#EDE5F4] bg-white">
            <CardContent className="py-12 text-center text-sm text-[#64748B]">
              Loading your settings...
            </CardContent>
          </Card>
        ) : (
          <form onSubmit={handleSave} className="space-y-5">
            {/* Learning Preferences */}
            <Card
              id="learning"
              className="scroll-mt-6 border-[#EDE5F4] bg-white shadow-sm"
            >
              <CardContent className="space-y-5 p-5 sm:p-6">
                {sectionHeading(
                  "Learning Preferences",
                  "Set your study goals and customize lesson playback.",
                  GraduationCap,
                )}

                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="daily-goal">Daily Study Goal</Label>
                    <div className="relative">
                      <Input
                        id="daily-goal"
                        type="number"
                        min={5}
                        max={600}
                        value={dailyGoalMinutes}
                        onChange={(e) =>
                          setDailyGoalMinutes(e.target.value)
                        }
                        className="pr-20"
                        required
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#94A3B8]">
                        Minutes/day
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8]">
                      Between 5 and 600 minutes.
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="weekly-hours">
                      Weekly Learning Target
                    </Label>
                    <div className="relative">
                      <Input
                        id="weekly-hours"
                        type="number"
                        min={1}
                        max={168}
                        value={weeklyHoursTarget}
                        onChange={(e) =>
                          setWeeklyHoursTarget(e.target.value)
                        }
                        className="pr-16"
                        required
                      />
                      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-[#94A3B8]">
                        Hours/week
                      </span>
                    </div>
                    <p className="text-[11px] text-[#94A3B8]">
                      Between 1 and 168 hours.
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="playback-speed">
                    Default Lesson Playback Speed
                  </Label>
                  <Select
                    id="playback-speed"
                    value={playbackSpeed}
                    onChange={(e) => setPlaybackSpeed(e.target.value)}
                  >
                    <option value="0.5">0.5x - Slow</option>
                    <option value="0.75">0.75x</option>
                    <option value="1.0">1.0x - Normal</option>
                    <option value="1.25">1.25x</option>
                    <option value="1.5">1.5x</option>
                    <option value="1.75">1.75x</option>
                    <option value="2.0">2.0x - Double Speed</option>
                  </Select>
                </div>

                <div className="border-t border-[#F0EAF5]">
                  {preferenceRow(
                    "Autoplay Next Lesson",
                    "Automatically continue to the next lesson after completion.",
                    autoplayNextLesson,
                    setAutoplayNextLesson,
                    "Toggle autoplay next lesson",
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Notifications */}
            <Card
              id="notifications"
              className="scroll-mt-6 border-[#EDE5F4] bg-white shadow-sm"
            >
              <CardContent className="space-y-4 p-5 sm:p-6">
                {sectionHeading(
                  "Notification Preferences",
                  "Choose which learning updates and reminders you receive.",
                  Bell,
                )}

                <div className="divide-y divide-[#F0EAF5]">
                  {preferenceRow(
                    "Weekly Learning Digest",
                    "Receive a summary of your learning progress every week.",
                    emailDigest,
                    setEmailDigest,
                    "Toggle weekly learning digest",
                  )}

                  {preferenceRow(
                    "Assessment Reminders",
                    "Get reminders about upcoming assessment deadlines.",
                    assessmentReminders,
                    setAssessmentReminders,
                    "Toggle assessment reminders",
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Privacy */}
            <Card
              id="privacy"
              className="scroll-mt-6 border-[#EDE5F4] bg-white shadow-sm"
            >
              <CardContent className="space-y-4 p-5 sm:p-6">
                {sectionHeading(
                  "Privacy Preferences",
                  "Control the visibility of your learner profile.",
                  UserRound,
                )}

                {preferenceRow(
                  "Public Learner Profile",
                  "Allow other permitted users to view your learner profile.",
                  profilePublic,
                  setProfilePublic,
                  "Toggle public learner profile",
                )}

                <div className="rounded-lg bg-[#F8F5FB] px-3 py-3">
                  <p className="text-[11px] leading-5 text-[#78658B]">
                    Your profile visibility preference will be updated
                    when you save your settings.
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Save Settings */}
            <div className="flex flex-col gap-3 rounded-xl border border-[#EDE5F4] bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-[#241039]">
                  Save your preferences
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Apply all your learning, notification and privacy changes.
                </p>
              </div>

              <Button
                type="submit"
                disabled={saving}
                className="bg-[#7136B8] text-white hover:bg-[#5F2B9E]"
              >
                <Save className="size-4" />
                {saving ? "Saving Changes..." : "Save Changes"}
              </Button>
            </div>
          </form>
        )}

        {/* Account Security */}
        <Card
          id="security"
          className="scroll-mt-6 border-[#EDE5F4] bg-white shadow-sm"
        >
          <CardContent className="space-y-5 p-5 sm:p-6">
            {sectionHeading(
              "Account Security",
              "Keep your account secure by updating your password regularly.",
              ShieldCheck,
            )}

            {passwordError && (
              <div
                role="alert"
                className="rounded-lg border border-red-200 bg-red-50 px-3 py-3 text-xs font-medium text-red-700"
              >
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div
                role="status"
                className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3 py-3 text-xs font-medium text-green-700"
              >
                <CheckCircle2 className="size-4" />
                {passwordSuccess}
              </div>
            )}

            <form onSubmit={handleChangePassword} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="current-password">Current Password</Label>
                <div className="relative">
                  <Input
                    id="current-password"
                    type={showPasswords ? "text" : "password"}
                    autoComplete="current-password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    placeholder="Enter current password"
                    className="pr-11"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPasswords(!showPasswords)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#94A3B8] transition hover:text-[#7136B8]"
                    aria-label={
                      showPasswords ? "Hide passwords" : "Show passwords"
                    }
                  >
                    {showPasswords ? (
                      <EyeOff className="size-4" />
                    ) : (
                      <Eye className="size-4" />
                    )}
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="new-password">New Password</Label>
                  <Input
                    id="new-password"
                    type={showPasswords ? "text" : "password"}
                    autoComplete="new-password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="confirm-password">
                    Confirm New Password
                  </Label>
                  <Input
                    id="confirm-password"
                    type={showPasswords ? "text" : "password"}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Confirm new password"
                    required
                  />
                </div>
              </div>

              <div className="flex flex-col gap-3 border-t border-[#F0EAF5] pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-[11px] leading-5 text-[#94A3B8]">
                  Use a minimum of 8 characters. Your current password
                  is required.
                </p>

                <Button
                  type="submit"
                  disabled={passwordSaving}
                  className="bg-[#7136B8] text-white hover:bg-[#5F2B9E]"
                >
                  <LockKeyhole className="size-4" />
                  {passwordSaving ? "Updating..." : "Update Password"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        {/* Demo Tools */}
        <Card className="border-[#EDE5F4] bg-white shadow-sm">
          <CardContent className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-bold text-[#241039]">
                Demo Data Management
              </p>
              <p className="mt-1 max-w-lg text-xs leading-5 text-[#64748B]">
                Reset demo enrollments, wishlist items and assessment
                attempts. Your account and saved settings will remain
                unchanged.
              </p>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={handleReset}
              className="shrink-0 border-[#E2D5ED] text-[#7136B8] hover:bg-[#F7F2FC]"
            >
              <RotateCcw className="size-4" />
              Reset Demo Data
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
