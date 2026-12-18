import { useEffect, useState } from "react";
import { AlertTriangle, BookOpen, RefreshCw, UserPlus, Users } from "lucide-react";
import { Link } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SampleDataBadge } from "@/components/ui/sample-data-badge";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/context/useAuth";
import {
  createDemoEnrollment,
  markResourceBackendMode,
  useDemoPlatformStore,
} from "@/data/demoPlatformStore";
import { ApiError } from "@/lib/api";
import {
  COURSES_ENDPOINT,
  fetchCourses,
  type CourseRecord,
} from "@/lib/courses-api";
import {
  createEnrollment,
  type EnrollmentRecord,
  type EnrollmentStatus,
} from "@/lib/enrollments-api";
import {
  LEARNERS_ENDPOINT,
  fetchLearners,
  type LearnerRecord,
} from "@/lib/learners-api";
import { cn } from "@/lib/utils";

interface ManualEnrollmentFormProps {
  onSuccess: (created: EnrollmentRecord, isDemo?: boolean) => void;
  cancelTo?: string;
}

type ResourceState = "loading" | "ready" | "unavailable" | "error";

export function ManualEnrollmentForm({
  onSuccess,
  cancelTo = "/enrollments",
}: ManualEnrollmentFormProps) {
  const { user } = useAuth();
  const { learners: demoStoreLearners, courses: demoStoreCourses } =
    useDemoPlatformStore();

  const [learnersState, setLearnersState] = useState<ResourceState>("loading");
  const [learners, setLearners] = useState<LearnerRecord[]>([]);
  const [learnersError, setLearnersError] = useState<string | null>(null);

  const [coursesState, setCoursesState] = useState<ResourceState>("loading");
  const [courses, setCourses] = useState<CourseRecord[]>([]);
  const [coursesError, setCoursesError] = useState<string | null>(null);

  const [reloadNonce, setReloadNonce] = useState(0);

  const [learnerId, setLearnerId] = useState("");
  const [courseId, setCourseId] = useState("");
  const [initialStatus, setInitialStatus] = useState<EnrollmentStatus>("active");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitStatusCode, setSubmitStatusCode] = useState<number | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    fetchLearners({ page: 1, pageSize: 100 }, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) {
          return;
        }
        setLearners(res.results);
        setLearnersState("ready");
        setLearnersError(null);
      })
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          setLearners([]);
          setLearnersState("unavailable");
          setLearnersError(null);
          return;
        }
        setLearners([]);
        setLearnersState("error");
        setLearnersError(
          error instanceof Error ? error.message : "Failed to load learners."
        );
      });

    fetchCourses({ page: 1, pageSize: 100 }, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) {
          return;
        }
        setCourses(res.results);
        setCoursesState("ready");
        setCoursesError(null);
      })
      .catch((error) => {
        if (controller.signal.aborted) {
          return;
        }
        if (error instanceof ApiError && error.status === 404) {
          setCourses([]);
          setCoursesState("unavailable");
          setCoursesError(null);
          return;
        }
        setCourses([]);
        setCoursesState("error");
        setCoursesError(
          error instanceof Error ? error.message : "Failed to load courses."
        );
      });

    return () => {
      controller.abort();
    };
  }, [reloadNonce]);

  const isDemoMode =
    learnersState === "unavailable" && coursesState === "unavailable";

  const activeLearners = isDemoMode ? demoStoreLearners : learners;
  const activeCourses = isDemoMode ? demoStoreCourses : courses;

  const handleReloadOptions = () => {
    setLearnersState("loading");
    setCoursesState("loading");
    setLearnersError(null);
    setCoursesError(null);
    setReloadNonce((n) => n + 1);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmedLearner = learnerId.trim();
    const trimmedCourse = courseId.trim();

    if (!trimmedLearner) {
      setSubmitError("Select or enter a learner to enroll.");
      setSubmitStatusCode(null);
      return;
    }

    if (!trimmedCourse) {
      setSubmitError("Select or enter a course for this enrollment.");
      setSubmitStatusCode(null);
      return;
    }

    setSubmitting(true);
    setSubmitError(null);
    setSubmitStatusCode(null);

    try {
      if (isDemoMode) {
        markResourceBackendMode("enrollments", "demo");
        const created = createDemoEnrollment(
          {
            learnerId: trimmedLearner,
            courseId: trimmedCourse,
            status: initialStatus,
          },
          user?.email,
          "Super Admin"
        );
        onSuccess(created, true);
        return;
      }

      const created = await createEnrollment({
        learner_id: trimmedLearner,
        course_id: trimmedCourse,
        status: initialStatus,
      });
      markResourceBackendMode("enrollments", "live");
      onSuccess(created, false);
    } catch (error) {
      if (error instanceof ApiError) {
        setSubmitError(error.message);
        setSubmitStatusCode(error.status);
      } else {
        setSubmitError(
          error instanceof Error ? error.message : "Failed to create enrollment."
        );
        setSubmitStatusCode(null);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="space-y-6" noValidate>
      {isDemoMode && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3.5 py-2.5 text-xs text-[#5B21B6]">
          <div className="flex items-center gap-2">
            <SampleDataBadge />
            <span>
              Directory APIs returned 404 — enrolling directly in Demo Mode
              using centralized demo learners and courses.
            </span>
          </div>
        </div>
      )}

      {(learnersState === "error" || coursesState === "error") && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-warning/30 bg-warning/10 p-3.5 text-sm text-foreground">
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
            <div className="space-y-0.5 text-xs">
              <p className="font-semibold">
                Unable to load full directory options for selection
              </p>
              {learnersError && <p className="text-muted-foreground">{learnersError}</p>}
              {coursesError && <p className="text-muted-foreground">{coursesError}</p>}
            </div>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleReloadOptions}
          >
            <RefreshCw className="text-[#6D28D9]" />
            <span>Retry Options</span>
          </Button>
        </div>
      )}

      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="enrollment-learner"
              className="text-sm font-medium text-foreground"
            >
              Learner <span className="text-error">*</span>
            </label>
            {(learnersState === "ready" || isDemoMode) && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <Users className="size-3.5 text-[#6D28D9]" />
                {activeLearners.length} available
              </span>
            )}
          </div>

          {learnersState === "loading" ? (
            <div className="flex h-10 items-center rounded-md border border-border bg-secondary/40 px-3 text-sm text-muted-foreground">
              Loading learners...
            </div>
          ) : (learnersState === "ready" || isDemoMode) &&
            activeLearners.length > 0 ? (
            <Select
              id="enrollment-learner"
              value={learnerId}
              onChange={(event) => {
                setLearnerId(event.target.value);
                setSubmitError(null);
              }}
              disabled={submitting}
              required
            >
              <option value="">Select a learner...</option>
              {activeLearners.map((learner) => (
                <option key={learner.id} value={learner.id}>
                  {learner.full_name || learner.email} ({learner.email})
                  {learner.status !== "active" ? ` [${learner.status}]` : ""}
                </option>
              ))}
            </Select>
          ) : (
            <div className="space-y-2">
              <Input
                id="enrollment-learner"
                value={learnerId}
                onChange={(event) => setLearnerId(event.target.value)}
                placeholder="Enter existing Learner ID"
                disabled={submitting}
                required
              />
              {learnersState === "ready" && learners.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No learners returned by {LEARNERS_ENDPOINT}. Create a learner
                  first or enter an existing Learner ID.
                </p>
              )}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="enrollment-course"
              className="text-sm font-medium text-foreground"
            >
              Course <span className="text-error">*</span>
            </label>
            {(coursesState === "ready" || isDemoMode) && (
              <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
                <BookOpen className="size-3.5 text-[#6D28D9]" />
                {activeCourses.length} available
              </span>
            )}
          </div>

          {coursesState === "loading" ? (
            <div className="flex h-10 items-center rounded-md border border-border bg-secondary/40 px-3 text-sm text-muted-foreground">
              Loading courses...
            </div>
          ) : (coursesState === "ready" || isDemoMode) &&
            activeCourses.length > 0 ? (
            <Select
              id="enrollment-course"
              value={courseId}
              onChange={(event) => {
                setCourseId(event.target.value);
                setSubmitError(null);
              }}
              disabled={submitting}
              required
            >
              <option value="">Select a course...</option>
              {activeCourses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title} ({course.status})
                </option>
              ))}
            </Select>
          ) : (
            <div className="space-y-2">
              <Input
                id="enrollment-course"
                value={courseId}
                onChange={(event) => setCourseId(event.target.value)}
                placeholder="Enter existing Course ID"
                disabled={submitting}
                required
              />
              {coursesState === "ready" && courses.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No courses returned by {COURSES_ENDPOINT}. Create a course
                  first or enter an existing Course ID.
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      <div className="max-w-xs space-y-2">
        <label
          htmlFor="enrollment-initial-status"
          className="text-sm font-medium text-foreground"
        >
          Initial Status
        </label>
        <Select
          id="enrollment-initial-status"
          value={initialStatus}
          onChange={(event) =>
            setInitialStatus(event.target.value as EnrollmentStatus)
          }
          disabled={submitting}
        >
          <option value="active">Active</option>
          <option value="completed">Completed</option>
        </Select>
        <p className="text-xs text-muted-foreground">
          Defaults to Active for standard manual learner assignment.
        </p>
      </div>

      {submitError && (
        <div
          role="alert"
          className="rounded-lg border border-error/30 bg-error/10 p-3.5 text-sm text-error"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">
              {submitStatusCode === 404
                ? "Enrollment Endpoint Unavailable (404)"
                : "Unable to Enroll Learner"}
            </span>
            {submitStatusCode !== null && (
              <Badge variant="error" className="font-mono text-[11px]">
                HTTP {submitStatusCode}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs leading-relaxed text-foreground">
            {submitError}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
        <Link
          to={cancelTo}
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          Cancel
        </Link>
        <Button type="submit" size="sm" disabled={submitting}>
          <UserPlus />
          <span>{submitting ? "Enrolling..." : "Enroll Learner"}</span>
        </Button>
      </div>
    </form>
  );
}
