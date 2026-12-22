
import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  Camera,
  CheckCircle2,
  GraduationCap,
  ImagePlus,
  Mail,
  Save,
  Trash2,
  User,
  X,
} from "lucide-react";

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
import {
  fetchLearnerProfile,
  updateLearnerProfile,
  type LearnerProfileData,
} from "@/lib/learner-account-api";

export function LearnerProfilePage() {
  const { user, refreshUserProfile } = useAuth();
  const { kpis } = useLearnerDemo();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<LearnerProfileData | null>(null);

  const [fullName, setFullName] = useState(user?.full_name ?? "");
  const [headline, setHeadline] = useState("");
  const [location, setLocation] = useState("");
  const [primaryTrack, setPrimaryTrack] = useState("");
  const [occupation, setOccupation] = useState("");
  const [skills, setSkills] = useState<string[]>([]);
  const [learningInterests, setLearningInterests] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [interestInput, setInterestInput] = useState("");
  const [bio, setBio] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");
  const [githubUrl, setGithubUrl] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  // Profile photo and preview state
  const [photoModalOpen, setPhotoModalOpen] = useState(false);
  const [showPublicPreview, setShowPublicPreview] = useState(false);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [photoSaving, setPhotoSaving] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [photoNotice, setPhotoNotice] = useState<string | null>(null);

  // Load learner profile
  useEffect(() => {
    let active = true;

    fetchLearnerProfile()
      .then((data) => {
        if (!active) return;

        setProfile(data);
        setFullName(data.full_name || user?.full_name || "");
        setHeadline(data.headline || "");
        setLocation(data.location || "");
        setPrimaryTrack(data.primary_track || "");
        setOccupation(data.occupation || "");
        setSkills(data.skills || []);
        setLearningInterests(data.learning_interests || []);
        setBio(data.bio || "");
        setLinkedinUrl(data.linkedin_url || "");
        setGithubUrl(data.github_url || "");
      })
      .catch((error: Error) => {
        if (active) setErrorMsg(error.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.full_name]);

  // Create and clean up selected image preview URL
  useEffect(() => {
    if (!photoFile) {
      setPhotoPreview(null);
      return;
    }

    const previewUrl = URL.createObjectURL(photoFile);
    setPhotoPreview(previewUrl);

    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [photoFile]);

  const displayName =
    fullName.trim() || user?.email || "HRX Learner";

  const currentPhoto = photoPreview || profile?.profile_picture;

  // Add and remove skills
  const handleAddSkill = () => {
    const value = skillInput.trim();

    if (!value) return;

    if (skills.some((skill) => skill.toLowerCase() === value.toLowerCase())) {
      setSkillInput("");
      return;
    }

    if (skills.length >= 30) {
      setErrorMsg("You can add up to 30 skills.");
      return;
    }

    setSkills((previous) => [...previous, value]);
    setSkillInput("");
    setErrorMsg(null);
  };

  const handleRemoveSkill = (skillToRemove: string) => {
    setSkills((previous) =>
      previous.filter((skill) => skill !== skillToRemove),
    );
  };

  // Add and remove learning interests
  const handleAddInterest = () => {
    const value = interestInput.trim();

    if (!value) return;

    if (
      learningInterests.some(
        (interest) => interest.toLowerCase() === value.toLowerCase(),
      )
    ) {
      setInterestInput("");
      return;
    }

    if (learningInterests.length >= 20) {
      setErrorMsg("You can add up to 20 learning interests.");
      return;
    }

    setLearningInterests((previous) => [...previous, value]);
    setInterestInput("");
    setErrorMsg(null);
  };

  const handleRemoveInterest = (interestToRemove: string) => {
    setLearningInterests((previous) =>
      previous.filter((interest) => interest !== interestToRemove),
    );
  };

  // Close photo modal
  const closePhotoModal = () => {
    if (photoSaving) return;

    setPhotoModalOpen(false);
    setPhotoFile(null);
    setPhotoError(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const openPhotoModal = () => {
    setPhotoFile(null);
    setPhotoError(null);
    setPhotoNotice(null);
    setPhotoModalOpen(true);
  };

  // Validate selected photo
  const handlePhotoSelect = (file?: File) => {
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/png", "image/webp"];

    if (!allowedTypes.includes(file.type)) {
      setPhotoError("Please select a JPG, PNG or WEBP image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setPhotoError("Image size must be less than 5 MB.");
      return;
    }

    setPhotoError(null);
    setPhotoFile(file);
  };

  // Save profile photo
  const handlePhotoSave = async () => {
    if (!photoFile) {
      setPhotoError("Please select a photo first.");
      return;
    }

    setPhotoSaving(true);
    setPhotoError(null);

    try {
      const formData = new FormData();
      formData.append("profile_picture", photoFile);

      const updatedProfile = await updateLearnerProfile(formData);

      setProfile(updatedProfile);
      setPhotoFile(null);
      setPhotoModalOpen(false);
      setPhotoNotice("Profile picture updated successfully.");

      await refreshUserProfile();
    } catch (error) {
      setPhotoError(
        error instanceof Error
          ? error.message
          : "Unable to update profile picture.",
      );
    } finally {
      setPhotoSaving(false);
    }
  };

  // Remove profile photo
  const handlePhotoRemove = async () => {
    if (!profile?.profile_picture) return;

    setPhotoSaving(true);
    setPhotoError(null);

    try {
      const updatedProfile = await updateLearnerProfile({
        profile_picture: null,
      });

      setProfile(updatedProfile);
      setPhotoFile(null);
      setPhotoModalOpen(false);
      setPhotoNotice("Profile picture removed successfully.");

      await refreshUserProfile();
    } catch (error) {
      setPhotoError(
        error instanceof Error
          ? error.message
          : "Unable to remove profile picture.",
      );
    } finally {
      setPhotoSaving(false);
    }
  };

  // Save complete learner profile
  const handleSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!fullName.trim()) {
      setErrorMsg("Full name cannot be empty.");
      setSavedNotice(false);
      return;
    }

    if (!headline.trim()) {
      setErrorMsg("Learning headline cannot be empty.");
      setSavedNotice(false);
      return;
    }

    setSaving(true);
    setErrorMsg(null);
    setSavedNotice(false);

    try {
      const formData = new FormData();

      formData.append("full_name", fullName.trim());
      formData.append("headline", headline.trim());
      formData.append("location", location.trim());
      formData.append("primary_track", primaryTrack);
      formData.append("occupation", occupation.trim());
      formData.append("skills", JSON.stringify(skills));
      formData.append(
        "learning_interests",
        JSON.stringify(learningInterests),
      );
      formData.append("bio", bio.trim());
      formData.append("linkedin_url", linkedinUrl.trim());
      formData.append("github_url", githubUrl.trim());

      const updatedProfile = await updateLearnerProfile(formData);

      setProfile(updatedProfile);
      setFullName(updatedProfile.full_name);
      setOccupation(updatedProfile.occupation || "");
      setSkills(updatedProfile.skills || []);
      setLearningInterests(updatedProfile.learning_interests || []);

      await refreshUserProfile();

      setSavedNotice(true);
      window.setTimeout(() => setSavedNotice(false), 3000);
    } catch (error) {
      setErrorMsg(
        error instanceof Error
          ? error.message
          : "Unable to save profile changes.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Learner Portal · Account"
        title="Profile"
        description="Manage your learner identity and professional learning profile."
      />

      {photoNotice && (
        <div className="flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 px-3.5 py-2.5 text-xs font-semibold text-green-700">
          <CheckCircle2 className="size-4" />
          {photoNotice}
          <button
            type="button"
            className="ml-auto text-green-700 hover:text-green-900"
            onClick={() => setPhotoNotice(null)}
            aria-label="Dismiss notification"
          >
            <X className="size-4" />
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Learner profile summary */}
        <Card className="border-[#E2E8F0] bg-white lg:col-span-4">
          <CardContent className="space-y-4 p-6">
            <div className="flex items-center gap-3">
              <div className="relative shrink-0">
                {profile?.profile_picture ? (
                  <img
                    src={profile.profile_picture}
                    alt="Learner profile"
                    className="size-16 rounded-2xl object-cover"
                  />
                ) : (
                  <div className="flex size-16 items-center justify-center rounded-2xl bg-[#6D28D9] text-white">
                    <User className="size-7" />
                  </div>
                )}

                <button
                  type="button"
                  onClick={openPhotoModal}
                  title="Change profile picture"
                  aria-label="Change profile picture"
                  className="absolute -bottom-2 -right-2 flex size-8 items-center justify-center rounded-full border-2 border-white bg-[#6D28D9] text-white shadow-md transition hover:bg-[#5B21B6]"
                >
                  <Camera className="size-4" />
                </button>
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
                  {primaryTrack || "Not selected"}
                </span>
              </p>
              <p>
                <span className="text-[#64748B]">Profile Completion: </span>
                <span className="font-semibold text-[#171717]">
                  {profile?.profile_completion ?? 0}%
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
                  {user?.created_at
                    ? formatShortDate(user.created_at)
                    : "Active"}
                </span>
              </p>
            </div>
          </CardContent>
        </Card>

        {/* Learner profile form */}
        <Card className="border-[#E2E8F0] bg-white lg:col-span-8">
          <CardHeader>
            <CardTitle className="text-base font-bold text-[#171717]">
              Learning Bio &amp; Focus Area
            </CardTitle>
          </CardHeader>

          <CardContent>
            {loading ? (
              <p className="py-6 text-sm text-[#64748B]">
                Loading your profile...
              </p>
            ) : (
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
                    <span>Profile saved successfully.</span>
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="learner-full-name">Full Name</Label>
                    <Input
                      id="learner-full-name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      maxLength={150}
                      required
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="learner-location">Location</Label>
                    <Input
                      id="learner-location"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      maxLength={150}
                    />
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="learner-headline">Learning Headline</Label>
                  <Input
                    id="learner-headline"
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    maxLength={180}
                    placeholder="e.g. Aspiring Full Stack Developer"
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="learner-track">Primary Learning Track</Label>
                  <Select
                    id="learner-track"
                    value={primaryTrack}
                    onChange={(e) => setPrimaryTrack(e.target.value)}
                  >
                    <option value="">Select a learning track</option>
                    {DEMO_LEARNING_TRACKS.map((track) => (
                      <option key={track.id} value={track.title}>
                        {track.title}
                      </option>
                    ))}
                  </Select>
                </div>

                {/* Occupation */}
                <div className="space-y-1.5">
                  <Label htmlFor="learner-occupation">Occupation</Label>
                  <Input
                    id="learner-occupation"
                    value={occupation}
                    onChange={(e) => setOccupation(e.target.value)}
                    maxLength={150}
                    placeholder="e.g. Student, Software Developer"
                  />
                </div>

                {/* Skills */}
                <div className="space-y-2">
                  <Label htmlFor="learner-skill-input">Skills</Label>

                  <div className="flex gap-2">
                    <Input
                      id="learner-skill-input"
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      maxLength={60}
                      placeholder="e.g. Python, React, SQL"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddSkill();
                        }
                      }}
                    />

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleAddSkill}
                    >
                      Add
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {skills.map((skill) => (
                      <span
                        key={skill}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#DCC8F5] bg-[#F4ECFC] px-3 py-1.5 text-xs font-medium text-[#7136B8]"
                      >
                        {skill}
                        <button
                          type="button"
                          onClick={() => handleRemoveSkill(skill)}
                          aria-label={`Remove ${skill}`}
                          className="rounded-full hover:text-red-600"
                        >
                          <X className="size-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>

                  <p className="text-xs text-[#64748B]">
                    Add up to 30 skills.
                  </p>
                </div>

                {/* Learning Interests */}
                <div className="space-y-2">
                  <Label htmlFor="learner-interest-input">
                    Learning Interests
                  </Label>

                  <div className="flex gap-2">
                    <Input
                      id="learner-interest-input"
                      value={interestInput}
                      onChange={(e) => setInterestInput(e.target.value)}
                      maxLength={60}
                      placeholder="e.g. Web Development, Data Science"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddInterest();
                        }
                      }}
                    />

                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleAddInterest}
                    >
                      Add
                    </Button>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {learningInterests.map((interest) => (
                      <span
                        key={interest}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[#DCC8F5] bg-[#F4ECFC] px-3 py-1.5 text-xs font-medium text-[#7136B8]"
                      >
                        {interest}
                        <button
                          type="button"
                          onClick={() => handleRemoveInterest(interest)}
                          aria-label={`Remove ${interest}`}
                          className="rounded-full hover:text-red-600"
                        >
                          <X className="size-3.5" />
                        </button>
                      </span>
                    ))}
                  </div>

                  <p className="text-xs text-[#64748B]">
                    Add up to 20 learning interests.
                  </p>
                </div>

                {/* Learning Bio */}
                <div className="space-y-1.5">
                  <Label htmlFor="learner-bio">Learning Bio</Label>
                  <Textarea
                    id="learner-bio"
                    rows={4}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    maxLength={1000}
                    placeholder="Tell us about your learning interests..."
                  />
                </div>

                {/* Professional Links */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="learner-linkedin">LinkedIn URL</Label>
                    <Input
                      id="learner-linkedin"
                      type="url"
                      value={linkedinUrl}
                      onChange={(e) => setLinkedinUrl(e.target.value)}
                      placeholder="https://linkedin.com/in/..."
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="learner-github">GitHub URL</Label>
                    <Input
                      id="learner-github"
                      type="url"
                      value={githubUrl}
                      onChange={(e) => setGithubUrl(e.target.value)}
                      placeholder="https://github.com/..."
                    />
                  </div>
                </div>

                {/* Form actions */}
                <div className="flex flex-wrap items-center gap-3">
                  <Button type="submit" size="sm" disabled={saving}>
                    <Save className="size-4" />
                    <span>
                      {saving ? "Saving..." : "Save Profile Changes"}
                    </span>
                  </Button>

                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => setShowPublicPreview(true)}
                  >
                    Preview Public Profile
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Public Profile Preview Modal */}
      {showPublicPreview && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowPublicPreview(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="public-preview-title"
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-[#E2E8F0] p-5">
              <div>
                <h2
                  id="public-preview-title"
                  className="text-lg font-bold text-[#171717]"
                >
                  Public Profile Preview
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Preview how your learner profile may appear to others.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowPublicPreview(false)}
                className="rounded-lg p-2 text-[#64748B] hover:bg-[#F1F5F9]"
                aria-label="Close preview"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="max-h-[70vh] space-y-5 overflow-y-auto p-6">
              <div className="flex items-center gap-4">
                {currentPhoto ? (
                  <img
                    src={currentPhoto}
                    alt="Learner"
                    className="size-20 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex size-20 items-center justify-center rounded-full bg-[#F4ECFC] text-[#7136B8]">
                    <User className="size-9" />
                  </div>
                )}

                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-[#171717]">
                    {fullName || "Learner Name"}
                  </h3>
                  <p className="mt-1 text-sm text-[#7136B8]">
                    {headline || "Learning Headline"}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B]">
                    {location || "Location not provided"}
                  </p>
                </div>
              </div>

              <div className="rounded-xl bg-[#F8FAFC] p-4">
                <p className="text-xs font-bold text-[#171717]">About</p>
                <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-[#64748B]">
                  {bio || "No learning bio added yet."}
                </p>
              </div>

              <div>
                <p className="text-xs font-bold text-[#171717]">
                  Primary Learning Track
                </p>
                <p className="mt-2 inline-flex rounded-full bg-[#F4ECFC] px-3 py-1.5 text-xs font-semibold text-[#7136B8]">
                  {primaryTrack || "Not selected"}
                </p>
              </div>

              {occupation && (
                <div>
                  <p className="text-xs font-bold text-[#171717]">
                    Occupation
                  </p>
                  <p className="mt-2 text-sm text-[#64748B]">
                    {occupation}
                  </p>
                </div>
              )}

              {skills.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-[#171717]">Skills</p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {skills.map((skill) => (
                      <span
                        key={skill}
                        className="rounded-full bg-[#F4ECFC] px-3 py-1.5 text-xs font-medium text-[#7136B8]"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {learningInterests.length > 0 && (
                <div>
                  <p className="text-xs font-bold text-[#171717]">
                    Learning Interests
                  </p>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {learningInterests.map((interest) => (
                      <span
                        key={interest}
                        className="rounded-full bg-[#F4ECFC] px-3 py-1.5 text-xs font-medium text-[#7136B8]"
                      >
                        {interest}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <p className="text-xs font-bold text-[#171717]">
                  Professional Links
                </p>

                <div className="mt-3 flex flex-wrap gap-3">
                  {linkedinUrl && (
                    <a
                      href={linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-[#7136B8] hover:underline"
                    >
                      LinkedIn ↗
                    </a>
                  )}

                  {githubUrl && (
                    <a
                      href={githubUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sm font-medium text-[#7136B8] hover:underline"
                    >
                      GitHub ↗
                    </a>
                  )}

                  {!linkedinUrl && !githubUrl && (
                    <p className="text-xs text-[#64748B]">
                      No professional links added.
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="border-t border-[#E2E8F0] p-4 text-right">
              <Button
                type="button"
                size="sm"
                onClick={() => setShowPublicPreview(false)}
              >
                Close Preview
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Profile Picture Modal */}
      {photoModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              closePhotoModal();
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="photo-modal-title"
            className="w-full max-w-md rounded-2xl border border-[#E2E8F0] bg-white p-6 shadow-2xl"
          >
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h2
                  id="photo-modal-title"
                  className="text-lg font-bold text-[#171717]"
                >
                  Profile Picture
                </h2>
                <p className="mt-1 text-xs text-[#64748B]">
                  Update your learner account photo.
                </p>
              </div>

              <button
                type="button"
                onClick={closePhotoModal}
                disabled={photoSaving}
                aria-label="Close dialog"
                className="rounded-lg p-2 text-[#64748B] transition hover:bg-[#F1F5F9]"
              >
                <X className="size-5" />
              </button>
            </div>

            <div className="flex flex-col items-center rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-6">
              {currentPhoto ? (
                <img
                  src={currentPhoto}
                  alt="Profile picture preview"
                  className="size-32 rounded-full border-4 border-white object-cover shadow-md"
                />
              ) : (
                <div className="flex size-32 items-center justify-center rounded-full border-4 border-white bg-[#EDE9FE] text-[#6D28D9] shadow-md">
                  <User className="size-14" />
                </div>
              )}

              <p className="mt-4 text-sm font-semibold text-[#171717]">
                {photoFile ? "New photo preview" : "Your profile photo"}
              </p>
              <p className="mt-1 text-center text-xs text-[#64748B]">
                JPG, PNG or WEBP · Maximum 5 MB
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(event) => {
                handlePhotoSelect(event.target.files?.[0]);
                event.target.value = "";
              }}
            />

            {photoError && (
              <p
                role="alert"
                className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-600"
              >
                {photoError}
              </p>
            )}

            <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <Button
                type="button"
                size="sm"
                variant="outline"
                disabled={photoSaving}
                onClick={() => fileInputRef.current?.click()}
              >
                <ImagePlus className="size-4" />
                <span>
                  {profile?.profile_picture ? "Change Photo" : "Select Photo"}
                </span>
              </Button>

              <Button
                type="button"
                size="sm"
                disabled={!photoFile || photoSaving}
                onClick={handlePhotoSave}
              >
                <Save className="size-4" />
                <span>{photoSaving ? "Saving..." : "Save Photo"}</span>
              </Button>
            </div>

            {profile?.profile_picture && (
              <button
                type="button"
                disabled={photoSaving}
                onClick={handlePhotoRemove}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold text-red-600 transition hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 className="size-4" />
                Remove Profile Picture
              </button>
            )}

            <button
              type="button"
              disabled={photoSaving}
              onClick={closePhotoModal}
              className="mt-2 w-full rounded-lg py-2 text-xs font-medium text-[#64748B] transition hover:bg-[#F1F5F9]"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
