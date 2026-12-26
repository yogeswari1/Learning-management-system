import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Circle,
  ClipboardList,
  Clock,
  Code2,
  FileCheck2,
  Pause,
  Play,
  PlayCircle,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useEmployeeLearningTracker } from "@/hooks/useEmployeeLearningTracker";

import { CodingExerciseWorkspace } from "@/components/courses/CodingExerciseWorkspace";
import { EmptyState } from "@/components/shared/EmptyState";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { getBackendCourseId } from "@/data/demoCourseBackendMap";
import {
  appendDemoAttendance,
  useDemoPlatformStore,
} from "@/data/demoPlatformStore";
import { computeEnrollmentStats } from "@/data/learnerDemoData";

import {
  fetchLearnerCourseContent,
  markLessonComplete,
  markLessonIncomplete,
  recordLectureActivity,
  type LearnerCourseContentResponse,
} from "@/lib/subscriptions-api";
import {
  fetchLearnerCourseExercises,
  type LearnerCodingExerciseRecord,
} from "@/lib/coding-exercises-api";
import { fetchCourseById, type CourseRecord } from "@/lib/courses-api";
import { cn } from "@/lib/utils";

/** Focused Course Player with theater stage, expandable curriculum modules, and circular mobile play button. */
export function LearnerCoursePlayerPage() {
  const { courseId = "" } = useParams();
  useEmployeeLearningTracker(courseId);
  const backendCourseId =
    getBackendCourseId(courseId) ??
    (/^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(courseId)
      ? courseId
      : null);

  if (backendCourseId) {
    return (
      <BackendCoursePlayer
        courseId={backendCourseId}
        routeCourseId={courseId}
      />
    );
  }

  return <DemoCoursePlayer courseId={courseId} />;
}

const VIDEO_PROGRESS_MILESTONES = [25, 50, 75, 90, 100] as const;

