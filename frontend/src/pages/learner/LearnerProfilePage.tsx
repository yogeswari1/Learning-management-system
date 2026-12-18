import { useState, type FormEvent } from "react";
import { CheckCircle2, GraduationCap, Mail, Save, User } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/useAuth";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { DEMO_LEARNING_TRACKS } from "@/data/demoPublicCourses";
import { formatShortDate } from "@/lib/formatters";

export function LearnerProfilePage() {
  const { user } = useAuth();
  const { preferences, kpis, updatePreferences } = useLearnerDemo();

  const [headline, setHeadline] = useState(preferences.headline);
  const [location, setLocation] = useState(preferences.location);
  const [primaryTrack, setPrimaryTrack] = useState(preferences.primaryTrack);
  const [bio, setBio] = useState(preferences.bio);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const displayName = user?.full_name?.trim() || user?.email || "HRX Learner";

  const handleSave = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!headline.trim()) {
      setErrorMsg("Learning headline cannot be empty.");
      setSavedNotice(false);
      return;
    }
    setErrorMsg(null);
    updatePreferences({
      headline: headline.trim(),
      location: location.trim(),
      primaryTrack,
      bio: bio.trim(),
    });
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learner Portal · Account"
        title="Profile"
        description="Authenticated learner identity paired with editable learning profile fields."
      />

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Verified Auth Identity Card */}
        <Card className="border-[#E2E8F0] bg-white lg:col-span-4">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-center gap-3">
              <div className="flex size-14 items-center justify-center rounded-2xl bg-[#6D28D9] text-lg font-extrabold text-white">
                <User className="size-6" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold text-[#171717]">
                  {displayName}
                </h2>
                <p className="inline-flex items-center gap-1 truncate text-xs text-[#64748B]">
                  <Mail className="size-3.5 text-[#6D28D9]" />
                  {user?.email ?? "—"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Badge variant="brand">
                <GraduationCap className="size-3.5" />
                <span>Learner Role</span>
              </Badge>
              <Badge variant="success">Active Session</Badge>
            </div>

            <div className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 text-xs">
              <p>
                <span className="text-[#64748B]">Primary Track: </span>
                <span className="font-semibold text-[#171717]">
                  {preferences.primaryTrack}
                </span>
              </p>
              <p>
                <span className="text-[#64748B]">Enrolled Courses: </span>
                <span className="font-semibold text-[#171717]">
                  {kpis.enrolledCourses}
                </span>
              </p>
              <p>
                <span className="text-[#64748B]">Certificates: </span>
                <span className="font-semibold text-[#171717]">
                  {kpis.certificatesEarned}
                </span>
              </p>
              <p>
                <span className="text-[#64748B]">Member Since: </span>
                <span className="font-semibold text-[#171717]">
                  {user?.created_at ? formatShortDate(user.created_at) : "Active"}
                </span>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Editable Demo Learning Profile */}
        <Card className="border-[#E2E8F0] bg-white lg:col-span-8">
          <CardHeader>
            <CardTitle className="text-base font-bold text-[#171717]">
              Learning Bio &amp; Focus Area
            </CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSave} className="space-y-4">
              {errorMsg && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#DC2626]"
                >
                  {errorMsg}
                </div>
              )}
              {savedNotice && (
                <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-xs font-semibold text-[#16A34A]">
                  <CheckCircle2 className="size-4" />
                  <span>Learner profile updated in Demo Workspace.</span>
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="learner-headline">Learning Headline</Label>
                  <Input
                    id="learner-headline"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="learner-location">Location</Label>
                  <Input
                    id="learner-location"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="learner-track">Primary Learning Track</Label>
                <Select
                  id="learner-track"
                  value={primaryTrack}
                  onChange={(e) => setPrimaryTrack(e.target.value)}
                >
                  {DEMO_LEARNING_TRACKS.map((t) => (
                    <option key={t.id} value={t.title}>
                      {t.title}
                    </option>
                  ))}
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="learner-bio">Learning Bio</Label>
                <Textarea
                  id="learner-bio"
                  rows={4}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                />
              </div>

              <Button type="submit" size="sm">
                <Save className="size-4" />
                <span>Save Profile Changes</span>
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
