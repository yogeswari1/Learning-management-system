import { useEffect, useState, type FormEvent } from "react";
import { Link, useParams } from "react-router-dom";
import {
  AlertCircle,
  CheckCircle2,
  FileText,
  FolderPlus,
  Paperclip,
  Plus,
  Send,
  Trash2,
  Video,
} from "lucide-react";

import { CourseStatusBadge } from "@/components/courses/CourseStatusBadge";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { InstructorSecondaryNavigation } from "@/pages/instructor/InstructorSecondaryNavigation";
import {
  createCourseLecture,
  createCourseSection,
  deleteCourseLecture,
  deleteCourseSection,
  fetchInstructorCourses,
  submitInstructorCourseForReview,
  type InstructorCourseRecord,
} from "@/lib/instructors-api";

export function InstructorCurriculumPage() {
  const { id } = useParams<{ id: string }>();
  const [courses, setCourses] = useState<InstructorCourseRecord[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState(id ?? "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [newSectionTitle, setNewSectionTitle] = useState("");
  const [addingSection, setAddingSection] = useState(false);

  const [activeSectionId, setActiveSectionId] = useState("");
  const [lectureTitle, setLectureTitle] = useState("");
  const [lectureType, setLectureType] = useState<"video" | "article" | "resource">(
    "video"
  );
  const [videoUrl, setVideoUrl] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("12");
  const [resourceTitle, setResourceTitle] = useState("");
  const [resourceUrl, setResourceUrl] = useState("");
  const [isFreePreview, setIsFreePreview] = useState(false);
  const [addingLecture, setAddingLecture] = useState(false);

  async function refreshCourses(preferredId?: string) {
    setError(null);
    try {
      const res = await fetchInstructorCourses();
      const list = res.results ?? [];
      setCourses(list);
      const nextId =
        preferredId ||
        (selectedCourseId && list.some((c) => c.id === selectedCourseId)
          ? selectedCourseId
          : list[0]?.id ?? "");
      setSelectedCourseId(nextId);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load courses.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let active = true;
    fetchInstructorCourses()
      .then((res) => {
        if (!active) return;
        const list = res.results ?? [];
        setCourses(list);
        const nextId = id || list[0]?.id || "";
        setSelectedCourseId(nextId);
        setError(null);
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Unable to load courses.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const activeCourse =
    courses.find((c) => c.id === selectedCourseId) ?? null;

  async function handleAddSection(e: FormEvent) {
    e.preventDefault();
    if (!activeCourse || !newSectionTitle.trim()) return;
    setAddingSection(true);
    setError(null);
    setFeedback(null);
    try {
      const sec = await createCourseSection(
        activeCourse.id,
        newSectionTitle.trim()
      );
      setNewSectionTitle("");
      setActiveSectionId(sec.id);
      setFeedback(`Added section "${sec.title}".`);
      await refreshCourses(activeCourse.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add section.");
    } finally {
      setAddingSection(false);
    }
  }

  async function handleAddLecture(e: FormEvent) {
    e.preventDefault();
    const targetSection =
      activeSectionId || activeCourse?.sections[0]?.id || "";
    if (!targetSection || !lectureTitle.trim()) {
      setError("Select a section and enter a lecture title.");
      return;
    }
    if (videoUrl.trim() && !/^https?:\/\/\S+$/i.test(videoUrl.trim())) {
      setError("Video URL must start with http:// or https://.");
      return;
    }
    if (resourceUrl.trim() && !/^https?:\/\/\S+$/i.test(resourceUrl.trim())) {
      setError("Attachment URL must start with http:// or https://.");
      return;
    }
    setAddingLecture(true);
    setError(null);
    setFeedback(null);
    try {
      await createCourseLecture(targetSection, {
        title: lectureTitle.trim(),
        lecture_type: lectureType,
        video_url: videoUrl.trim(),
        duration_minutes: Math.max(0, Number.parseInt(durationMinutes, 10) || 0),
        resource_title: resourceTitle.trim(),
        resource_url: resourceUrl.trim(),
        is_free_preview: isFreePreview,
      });
      setLectureTitle("");
      setVideoUrl("");
      setResourceTitle("");
      setResourceUrl("");
      setIsFreePreview(false);
      setFeedback("Lecture added to curriculum.");
      await refreshCourses(activeCourse?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not add lecture.");
    } finally {
      setAddingLecture(false);
    }
  }

  async function handleDeleteLecture(lectureId: string) {
    setError(null);
    setFeedback(null);
    try {
      await deleteCourseLecture(lectureId);
      setFeedback("Lecture removed.");
      await refreshCourses(activeCourse?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove lecture.");
    }
  }

  async function handleDeleteSection(sectionId: string, title: string) {
    setError(null);
    setFeedback(null);
    try {
      await deleteCourseSection(sectionId);
      if (activeSectionId === sectionId) {
        setActiveSectionId("");
      }
      setFeedback(`Removed section "${title}".`);
      await refreshCourses(activeCourse?.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not remove section.");
    }
  }

  async function handleSubmitCourse() {
    if (!activeCourse) return;
    setError(null);
    setFeedback(null);
    try {
      await submitInstructorCourseForReview(activeCourse.id);
      setFeedback(`"${activeCourse.title}" submitted for Super Admin review.`);
      await refreshCourses(activeCourse.id);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not submit course."
      );
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Curriculum Builder"
        title="Course Curriculum & Media"
        description="Structure sections, upload video links, downloadable guides, and preview lessons before submitting courses for approval."
        actions={
          activeCourse &&
          (activeCourse.status === "draft" ||
            activeCourse.status === "rejected") && (
            <Button
              type="button"
              size="sm"
              onClick={handleSubmitCourse}
              className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
            >
              <Send className="mr-1.5 h-3.5 w-3.5" />
              Submit Course for Review
            </Button>
          )
        }
      />
      <InstructorSecondaryNavigation section="courses" />

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {feedback && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {loading ? (
        <Card>
          <CardContent className="p-6 text-sm text-[#64748B]">
            Loading curriculum workspace...
          </CardContent>
        </Card>
      ) : courses.length === 0 ? (
        <Card>
          <CardContent className="p-8 text-center">
            <p className="text-sm font-semibold text-[#171717]">
              Create a course draft first to manage curriculum sections
            </p>
            <Link
              to="/instructor/courses/new"
              className={buttonVariants({
                size: "sm",
                className: "mt-3 bg-[#6D28D9] text-white hover:bg-[#5B21B6]",
              })}
            >
              Create New Course
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          <Card>
            <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex-1 space-y-1">
                <label className="text-xs font-semibold text-[#64748B]">
                  Active Course
                </label>
                <select
                  value={selectedCourseId}
                  onChange={(e) => {
                    setSelectedCourseId(e.target.value);
                    setActiveSectionId("");
                  }}
                  className="h-9 w-full max-w-md rounded-md border border-[#E2E8F0] bg-white px-3 text-sm font-medium text-[#171717]"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>
              {activeCourse && (
                <CourseStatusBadge status={activeCourse.status} />
              )}
            </CardContent>
          </Card>

          {activeCourse && (
            <div className="grid gap-5 lg:grid-cols-3">
              {/* Left 2 cols: existing sections & lectures */}
              <div className="space-y-4 lg:col-span-2">
                <form
                  onSubmit={handleAddSection}
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white p-4"
                >
                  <Input
                    value={newSectionTitle}
                    onChange={(e) => setNewSectionTitle(e.target.value)}
                    placeholder="New section title (e.g., Module 1: Foundations)"
                    className="flex-1"
                  />
                  <Button
                    type="submit"
                    disabled={addingSection || !newSectionTitle.trim()}
                    variant="outline"
                  >
                    <FolderPlus className="mr-1.5 h-4 w-4" />
                    Add Section
                  </Button>
                </form>

                {activeCourse.sections.length === 0 ? (
                  <Card>
                    <CardContent className="p-6 text-center text-xs text-[#64748B]">
                      No sections yet. Add your first section above, then attach
                      video lectures, articles, or downloadable resources.
                    </CardContent>
                  </Card>
                ) : (
                  activeCourse.sections.map((section, idx) => (
                    <Card key={section.id}>
                      <CardHeader className="flex flex-row items-center justify-between border-b border-[#E2E8F0] bg-[#F8FAFC] py-3">
                        <CardTitle className="text-sm font-bold text-[#171717]">
                          Section {idx + 1}: {section.title}
                        </CardTitle>
                        <div className="flex items-center gap-2">
                          <Badge variant="outline" className="text-[11px]">
                            {section.lectures.length} lectures
                          </Badge>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Delete section ${section.title}`}
                            onClick={() =>
                              handleDeleteSection(section.id, section.title)
                            }
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
                      </CardHeader>
                      <CardContent className="divide-y divide-[#E2E8F0] p-0">
                        {section.lectures.length === 0 ? (
                          <p className="p-4 text-xs text-[#64748B]">
                            No lectures added to this section yet.
                          </p>
                        ) : (
                          section.lectures.map((lec) => (
                            <div
                              key={lec.id}
                              className="flex items-center justify-between gap-3 px-4 py-3 text-sm"
                            >
                              <div className="flex min-w-0 items-center gap-2.5">
                                {lec.lecture_type === "video" ? (
                                  <Video className="h-4 w-4 shrink-0 text-[#6D28D9]" />
                                ) : lec.lecture_type === "resource" ? (
                                  <Paperclip className="h-4 w-4 shrink-0 text-[#0F766E]" />
                                ) : (
                                  <FileText className="h-4 w-4 shrink-0 text-[#475569]" />
                                )}
                                <div className="min-w-0">
                                  <p className="truncate font-medium text-[#171717]">
                                    {lec.title}
                                  </p>
                                  <p className="text-[11px] text-[#64748B]">
                                    {lec.lecture_type} · {lec.duration_minutes}{" "}
                                    min
                                    {lec.is_free_preview
                                      ? " · Free preview"
                                      : ""}
                                  </p>
                                </div>
                              </div>
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon"
                                aria-label={`Delete ${lec.title}`}
                                onClick={() => handleDeleteLecture(lec.id)}
                              >
                                <Trash2 className="h-4 w-4 text-red-600" />
                              </Button>
                            </div>
                          ))
                        )}
                      </CardContent>
                    </Card>
                  ))
                )}
              </div>

              {/* Right col: Add lecture form */}
              <Card className="h-fit">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm font-bold text-[#171717]">
                    Add Lecture / Resource
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleAddLecture} className="space-y-3">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#171717]">
                        Target Section
                      </label>
                      <select
                        value={
                          activeSectionId || activeCourse.sections[0]?.id || ""
                        }
                        onChange={(e) => setActiveSectionId(e.target.value)}
                        className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-2.5 text-sm"
                        disabled={activeCourse.sections.length === 0}
                      >
                        {activeCourse.sections.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#171717]">
                        Lecture Title *
                      </label>
                      <Input
                        value={lectureTitle}
                        onChange={(e) => setLectureTitle(e.target.value)}
                        placeholder="e.g., Component State Patterns"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#171717]">
                          Format
                        </label>
                        <select
                          value={lectureType}
                          onChange={(e) =>
                            setLectureType(
                              e.target.value as "video" | "article" | "resource"
                            )
                          }
                          className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-2.5 text-sm"
                        >
                          <option value="video">Video</option>
                          <option value="article">Article</option>
                          <option value="resource">Resource</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-xs font-semibold text-[#171717]">
                          Minutes
                        </label>
                        <Input
                          type="number"
                          min="0"
                          value={durationMinutes}
                          onChange={(e) => setDurationMinutes(e.target.value)}
                        />
                      </div>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#171717]">
                        Video / Stream URL
                      </label>
                      <Input
                        value={videoUrl}
                        onChange={(e) => setVideoUrl(e.target.value)}
                        placeholder="https://..."
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#171717]">
                        Attachment Name
                      </label>
                      <Input
                        value={resourceTitle}
                        onChange={(e) => setResourceTitle(e.target.value)}
                        placeholder="Slides PDF / Starter Code"
                      />
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-[#171717]">
                        Attachment URL
                      </label>
                      <Input
                        value={resourceUrl}
                        onChange={(e) => setResourceUrl(e.target.value)}
                        placeholder="https://..."
                      />
                    </div>

                    <label className="flex items-center gap-2 text-xs text-[#475569]">
                      <input
                        type="checkbox"
                        checked={isFreePreview}
                        onChange={(e) => setIsFreePreview(e.target.checked)}
                      />
                      Allow free public preview
                    </label>

                    <Button
                      type="submit"
                      disabled={
                        addingLecture || activeCourse.sections.length === 0
                      }
                      className="w-full bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                    >
                      <Plus className="mr-1.5 h-4 w-4" />
                      {addingLecture ? "Adding..." : "Add Lecture"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}