function BackendCoursePlayer({
  courseId,
  routeCourseId,
}: {
  courseId: string;
  routeCourseId: string;
}) {
  const [content, setContent] =
    useState<LearnerCourseContentResponse | null>(null);
  const [savingLectureId, setSavingLectureId] =
    useState<string | null>(null);
  const [progressError, setProgressError] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selectedLectureId, setSelectedLectureId] = useState<string | null>(
    null
  );

  // Per-lecture playback tracking refs (in-memory only, no localStorage).
  // Prevents page visits, single play clicks, and seek jumps from recording noise.
  const playbackRef = useRef<{
    lectureId: string | null;
    lastTime: number | null;
    accumulatedSeconds: number;
    startedSent: Set<string>;
    milestonesSent: Set<string>;
  }>({
    lectureId: null,
    lastTime: null,
    accumulatedSeconds: 0,
    startedSent: new Set(),
    milestonesSent: new Set(),
  });

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");

    fetchLearnerCourseContent(courseId)
      .then((result) => {
        if (active) {
          setContent(result);
          setSelectedLectureId(
            result.sections[0]?.lectures[0]?.id ?? null
          );
        }
      })
      .catch((cause: unknown) => {
        if (active) {
          setContent(null);
          setError(
            cause instanceof Error
              ? cause.message
              : "Unable to load course content."
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [courseId]);

  const lectures = content?.sections.flatMap((section) =>
    section.lectures.map((lecture) => ({
      ...lecture,
      sectionTitle: section.title,
    }))
  ) ?? [];
  const activeLecture =
    lectures.find((lecture) => lecture.id === selectedLectureId) ??
    lectures[0];

  const completedLectureIds =
    content?.completed_lecture_ids ?? [];

  function resetVideoTrackingForLecture(lectureId: string) {
    if (playbackRef.current.lectureId !== lectureId) {
      playbackRef.current.lectureId = lectureId;
      playbackRef.current.lastTime = null;
      playbackRef.current.accumulatedSeconds = 0;
    }
  }

  function sendLectureStarted(lectureId: string, watchSeconds = 0) {
    if (!content?.has_full_access) return;
    if (playbackRef.current.startedSent.has(lectureId)) return;
    playbackRef.current.startedSent.add(lectureId);

    void recordLectureActivity(courseId, lectureId, {
      activity_type: "lecture_started",
      watch_seconds: Math.max(0, Math.round(watchSeconds)),
    }).catch(() => {
      // Allow retry later in the same session if request failed.
      playbackRef.current.startedSent.delete(lectureId);
    });
  }

  function sendVideoMilestone(
    lectureId: string,
    milestone: (typeof VIDEO_PROGRESS_MILESTONES)[number],
    watchSeconds: number
  ) {
    if (!content?.has_full_access) return;
    const key = `${lectureId}:${milestone}`;
    if (playbackRef.current.milestonesSent.has(key)) return;
    playbackRef.current.milestonesSent.add(key);

    void recordLectureActivity(courseId, lectureId, {
      activity_type: "video_progress",
      progress_milestone: milestone,
      watch_seconds: Math.max(5, Math.round(watchSeconds)),
    }).catch(() => {
      playbackRef.current.milestonesSent.delete(key);
    });
  }

  function handleVideoTimeUpdate(
    lectureId: string,
    videoEl: HTMLVideoElement
  ) {
    if (!content?.has_full_access) return;
    resetVideoTrackingForLecture(lectureId);

    const currentTime = Number.isFinite(videoEl.currentTime)
      ? videoEl.currentTime
      : 0;
    const duration = Number.isFinite(videoEl.duration) ? videoEl.duration : 0;

    if (playbackRef.current.lastTime !== null && !videoEl.paused) {
      const delta = currentTime - playbackRef.current.lastTime;
      // Only count continuous forward playback (ignore large seeks/jumps).
      if (delta > 0 && delta <= 3) {
        playbackRef.current.accumulatedSeconds += delta;
      }
    }
    playbackRef.current.lastTime = currentTime;

    const watched = playbackRef.current.accumulatedSeconds;
    const startThreshold =
      duration > 0
        ? Math.min(15, Math.max(5, Math.floor(duration * 0.1)))
        : 15;

    if (watched >= startThreshold) {
      sendLectureStarted(lectureId, watched);
    }

    if (duration > 0 && watched >= 5) {
      const pct = (currentTime / duration) * 100;
      for (const milestone of VIDEO_PROGRESS_MILESTONES) {
        if (milestone < 100 && pct >= milestone) {
          sendVideoMilestone(lectureId, milestone, watched);
        }
      }
    }
  }

  function handleVideoEnded(lectureId: string) {
    if (!content?.has_full_access) return;
    resetVideoTrackingForLecture(lectureId);
    const watched = playbackRef.current.accumulatedSeconds;
    if (watched >= 5) {
      sendLectureStarted(lectureId, watched);
      sendVideoMilestone(lectureId, 100, watched);
    }
  }

  function handleSelectLecture(lecture: (typeof lectures)[number]) {
    setSelectedLectureId(lecture.id);
    resetVideoTrackingForLecture(lecture.id);
    // Do not treat video selection or initial load as meaningful learning.
    // For non-video lectures, explicit click into a different lecture counts as starting it.
    if (
      content?.has_full_access &&
      lecture.id !== activeLecture?.id &&
      (lecture.lecture_type !== "video" || !lecture.video_url)
    ) {
      sendLectureStarted(lecture.id, 0);
    }
  }

  async function handleLessonCompletion(lectureId: string) {
    if (!content?.has_full_access || savingLectureId) return;

    const isCompleted = completedLectureIds.includes(lectureId);

    setSavingLectureId(lectureId);
    setProgressError("");

    try {
      const result = isCompleted
        ? await markLessonIncomplete(courseId, lectureId)
        : await markLessonComplete(courseId, lectureId);

      setContent((previous) => {
        if (!previous) return previous;
        const fallbackIds = isCompleted
          ? previous.completed_lecture_ids.filter((id) => id !== lectureId)
          : Array.from(new Set([...previous.completed_lecture_ids, lectureId]));
        return {
          ...previous,
          completed_lecture_ids: result.completed_lecture_ids ?? fallbackIds,
          completed_lessons: result.completed_lessons,
          total_lessons: result.total_lessons,
          progress_percent: result.progress_percent,
        };
      });
    } catch (cause: unknown) {
      setProgressError(
        cause instanceof Error
          ? cause.message
          : "Unable to save lesson progress."
      );
    } finally {
      setSavingLectureId(null);
    }
  }

  if (loading) {
    return <p className="p-6 text-sm text-[#64748B]">Loading course content…</p>;
  }

  if (error || !content) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Unable to load course content"
        description={error || "The course content is unavailable."}
        action={
          <Link
            to={`/learn/courses/${encodeURIComponent(routeCourseId)}`}
            className={cn(buttonVariants({ size: "sm" }))}
          >
            View Course Details
          </Link>
        }
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 rounded-xl bg-[#171717] px-5 py-4 text-white sm:flex-row sm:items-center">
        <div className="space-y-1">
          <Link
            to={`/learn/courses/${encodeURIComponent(routeCourseId)}`}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#C4B5FD] hover:text-white"
          >
            <ArrowLeft className="size-3.5" />
            Course Details
          </Link>
          <h1 className="text-lg font-bold sm:text-xl">
            {content.course.title}
          </h1>
          <p className="text-xs text-slate-300">
            {content.access_source === "subscription"
              ? "Access provided by your active subscription"
              : content.has_full_access
                ? "Enrolled course access"
                : "Free preview"}
          </p>
        </div>

        {content.has_full_access && (
          <div className="min-w-[180px] space-y-1">
            <p className="text-sm font-semibold">
              {content.progress_percent ?? 0}% complete
            </p>
            <p className="text-xs text-slate-300">
              {content.completed_lessons ?? 0} of{" "}
              {content.total_lessons ?? 0} lessons completed
            </p>
            <ProgressBar
              value={content.progress_percent ?? 0}
            />
          </div>
        )}
      </div>

      <div className="grid min-w-0 gap-5 lg:grid-cols-12">
        <div className="min-w-0 space-y-4 lg:col-span-8">
          <Card className="overflow-hidden border-[#E2E8F0] bg-white py-0">
            {activeLecture?.lecture_type === "video" &&
            activeLecture.video_url ? (
              <video
                key={activeLecture.id}
                className="aspect-video w-full bg-black"
                controls
                preload="metadata"
                src={activeLecture.video_url}
                onPlay={(event) => {
                  resetVideoTrackingForLecture(activeLecture.id);
                  playbackRef.current.lastTime = event.currentTarget.currentTime;
                }}
                onSeeked={(event) => {
                  resetVideoTrackingForLecture(activeLecture.id);
                  playbackRef.current.lastTime = event.currentTarget.currentTime;
                }}
                onTimeUpdate={(event) =>
                  handleVideoTimeUpdate(activeLecture.id, event.currentTarget)
                }
                onEnded={() => handleVideoEnded(activeLecture.id)}
              >
                Your browser does not support video playback.
              </video>
            ) : (
              <div className="flex aspect-video items-center justify-center bg-[#171717] p-6 text-center text-sm text-white">
                {activeLecture
                  ? "This lecture does not have a video stream."
                  : content.has_full_access
                    ? "Course lessons have not been added yet."
                    : "No free-preview lessons are available."}
              </div>
            )}
            {activeLecture && (
              <CardContent className="space-y-3 p-5">
                <div>
                  <p className="text-xs text-[#64748B]">
                    {activeLecture.sectionTitle} ·{" "}
                    {activeLecture.duration_minutes} minutes
                  </p>
                  <h2 className="mt-1 text-base font-bold text-[#171717]">
                    {activeLecture.title}
                  </h2>
                </div>
                {activeLecture.content_summary && (
                  <p className="text-sm leading-relaxed text-[#64748B]">
                    {activeLecture.content_summary}
                  </p>
                )}
                {content.has_full_access && (
                  <div className="space-y-2">
                    <Button
                      type="button"
                      variant={
                        completedLectureIds.includes(activeLecture.id)
                          ? "outline"
                          : "default"
                      }
                      disabled={savingLectureId !== null}
                      onClick={() =>
                        handleLessonCompletion(activeLecture.id)
                      }
                    >
                      {completedLectureIds.includes(activeLecture.id) && (
                        <CheckCircle2 className="mr-2 size-4" />
                      )}

                      {savingLectureId === activeLecture.id
                        ? "Saving..."
                        : completedLectureIds.includes(activeLecture.id)
                          ? "Completed ? Mark Incomplete"
                          : "Mark Lesson Complete"}
                    </Button>

                    {progressError && (
                      <p className="text-sm text-red-600">
                        {progressError}
                      </p>
                    )}
                  </div>
                )}

                {activeLecture.resource_url && (
                  <a
                    className="text-sm font-semibold text-[#6D28D9] underline"
                    href={activeLecture.resource_url}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => sendLectureStarted(activeLecture.id, 0)}
                  >
                    {activeLecture.resource_title || "Open lecture resource"}
                  </a>
                )}
              </CardContent>
            )}
          </Card>
        </div>

        <div className="min-w-0 lg:col-span-4">
          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader className="border-b border-[#E2E8F0] pb-3">
              <CardTitle className="text-sm font-bold text-[#171717]">
                Course Content ({lectures.length} lessons)
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 p-3">
              {content.sections.map((section) => (
                <section key={section.id} className="space-y-1">
                  <h3 className="px-2 py-1 text-xs font-semibold text-[#64748B]">
                    {section.title}
                  </h3>
                  {section.lectures.map((lecture) => (
                    <button
                      key={lecture.id}
                      type="button"
                      onClick={() =>
                        handleSelectLecture({
                          ...lecture,
                          sectionTitle: section.title,
                        })
                      }
                      className={cn(
                        "flex w-full items-start gap-2 rounded-lg border p-2.5 text-left text-xs",
                        activeLecture?.id === lecture.id
                          ? "border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]"
                          : "border-[#E2E8F0] text-[#171717] hover:bg-[#F8FAFC]"
                      )}
                    >
                      {completedLectureIds.includes(lecture.id) ? (
                        <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-green-600" />
                      ) : (
                        <PlayCircle className="mt-0.5 size-4 shrink-0" />
                      )}
                      <span>
                        <span className="block font-semibold">
                          {lecture.title}
                        </span>
                        <span className="text-[11px] text-[#64748B]">
                          {lecture.duration_minutes} min
                        </span>
                      </span>
                    </button>
                  ))}
                </section>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function DemoCoursePlayer({ courseId }: { courseId: string }) {
  const { enrollments, toggleModuleComplete, enrollCourse } = useLearnerDemo();
  const { courses: demoStoreCourses } = useDemoPlatformStore();

  const demoCourse = demoStoreCourses.find((c) => c.id === courseId);
  const [liveCourse, setLiveCourse] = useState<CourseRecord | null>(null);
  const course = demoCourse ?? liveCourse;
  const backendCourseId = getBackendCourseId(courseId) ?? courseId;
  const enrollment = enrollments.find((e) => e.courseId === courseId);

  const [selectedLessonIndex, setSelectedLessonIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [curriculumExpanded, setCurriculumExpanded] = useState(true);
  const [sidebarTab, setSidebarTab] = useState<"curriculum" | "coding">("curriculum");
  const [selectedExerciseId, setSelectedExerciseId] = useState<string | null>(null);
  const [apiExercises, setApiExercises] = useState<
    LearnerCodingExerciseRecord[]
  >([]);
  const [exercisesLoading, setExercisesLoading] = useState(false);
  const [passedExerciseIds, setPassedExerciseIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    if (demoCourse || !courseId) return;
    let active = true;
    fetchCourseById(courseId)
      .then((res) => {
        if (active) setLiveCourse(res);
      })
      .catch(() => {
        if (active) setLiveCourse(null);
      });
    return () => {
      active = false;
    };
  }, [courseId, demoCourse]);

  useEffect(() => {
    if (!backendCourseId) return;
    let active = true;
    setExercisesLoading(true);
    setSelectedExerciseId(null);
    setSidebarTab("curriculum");
    fetchLearnerCourseExercises(backendCourseId)
      .then((items) => {
        if (active) setApiExercises(items);
      })
      .catch(() => {
        if (active) setApiExercises([]);
      })
      .finally(() => {
        if (active) setExercisesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [backendCourseId]);

  const codingExercises = useMemo(() => {
    return apiExercises;
  }, [apiExercises]);

  const curriculumItems = useMemo(() => {
    if (enrollment) {
      return enrollment.modules.map((mod) => ({
        id: mod.id,
        title: mod.title,
        durationLabel: mod.durationLabel,
        completed: mod.completed,
      }));
    }
    if (liveCourse) {
      return [
        {
          id: `live-intro-${liveCourse.id}`,
          title: `${liveCourse.title} — Course Overview`,
          durationLabel: `${Math.max(15, liveCourse.duration_minutes ?? 30)}m`,
          completed: false,
        },
      ];
    }
    return [];
  }, [enrollment, liveCourse]);

  if (!course) {
    return (
      <EmptyState
        icon={BookOpen}
        title="Course not found"
        description="The requested course could not be found in the demo catalog."
        action={
          <Link
            to="/learn/my-learning"
            className={cn(buttonVariants({ size: "sm" }))}
          >
            Back to My Learning
          </Link>
        }
      />
    );
  }

  if (!enrollment && !liveCourse) {
    return (
      <EmptyState
        icon={PlayCircle}
        title={`Enroll in ${course.title} to start learning`}
        description="Enroll in Demo Mode to unlock interactive lesson playback and module progress tracking."
        action={
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              onClick={() => enrollCourse(course.id)}
            >
              Enroll Now
            </Button>
            <Link
              to={`/learn/courses/${encodeURIComponent(course.id)}`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              View Course Details
            </Link>
          </div>
        }
      />
    );
  }

  const stats = enrollment
    ? computeEnrollmentStats(enrollment)
    : {
        totalModules: curriculumItems.length,
        completedModules: 0,
        progressPct: 0,
      };
  const safeIndex = Math.min(
    selectedLessonIndex,
    Math.max(0, curriculumItems.length - 1)
  );
  const activeLesson = curriculumItems[safeIndex];
  const activeCodingExercise =
    codingExercises.find((ex) => ex.id === selectedExerciseId) ?? null;

  const handleToggleLessonComplete = (moduleId: string) => {
    if (!enrollment) return;
    const target = enrollment.modules.find((m) => m.id === moduleId);
    const becomingComplete = target ? !target.completed : true;
    toggleModuleComplete(course.id, moduleId);
    if (becomingComplete) {
      appendDemoAttendance({
        courseTitle: course.title,
        activityType: "Lesson Completed",
        durationMinutes: 35,
      });
    }
  };

  return (
    <div className="space-y-4">
      {/* Focused Theater Top Bar */}
      <div className="flex flex-col justify-between gap-3 rounded-xl bg-[#171717] px-5 py-4 text-white sm:flex-row sm:items-center">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <Link
              to="/learn/my-learning"
              className="inline-flex items-center gap-1 font-semibold text-[#C4B5FD] hover:text-white"
            >
              <ArrowLeft className="size-3.5" />
              <span>My Learning</span>
            </Link>
            <span className="text-slate-500">/</span>
            <Badge variant="brand">{course.category}</Badge>
          </div>
          <h1 className="truncate text-lg font-bold text-white sm:text-xl">
            {course.title}
          </h1>
        </div>

        <div className="w-full space-y-1.5 sm:w-56">
          <div className="flex items-center justify-between text-xs text-slate-300">
            <span>Course Progress</span>
            <span className="font-semibold text-white tabular-nums">
              {stats.completedModules}/{stats.totalModules} lessons ({stats.progressPct}%)
            </span>
          </div>
          <ProgressBar
            value={stats.progressPct}
            showLabel={false}
            tone={stats.progressPct === 100 ? "success" : "brand"}
          />
        </div>
      </div>

      {/* Main Split Stage: Lesson Player + Expandable Curriculum Sidebar */}
      <div className="grid min-w-0 gap-5 lg:grid-cols-12">
        {/* Video / Lesson Stage or Coding Workspace */}
        <div className="min-w-0 space-y-4 lg:col-span-8">
          {activeCodingExercise ? (
            <div className="space-y-4">
              <CodingExerciseWorkspace
                courseId={backendCourseId}
                exercise={activeCodingExercise}
                onExercisePassed={(exId) =>
                  setPassedExerciseIds((prev) => ({ ...prev, [exId]: true }))
                }
              />
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-white px-4 py-3">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  onClick={() => setSelectedExerciseId(null)}
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Back to Video Lesson</span>
                </Button>
                <span className="text-xs text-[#64748B]">
                  Course Language: <strong className="uppercase text-[#171717]">{activeCodingExercise.language}</strong>
                </span>
              </div>
            </div>
          ) : (
            <Card className="overflow-hidden border-[#E2E8F0] bg-white py-0">
            <div className="relative aspect-video w-full overflow-hidden bg-gradient-to-br from-[#171717] via-[#2E1065] to-[#4C1D95] text-white">
              <div className="flex size-full flex-col items-center justify-center p-4 text-center sm:p-6">
                <button
                  type="button"
                  onClick={() => setIsPlaying((prev) => !prev)}
                  aria-label={isPlaying ? "Pause demo lesson" : "Play demo lesson"}
                  className="mb-3 flex h-14 w-14 shrink-0 aspect-square items-center justify-center rounded-full bg-[#6D28D9] text-white shadow-lg transition-transform hover:scale-105 hover:bg-[#5B21B6] sm:mb-4 sm:h-16 sm:w-16"
                >
                  {isPlaying ? (
                    <Pause className="size-6 sm:size-7" />
                  ) : (
                    <Play className="ml-0.5 size-6 sm:size-7" />
                  )}
                </button>
                <p className="text-[11px] font-bold tracking-wider text-[#DDD6FE] uppercase">
                  Lesson {safeIndex + 1} of {curriculumItems.length} ·{" "}
                  {activeLesson.durationLabel}
                </p>
                <h2 className="mt-1.5 max-w-xl text-base font-bold sm:text-xl">
                  {activeLesson.title}
                </h2>
                <p className="mt-1.5 text-xs text-slate-300">
                  {isPlaying
                    ? "Playing demo lesson stream (simulated video stage)"
                    : "Click play to preview lesson controls in Demo Mode"}
                </p>
              </div>
            </div>

            <CardContent className="space-y-4 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-[#171717]">
                    {safeIndex + 1}. {activeLesson.title}
                  </h3>
                  <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-[#64748B]">
                    <Clock className="size-3.5 text-[#6D28D9]" />
                    <span>Estimated duration: {activeLesson.durationLabel}</span>
                  </p>
                </div>

                <Button
                  type="button"
                  size="sm"
                  variant={activeLesson.completed ? "outline" : "default"}
                  onClick={() => handleToggleLessonComplete(activeLesson.id)}
                >
                  <CheckCircle2 className="size-4" />
                  <span>
                    {activeLesson.completed
                      ? "Completed (Undo)"
                      : "Mark Lesson Complete"}
                  </span>
                </Button>
              </div>

              <div className="rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs leading-relaxed text-[#64748B]">
                <p className="font-bold text-[#171717]">Lesson Overview</p>
                <p className="mt-1">{course.description}</p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E8F0] pt-3">
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={safeIndex === 0}
                  onClick={() => {
                    setSelectedLessonIndex((i) => Math.max(0, i - 1));
                    setIsPlaying(false);
                  }}
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Previous Lesson</span>
                </Button>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    to="/learn/assignments"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "xs" })
                    )}
                  >
                    <ClipboardList className="size-3.5" />
                    <span>Course Assignments</span>
                  </Link>
                  <Link
                    to="/learn/assessments"
                    className={cn(
                      buttonVariants({ variant: "outline", size: "xs" })
                    )}
                  >
                    <FileCheck2 className="size-3.5" />
                    <span>Quizzes</span>
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    size="xs"
                    disabled={safeIndex >= curriculumItems.length - 1}
                    onClick={() => {
                      setSelectedLessonIndex((i) =>
                        Math.min(curriculumItems.length - 1, i + 1)
                      );
                      setIsPlaying(false);
                    }}
                  >
                    <span>Next Lesson</span>
                    <ArrowRight className="size-3.5" />
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>
          )}
        </div>

        {/* Expandable Curriculum Modules & Course Coding Exercises Panel */}
        <div className="min-w-0 lg:col-span-4">
          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader className="border-b border-[#E2E8F0] pb-3">
              {codingExercises.length > 0 ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSidebarTab("curriculum")}
                    className={cn(
                      "flex-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors",
                      sidebarTab === "curriculum"
                        ? "bg-[#6D28D9] text-white"
                        : "bg-[#F8FAFC] text-[#475569] hover:text-[#171717]"
                    )}
                  >
                    Course Content ({curriculumItems.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSidebarTab("coding")}
                    className={cn(
                      "inline-flex flex-1 items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors",
                      sidebarTab === "coding"
                        ? "bg-[#6D28D9] text-white"
                        : "bg-[#F5F3FF] text-[#6D28D9] hover:bg-[#EDE9FE]"
                    )}
                  >
                    <Code2 className="size-3.5" />
                    <span>Coding Exercises ({codingExercises.length})</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setCurriculumExpanded((prev) => !prev)}
                  className="flex w-full items-center justify-between gap-2 text-left"
                >
                  <CardTitle className="text-sm font-bold text-[#171717]">
                    Course Content ({curriculumItems.length} Lessons)
                  </CardTitle>
                  {curriculumExpanded ? (
                    <ChevronDown className="size-4 text-[#64748B]" />
                  ) : (
                    <ChevronRight className="size-4 text-[#64748B]" />
                  )}
                </button>
              )}
            </CardHeader>

            {sidebarTab === "coding" && codingExercises.length > 0 ? (
              <CardContent className="space-y-2 p-3">
                {exercisesLoading ? (
                  <p className="py-4 text-center text-xs text-[#64748B]">
                    Loading course coding exercises...
                  </p>
                ) : (
                  codingExercises.map((ex, idx) => {
                    const isSelected = ex.id === selectedExerciseId;
                    const isPassed = Boolean(passedExerciseIds[ex.id]);
                    return (
                      <button
                        key={ex.id}
                        type="button"
                        onClick={() => {
                          setSelectedExerciseId(ex.id);
                          setIsPlaying(false);
                        }}
                        className={cn(
                          "flex w-full items-start justify-between gap-2 rounded-lg border p-2.5 text-left text-xs transition-colors",
                          isSelected
                            ? "border-[#6D28D9] bg-[#F5F3FF]"
                            : "border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                        )}
                      >
                        <div className="flex min-w-0 items-start gap-2.5">
                          <span className="mt-0.5 shrink-0">
                            {isPassed ? (
                              <CheckCircle2 className="size-4 text-[#16A34A]" />
                            ) : (
                              <Code2 className="size-4 text-[#6D28D9]" />
                            )}
                          </span>
                          <div className="min-w-0">
                            <p
                              className={cn(
                                "truncate font-semibold",
                                isSelected ? "text-[#6D28D9]" : "text-[#171717]"
                              )}
                            >
                              {idx + 1}. {ex.lesson_title || ex.title}
                            </p>
                            <p className="text-[11px] text-[#64748B]">
                              {ex.language.toUpperCase()} · {ex.difficulty} · {ex.max_score} pts
                            </p>
                          </div>
                        </div>
                        <Badge variant="brand" className="shrink-0 text-[10px]">
                          Exercise
                        </Badge>
                      </button>
                    );
                  })
                )}
              </CardContent>
            ) : (
              curriculumExpanded && (
                <CardContent className="space-y-2 p-3">
                  {curriculumItems.map((mod, idx) => {
                    const isActive = !activeCodingExercise && idx === safeIndex;
                    return (
                      <div
                        key={mod.id}
                        className={cn(
                          "flex items-center justify-between gap-2 rounded-lg border p-2.5 text-xs transition-colors",
                          isActive
                            ? "border-[#DDD6FE] bg-[#F5F3FF]"
                            : "border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedExerciseId(null);
                            setSelectedLessonIndex(idx);
                            setIsPlaying(false);
                          }}
                          className="flex min-w-0 flex-1 items-start gap-2.5 text-left"
                        >
                          <span className="mt-0.5 shrink-0">
                            {mod.completed ? (
                              <CheckCircle2 className="size-4 text-[#16A34A]" />
                            ) : (
                              <Circle
                                className={cn(
                                  "size-4",
                                  isActive ? "text-[#6D28D9]" : "text-[#94A3B8]"
                                )}
                              />
                            )}
                          </span>
                          <span className="min-w-0">
                            <span
                              className={cn(
                                "block truncate font-semibold",
                                isActive ? "text-[#6D28D9]" : "text-[#171717]"
                              )}
                            >
                              {idx + 1}. {mod.title}
                            </span>
                            <span className="text-[11px] text-[#64748B]">
                              {mod.durationLabel}
                            </span>
                          </span>
                        </button>

                        {enrollment && (
                          <button
                            type="button"
                            onClick={() => handleToggleLessonComplete(mod.id)}
                            aria-label={`Toggle completion for ${mod.title}`}
                            className="shrink-0 rounded border border-[#E2E8F0] bg-white px-2 py-0.5 text-[10px] font-semibold text-[#64748B] hover:border-[#6D28D9] hover:text-[#6D28D9]"
                          >
                            {mod.completed ? "Done" : "Mark"}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </CardContent>
              )
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
