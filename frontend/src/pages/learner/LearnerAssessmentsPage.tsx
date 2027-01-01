
import { useEffect, useRef, useState } from "react";
import {
  Bookmark,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Eye,
  FileCheck2,
  Flag,
  HelpCircle,
  PlayCircle,
  RotateCcw,
  Trophy,
  XCircle,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";

import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  KpiCard,
  type KpiMetricItem,
} from "@/components/ui/kpi-card";
import {
  fetchLearnerAssessments,
  submitLearnerAssessment,
  type LearnerAssessment,
  type LearnerAssessmentAttempt,
} from "@/lib/learner-assessments-api";
import { cn } from "@/lib/utils";

type AssessmentFilter = "all" | "available" | "upcoming" | "completed";

function formatSubmittedDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return value;
  }

  return date.toLocaleString();
}

export function LearnerAssessmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();

  const [assessments, setAssessments] = useState<LearnerAssessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [submissionError, setSubmissionError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [filter, setFilter] = useState<AssessmentFilter>("all");

  const startParam = searchParams.get("start");

  const [runnerAssessmentId, setRunnerAssessmentId] = useState<string | null>(
    startParam,
  );

  const [resultsAssessmentId, setResultsAssessmentId] = useState<string | null>(
    null,
  );

  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [markedForReview, setMarkedForReview] = useState<
    Record<string, boolean>
  >({});
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [showSubmitConfirmation, setShowSubmitConfirmation] = useState(false);

  const [justSubmitted, setJustSubmitted] = useState(false);
  const [runnerStarted, setRunnerStarted] = useState(false);
  const [timeLeftSeconds, setTimeLeftSeconds] = useState<number | null>(null);

  const submissionGuard = useRef(false);

  const activeAssessment: LearnerAssessment | null = runnerAssessmentId
    ? assessments.find((item) => item.id === runnerAssessmentId) ?? null
    : null;

  const resultsAssessment: LearnerAssessment | null = resultsAssessmentId
    ? assessments.find((item) => item.id === resultsAssessmentId) ?? null
    : null;

  const availableCount = assessments.filter(
    (item) => item.attempts[0]?.passed !== true,
  ).length;

  // The current CourseAssessment model has no scheduled date field.
  // Upcoming assessments cannot be calculated from real backend data yet.
  const upcomingCount = 0;

  const completedCount = assessments.filter(
    (item) => item.attempts[0]?.passed === true,
  ).length;

  const allAttempts = assessments.flatMap((assessment) =>
    assessment.attempts.map((attempt) => ({
      ...attempt,
      assessmentId: assessment.id,
      assessmentTitle: assessment.title,
      courseTitle: assessment.course_title,
    })),
  );

  const avgScore =
    allAttempts.length > 0
      ? Math.round(
          allAttempts.reduce((sum, attempt) => sum + attempt.score_pct, 0) /
            allAttempts.length,
        )
      : null;

  const kpiItems: KpiMetricItem[] = [
    {
      id: "asm-available",
      label: "Available Assessments",
      value: String(availableCount),
      caption: "Ready to start now",
      icon: PlayCircle,
      isAvailable: true,
      tone: "brand",
    },
    {
      id: "asm-upcoming",
      label: "Upcoming Assessments",
      value: String(upcomingCount),
      caption: "No scheduled dates configured",
      icon: Clock,
      isAvailable: true,
      tone: "warning",
    },
    {
      id: "asm-completed",
      label: "Completed Assessments",
      value: String(completedCount),
      caption: `${allAttempts.length} recorded attempts`,
      icon: CheckCircle2,
      isAvailable: true,
      tone: "success",
    },
    {
      id: "asm-avg",
      label: "Average Score",
      value: avgScore !== null ? `${avgScore}%` : "—",
      caption: "Based on submitted attempts",
      icon: Trophy,
      isAvailable: avgScore !== null,
      tone: "brand",
    },
  ];

  const visible = assessments.filter((item) => {
    const isPassed = item.attempts[0]?.passed === true;

    if (filter === "all") return true;
    if (filter === "completed") return isPassed;
    if (filter === "available") return !isPassed;

    return false;
  });

  const questions = activeAssessment?.questions ?? [];
  const currentQuestion = questions[currentQuestionIndex];

  const answeredCount = Object.keys(answers).length;

  const markedCount = Object.values(markedForReview).filter(Boolean).length;

  const unansweredCount = Math.max(0, questions.length - answeredCount);

  const progressPercentage =
    questions.length > 0
      ? Math.round((answeredCount / questions.length) * 100)
      : 0;

  // Load real assessments from the backend.
  useEffect(() => {
    const controller = new AbortController();

    async function loadAssessments() {
      try {
        setLoading(true);
        setLoadError("");

        const data = await fetchLearnerAssessments(controller.signal);

        setAssessments(data);
      } catch (error) {
        if (controller.signal.aborted) return;

        setLoadError(
          error instanceof Error
            ? error.message
            : "Unable to load assessments.",
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    void loadAssessments();

    return () => controller.abort();
  }, []);

  // Timer starts only after the learner clicks Start Test.
  useEffect(() => {
    if (!activeAssessment || justSubmitted || !runnerStarted) {
      setTimeLeftSeconds(null);
      return;
    }

    submissionGuard.current = false;
    setTimeLeftSeconds(activeAssessment.duration_minutes * 60);
  }, [activeAssessment?.id, runnerStarted, justSubmitted]);

  const openAssessmentRunner = (assessmentId: string) => {
    const assessment = assessments.find((item) => item.id === assessmentId);

    if (!assessment || assessment.questions.length === 0) {
      return;
    }

    submissionGuard.current = false;
    setAnswers({});
    setMarkedForReview({});
    setCurrentQuestionIndex(0);
    setShowSubmitConfirmation(false);
    setSubmissionError("");
    setSubmitting(false);
    setJustSubmitted(false);
    setRunnerStarted(false);
    setTimeLeftSeconds(null);
    setRunnerAssessmentId(assessmentId);
  };

  const startAssessment = () => {
    if (!activeAssessment) return;

    submissionGuard.current = false;
    setAnswers({});
    setMarkedForReview({});
    setCurrentQuestionIndex(0);
    setSubmissionError("");
    setShowSubmitConfirmation(false);
    setRunnerStarted(true);
    setTimeLeftSeconds(activeAssessment.duration_minutes * 60);
  };

  const closeRunner = () => {
    if (submitting) return;

    setRunnerAssessmentId(null);
    setRunnerStarted(false);
    setJustSubmitted(false);
    setTimeLeftSeconds(null);
    setSubmissionError("");
    setShowSubmitConfirmation(false);
    submissionGuard.current = false;

    if (searchParams.has("start")) {
      const next = new URLSearchParams(searchParams);
      next.delete("start");
      setSearchParams(next, { replace: true });
    }
  };

  const selectQuestion = (index: number) => {
    if (index < 0 || index >= questions.length) return;

    setCurrentQuestionIndex(index);
    setSubmissionError("");
  };

  const handleAnswerChange = (questionId: string, optionIndex: number) => {
    setAnswers((previous) => ({
      ...previous,
      [questionId]: optionIndex,
    }));
  };

  const toggleMarkForReview = (questionId: string) => {
    setMarkedForReview((previous) => ({
      ...previous,
      [questionId]: !previous[questionId],
    }));
  };

  const goToPreviousQuestion = () => {
    setCurrentQuestionIndex((previous) => Math.max(0, previous - 1));
  };

  const goToNextQuestion = () => {
    setCurrentQuestionIndex((previous) =>
      Math.min(questions.length - 1, previous + 1),
    );
  };

  const submitCurrentAssessment = async () => {
    if (!activeAssessment || submissionGuard.current || submitting) {
      return;
    }

    submissionGuard.current = true;
    setSubmitting(true);
    setSubmissionError("");
    setShowSubmitConfirmation(false);

    const durationSeconds = Math.max(
      0,
      activeAssessment.duration_minutes * 60 - (timeLeftSeconds ?? 0),
    );

    try {
      const attempt = await submitLearnerAssessment(
        activeAssessment.id,
        answers,
        durationSeconds,
      );

      setAssessments((previous) =>
        previous.map((assessment) =>
          assessment.id === activeAssessment.id
            ? {
                ...assessment,
                attempts: [attempt, ...assessment.attempts],
              }
            : assessment,
        ),
      );

      setJustSubmitted(true);
    } catch (error) {
      submissionGuard.current = false;

      setSubmissionError(
        error instanceof Error
          ? error.message
          : "Unable to submit this assessment. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitQuiz = () => {
    setShowSubmitConfirmation(true);
  };

  const confirmSubmitQuiz = () => {
    void submitCurrentAssessment();
  };

  // Run a one-second countdown while the assessment is active.
  useEffect(() => {
    if (
      !activeAssessment ||
      !runnerStarted ||
      justSubmitted ||
      timeLeftSeconds === null ||
      timeLeftSeconds <= 0
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      setTimeLeftSeconds((current) => {
        if (current === null || current <= 1) {
          window.clearInterval(timer);
          return 0;
        }

        return current - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [
    activeAssessment?.id,
    runnerStarted,
    justSubmitted,
    timeLeftSeconds,
  ]);

  // Automatically submit when the timer reaches zero.
  useEffect(() => {
    if (
      !activeAssessment ||
      !runnerStarted ||
      justSubmitted ||
      timeLeftSeconds !== 0 ||
      submissionGuard.current
    ) {
      return;
    }

    void submitCurrentAssessment();
  }, [
    timeLeftSeconds,
    activeAssessment?.id,
    runnerStarted,
    justSubmitted,
  ]);

  const latestRunnerAttempt: LearnerAssessmentAttempt | null =
    activeAssessment?.attempts[0] ?? null;

  const latestResultsAttempt: LearnerAssessmentAttempt | null =
    resultsAssessment?.attempts[0] ?? null;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Learner Portal · Evaluations"
        title="Assessments"
        description="Complete interactive quizzes, review past attempts, and track your assessment performance."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpiItems.map((item) => (
          <KpiCard key={item.id} item={item} showInlineBadge={false} />
        ))}
      </div>

      {loadError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <span>{loadError}</span>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => window.location.reload()}
          >
            Retry
          </Button>
        </div>
      )}

      {/* Full-screen Udemy-style Assessment Workspace */}
      {activeAssessment && (
        <div className="fixed inset-0 z-[40] flex flex-col overflow-hidden bg-[#F8FAFC]">
          {/* Workspace Header */}
          <header className="shrink-0 border-b border-[#E2E8F0] bg-white px-4 py-3 shadow-sm sm:px-6">
            <div className="mx-auto flex w-full max-w-7xl flex-wrap items-center justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-[#F5F3FF]">
                  <FileCheck2 className="size-5 text-[#6D28D9]" />
                </div>

                <div className="min-w-0">
                  <h2 className="truncate text-sm font-bold text-[#171717] sm:text-base">
                    {activeAssessment.title}
                  </h2>

                  <p className="truncate text-xs text-[#64748B]">
                    {activeAssessment.course_title}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                {runnerStarted && !justSubmitted && (
                  <div
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-bold tabular-nums",
                      timeLeftSeconds !== null && timeLeftSeconds <= 60
                        ? "bg-red-50 text-red-700"
                        : "bg-[#F5F3FF] text-[#5B21B6]",
                    )}
                  >
                    <Clock className="size-4" />

                    {String(
                      Math.floor((timeLeftSeconds ?? 0) / 60),
                    ).padStart(2, "0")}
                    :
                    {String((timeLeftSeconds ?? 0) % 60).padStart(2, "0")}
                  </div>
                )}

                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={closeRunner}
                  disabled={submitting}
                >
                  Exit
                </Button>
              </div>
            </div>
          </header>

          {/* Workspace Content */}
          <main className="min-h-0 flex-1 overflow-y-auto px-3 py-5 sm:px-6 sm:py-7">
            <div className="mx-auto w-full max-w-7xl">
              <div className="space-y-5">
                {justSubmitted && latestRunnerAttempt ? (
                  /* Assessment Result */
                  <div className="mx-auto max-w-4xl space-y-5">
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-7">
                      <div
                        className={cn(
                          "flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4",
                          latestRunnerAttempt.passed
                            ? "border-green-200 bg-green-50"
                            : "border-amber-200 bg-amber-50",
                        )}
                      >
                        <div className="flex items-center gap-3">
                          {latestRunnerAttempt.passed ? (
                            <CheckCircle2 className="size-6 text-[#16A34A]" />
                          ) : (
                            <XCircle className="size-6 text-[#D97706]" />
                          )}

                          <div>
                            <p className="text-sm font-extrabold text-[#171717]">
                              Score: {latestRunnerAttempt.score_pct}% (
                              {latestRunnerAttempt.correct_count}/
                              {latestRunnerAttempt.total_questions} correct)
                            </p>

                            <p className="text-xs text-[#64748B]">
                              {latestRunnerAttempt.passed
                                ? "Congratulations! You passed this assessment."
                                : "You did not reach the passing score. Review your answers and try again."}
                            </p>
                          </div>
                        </div>

                        <Badge
                          variant={
                            latestRunnerAttempt.passed ? "success" : "warning"
                          }
                        >
                          {latestRunnerAttempt.passed
                            ? "Passed"
                            : "Needs Review"}
                        </Badge>
                      </div>

                      <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3">
                        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                          <p className="text-xs text-[#64748B]">Your score</p>
                          <p className="mt-1 text-2xl font-bold text-[#171717]">
                            {latestRunnerAttempt.score_pct}%
                          </p>
                        </div>

                        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                          <p className="text-xs text-[#64748B]">Correct answers</p>
                          <p className="mt-1 text-2xl font-bold text-[#171717]">
                            {latestRunnerAttempt.correct_count}
                          </p>
                        </div>

                        <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                          <p className="text-xs text-[#64748B]">Total questions</p>
                          <p className="mt-1 text-2xl font-bold text-[#171717]">
                            {latestRunnerAttempt.total_questions}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-7">
                      <h3 className="text-base font-bold text-[#171717]">
                        Review your answers
                      </h3>

                      <p className="mt-1 text-xs text-[#64748B]">
                        Check your responses and learn from the incorrect answers.
                      </p>

                      <div className="mt-5 space-y-3">
                        {latestRunnerAttempt.review.map((question, index) => {
                          const chosen = question.selected_index;
                          const isRight = question.is_correct;

                          return (
                            <div
                              key={question.question_id}
                              className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <p className="text-sm font-bold leading-6 text-[#171717]">
                                  {index + 1}. {question.prompt}
                                </p>

                                {isRight ? (
                                  <CheckCircle2 className="size-5 shrink-0 text-green-600" />
                                ) : (
                                  <XCircle className="size-5 shrink-0 text-red-600" />
                                )}
                              </div>

                              <p
                                className={cn(
                                  "mt-3 text-xs font-semibold",
                                  isRight
                                    ? "text-[#16A34A]"
                                    : "text-[#DC2626]",
                                )}
                              >
                                Your answer:{" "}
                                {typeof chosen === "number"
                                  ? question.options[chosen]
                                  : "Not answered"}
                              </p>

                              {!isRight && (
                                <p className="mt-2 text-xs font-semibold text-[#16A34A]">
                                  Correct answer:{" "}
                                  {question.options[question.correct_index]}
                                </p>
                              )}
                            </div>
                          );
                        })}
                      </div>

                      <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-[#E2E8F0] pt-4">
                        {!latestRunnerAttempt.passed && (
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() =>
                              openAssessmentRunner(activeAssessment.id)
                            }
                          >
                            <RotateCcw className="size-4" />
                            Retake Assessment
                          </Button>
                        )}

                        <Button type="button" onClick={closeRunner}>
                          Done
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : !runnerStarted ? (
                  /* Assessment Overview */
                  <div className="mx-auto max-w-4xl space-y-5">
                    <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white">
                      <div className="bg-[#F5F3FF] p-6 sm:p-8">
                        <Badge variant="brand">Assessment overview</Badge>

                        <h3 className="mt-4 text-xl font-bold text-[#171717] sm:text-2xl">
                          {activeAssessment.title}
                        </h3>

                        <p className="mt-2 max-w-2xl text-sm leading-6 text-[#64748B]">
                          {activeAssessment.description ||
                            "Test your knowledge and understanding of this course."}
                        </p>
                      </div>

                      <div className="grid grid-cols-3 divide-x divide-[#E2E8F0] border-t border-[#E2E8F0]">
                        <div className="p-4 text-center sm:p-6">
                          <Clock className="mx-auto size-5 text-[#6D28D9]" />
                          <p className="mt-2 text-xl font-bold text-[#171717]">
                            {activeAssessment.duration_minutes}
                          </p>
                          <p className="text-xs text-[#64748B]">Minutes</p>
                        </div>

                        <div className="p-4 text-center sm:p-6">
                          <HelpCircle className="mx-auto size-5 text-[#6D28D9]" />
                          <p className="mt-2 text-xl font-bold text-[#171717]">
                            {activeAssessment.questions.length}
                          </p>
                          <p className="text-xs text-[#64748B]">Questions</p>
                        </div>

                        <div className="p-4 text-center sm:p-6">
                          <Trophy className="mx-auto size-5 text-[#6D28D9]" />
                          <p className="mt-2 text-xl font-bold text-[#171717]">
                            {activeAssessment.passing_score_pct}%
                          </p>
                          <p className="text-xs text-[#64748B]">Pass score</p>
                        </div>
                      </div>
                    </div>

                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-6">
                      <h4 className="text-base font-bold text-[#171717]">
                        Instructions before you begin
                      </h4>

                      <ul className="mt-4 space-y-3 text-sm leading-6 text-[#64748B]">
                        <li className="flex items-start gap-3">
                          <CheckCircle2 className="mt-1 size-4 shrink-0 text-[#6D28D9]" />
                          Read each question carefully before selecting an answer.
                        </li>
                        <li className="flex items-start gap-3">
                          <CheckCircle2 className="mt-1 size-4 shrink-0 text-[#6D28D9]" />
                          You can change your answers before submitting.
                        </li>
                        <li className="flex items-start gap-3">
                          <CheckCircle2 className="mt-1 size-4 shrink-0 text-[#6D28D9]" />
                          Navigate between questions using the question navigator.
                        </li>
                        <li className="flex items-start gap-3">
                          <CheckCircle2 className="mt-1 size-4 shrink-0 text-[#6D28D9]" />
                          Mark questions that you want to review later.
                        </li>
                        <li className="flex items-start gap-3">
                          <CheckCircle2 className="mt-1 size-4 shrink-0 text-[#6D28D9]" />
                          The assessment automatically submits when time expires.
                        </li>
                        <li className="flex items-start gap-3">
                          <CheckCircle2 className="mt-1 size-4 shrink-0 text-[#6D28D9]" />
                          Your result will be calculated after submission.
                        </li>
                      </ul>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
                      <p className="text-xs text-[#64748B]">
                        Make sure you are ready before starting the timer.
                      </p>

                      <div className="flex gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={closeRunner}
                        >
                          Cancel
                        </Button>

                        <Button type="button" onClick={startAssessment}>
                          <PlayCircle className="size-4" />
                          Start Assessment
                        </Button>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* Assessment Question Workspace */
                  <div className="space-y-5">
                    {/* Progress */}
                    <div className="rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-bold text-[#171717]">
                            Your assessment progress
                          </p>

                          <p className="mt-1 text-xs text-[#64748B]">
                            {answeredCount} of {questions.length} questions answered
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <Badge variant="brand">
                            {progressPercentage}% completed
                          </Badge>

                          <Badge
                            variant={
                              timeLeftSeconds !== null && timeLeftSeconds <= 60
                                ? "warning"
                                : "brand"
                            }
                          >
                            <Clock className="mr-1 size-3.5" />
                            {String(
                              Math.floor((timeLeftSeconds ?? 0) / 60),
                            ).padStart(2, "0")}
                            :
                            {String((timeLeftSeconds ?? 0) % 60).padStart(
                              2,
                              "0",
                            )}
                          </Badge>
                        </div>
                      </div>

                      <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#EDE9FE]">
                        <div
                          className="h-full rounded-full bg-[#6D28D9] transition-all duration-300"
                          style={{ width: `${progressPercentage}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
                      {/* Question Navigator */}
                      <aside className="h-fit rounded-2xl border border-[#E2E8F0] bg-white p-4 sm:p-5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-sm font-bold text-[#171717]">
                            Question navigator
                          </h3>

                          <span className="text-xs text-[#64748B]">
                            {questions.length} total
                          </span>
                        </div>

                        <div className="mt-4 grid grid-cols-5 gap-2 sm:grid-cols-6 lg:grid-cols-5">
                          {questions.map((question, index) => {
                            const isAnswered =
                              answers[question.id] !== undefined;

                            const isMarked =
                              markedForReview[question.id] === true;

                            const isCurrent = currentQuestionIndex === index;

                            return (
                              <button
                                key={question.id}
                                type="button"
                                onClick={() => selectQuestion(index)}
                                aria-label={`Go to question ${index + 1}${
                                  isAnswered ? ", answered" : ", unanswered"
                                }${isMarked ? ", marked for review" : ""}`}
                                aria-current={isCurrent ? "step" : undefined}
                                className={cn(
                                  "relative flex size-10 items-center justify-center rounded-lg border text-xs font-bold transition-colors",
                                  isCurrent
                                    ? "border-[#6D28D9] bg-[#6D28D9] text-white ring-2 ring-[#DDD6FE]"
                                    : isAnswered
                                      ? "border-green-200 bg-green-50 text-green-700 hover:border-green-400"
                                      : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#C4B5FD]",
                                  isMarked &&
                                    !isCurrent &&
                                    "border-amber-300 bg-amber-50 text-amber-700",
                                )}
                              >
                                {index + 1}

                                {isMarked && (
                                  <span className="absolute -right-1 -top-1">
                                    <Flag className="size-3 fill-amber-500 text-amber-600" />
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>

                        <div className="mt-5 space-y-2 border-t border-[#E2E8F0] pt-4">
                          <div className="flex items-center gap-2 text-xs text-[#64748B]">
                            <span className="size-3 rounded-sm border border-green-300 bg-green-50" />
                            Answered
                          </div>

                          <div className="flex items-center gap-2 text-xs text-[#64748B]">
                            <span className="size-3 rounded-sm border border-[#E2E8F0] bg-[#F8FAFC]" />
                            Not answered
                          </div>

                          <div className="flex items-center gap-2 text-xs text-[#64748B]">
                            <span className="size-3 rounded-sm border border-amber-300 bg-amber-50" />
                            Marked for review
                          </div>

                          <div className="flex items-center gap-2 text-xs text-[#64748B]">
                            <span className="size-3 rounded-sm border border-[#6D28D9] bg-[#6D28D9]" />
                            Current question
                          </div>
                        </div>

                        <div className="mt-5 rounded-xl bg-[#F8FAFC] p-3.5">
                          <div className="flex justify-between text-xs">
                            <span className="text-[#64748B]">Answered</span>
                            <span className="font-bold text-[#171717]">
                              {answeredCount}/{questions.length}
                            </span>
                          </div>

                          <div className="mt-3 flex justify-between text-xs">
                            <span className="text-[#64748B]">For review</span>
                            <span className="font-bold text-amber-700">
                              {markedCount}
                            </span>
                          </div>

                          <div className="mt-3 flex justify-between text-xs">
                            <span className="text-[#64748B]">Unanswered</span>
                            <span className="font-bold text-[#DC2626]">
                              {unansweredCount}
                            </span>
                          </div>
                        </div>
                      </aside>

                      {/* Question Panel */}
                      <section className="min-w-0 rounded-2xl border border-[#E2E8F0] bg-white p-5 sm:p-7">
                        {currentQuestion && (
                          <div className="space-y-6">
                            <div className="flex flex-wrap items-center justify-between gap-3">
                              <div>
                                <p className="text-xs font-semibold uppercase tracking-wide text-[#6D28D9]">
                                  Assessment question
                                </p>

                                <h3 className="mt-1 text-lg font-bold text-[#171717]">
                                  Question {currentQuestionIndex + 1}
                                  <span className="font-normal text-[#94A3B8]">
                                    {" "}
                                    / {questions.length}
                                  </span>
                                </h3>
                              </div>

                              {markedForReview[currentQuestion.id] && (
                                <Badge variant="warning">
                                  <Flag className="mr-1 size-3" />
                                  Marked for review
                                </Badge>
                              )}
                            </div>

                            <div className="rounded-xl bg-[#F8FAFC] p-4 sm:p-5">
                              <h4 className="text-base font-semibold leading-7 text-[#171717] sm:text-lg">
                                {currentQuestion.prompt}
                              </h4>

                              <p className="mt-2 text-xs text-[#64748B]">
                                Select one answer from the options below.
                              </p>
                            </div>

                            <div className="space-y-3">
                              {currentQuestion.options.map((option, optionIndex) => {
                                const selected =
                                  answers[currentQuestion.id] === optionIndex;

                                return (
                                  <label
                                    key={optionIndex}
                                    className={cn(
                                      "flex cursor-pointer items-center gap-3 rounded-xl border p-4 text-sm transition-all",
                                      selected
                                        ? "border-[#6D28D9] bg-[#F5F3FF] text-[#5B21B6] shadow-sm"
                                        : "border-[#E2E8F0] bg-white text-[#171717] hover:border-[#C4B5FD] hover:bg-[#FAF9FF]",
                                    )}
                                  >
                                    <input
                                      type="radio"
                                      name={currentQuestion.id}
                                      checked={selected}
                                      onChange={() =>
                                        handleAnswerChange(
                                          currentQuestion.id,
                                          optionIndex,
                                        )
                                      }
                                      className="size-4 shrink-0 accent-[#6D28D9]"
                                    />

                                    <span className="flex-1 leading-6">
                                      {option}
                                    </span>

                                    {selected && (
                                      <CheckCircle2 className="size-5 shrink-0 text-[#6D28D9]" />
                                    )}
                                  </label>
                                );
                              })}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-5">
                              <Button
                                type="button"
                                size="sm"
                                variant="outline"
                                onClick={() =>
                                  toggleMarkForReview(currentQuestion.id)
                                }
                              >
                                {markedForReview[currentQuestion.id] ? (
                                  <Bookmark className="size-4 fill-amber-500 text-amber-600" />
                                ) : (
                                  <Flag className="size-4" />
                                )}

                                {markedForReview[currentQuestion.id]
                                  ? "Remove Review"
                                  : "Mark for Review"}
                              </Button>

                              <div className="flex items-center gap-2">
                                <Button
                                  type="button"
                                  size="sm"
                                  variant="outline"
                                  onClick={goToPreviousQuestion}
                                  disabled={currentQuestionIndex === 0}
                                >
                                  <ChevronLeft className="size-4" />
                                  Previous
                                </Button>

                                <Button
                                  type="button"
                                  size="sm"
                                  onClick={goToNextQuestion}
                                  disabled={
                                    currentQuestionIndex === questions.length - 1
                                  }
                                >
                                  Next
                                  <ChevronRight className="size-4" />
                                </Button>
                              </div>
                            </div>
                          </div>
                        )}
                      </section>
                    </div>

                    {submissionError && (
                      <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                        {submissionError}
                      </p>
                    )}

                    {/* Submission Controls */}
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E2E8F0] bg-white p-4">
                      <div>
                        <p className="text-sm font-semibold text-[#171717]">
                          Ready to submit?
                        </p>

                        <p className="mt-1 text-xs text-[#64748B]">
                          {unansweredCount > 0
                            ? `${unansweredCount} question(s) still unanswered`
                            : "All questions have been answered"}
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={closeRunner}
                          disabled={submitting}
                        >
                          Exit Assessment
                        </Button>

                        <Button
                          type="button"
                          size="sm"
                          onClick={handleSubmitQuiz}
                          disabled={submitting}
                        >
                          <FileCheck2 className="size-4" />
                          Submit Assessment
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </main>
        </div>
      )}

      {/* Submit Confirmation */}
      <Modal
        open={showSubmitConfirmation}
        onClose={() => {
          if (!submitting) setShowSubmitConfirmation(false);
        }}
        title="Submit assessment?"
        subtitle="Review your progress before submitting your answers."
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-2">
            <div className="rounded-xl border border-green-200 bg-green-50 p-3 text-center">
              <p className="text-xl font-bold text-green-700">
                {answeredCount}
              </p>
              <p className="text-[11px] text-green-700">Answered</p>
            </div>

            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-center">
              <p className="text-xl font-bold text-red-700">
                {unansweredCount}
              </p>
              <p className="text-[11px] text-red-700">Unanswered</p>
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-center">
              <p className="text-xl font-bold text-amber-700">
                {markedCount}
              </p>
              <p className="text-[11px] text-amber-700">For review</p>
            </div>
          </div>

          {unansweredCount > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3">
              <p className="text-sm font-semibold text-amber-800">
                You still have unanswered questions.
              </p>
              <p className="mt-1 text-xs leading-5 text-amber-700">
                You can go back and answer them before submitting. Unanswered
                questions will be submitted without an answer if you continue.
              </p>
            </div>
          ) : (
            <div className="rounded-xl border border-green-200 bg-green-50 p-3">
              <p className="text-sm font-semibold text-green-800">
                All questions have been answered.
              </p>
              <p className="mt-1 text-xs text-green-700">
                You can submit your assessment now.
              </p>
            </div>
          )}

          {markedCount > 0 && (
            <p className="text-xs text-[#64748B]">
              You have {markedCount} question(s) marked for review. Make sure
              you have checked them before submitting.
            </p>
          )}

          <div className="flex flex-wrap justify-end gap-2 border-t border-[#E2E8F0] pt-4">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setShowSubmitConfirmation(false)}
              disabled={submitting}
            >
              Review Answers
            </Button>

            <Button
              type="button"
              size="sm"
              onClick={confirmSubmitQuiz}
              disabled={submitting}
            >
              {submitting ? "Submitting..." : "Confirm Submission"}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Past Results Viewer */}
      <Modal
        open={Boolean(resultsAssessment)}
        onClose={() => setResultsAssessmentId(null)}
        title={resultsAssessment?.title ?? "Assessment Results"}
        subtitle={
          resultsAssessment
            ? `${resultsAssessment.course_title} · Result Summary`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {resultsAssessment && latestResultsAttempt ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] p-4">
              <div>
                <p className="text-sm font-extrabold text-[#171717]">
                  Score: {latestResultsAttempt.score_pct}% (
                  {latestResultsAttempt.correct_count}/
                  {latestResultsAttempt.total_questions} correct)
                </p>

                <p className="text-xs text-[#64748B]">
                  Submitted{" "}
                  {formatSubmittedDate(latestResultsAttempt.submitted_at)}
                </p>
              </div>

              <Badge
                variant={latestResultsAttempt.passed ? "success" : "warning"}
              >
                {latestResultsAttempt.passed ? "Passed" : "Needs Review"}
              </Badge>
            </div>

            <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {latestResultsAttempt.review.map((question, index) => (
                <div
                  key={question.question_id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                >
                  <p className="font-bold text-[#171717]">
                    {index + 1}. {question.prompt}
                  </p>

                  <p className="mt-1 font-semibold text-[#16A34A]">
                    Correct answer:{" "}
                    {question.options[question.correct_index]}
                  </p>

                  <p className="mt-1 text-[#64748B]">
                    Your answer:{" "}
                    {typeof question.selected_index === "number"
                      ? question.options[question.selected_index]
                      : "Not answered"}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ) : (
          <p className="text-xs text-[#64748B]">
            No attempts recorded for this assessment yet.
          </p>
        )}
      </Modal>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3.5">
        {(
          [
            ["all", `All Assessments (${assessments.length})`],
            ["available", `Available (${availableCount})`],
            ["upcoming", `Upcoming (${upcomingCount})`],
            ["completed", `Completed (${completedCount})`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setFilter(value)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
              filter === value
                ? "border-[#6D28D9] bg-[#6D28D9] text-white"
                : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#DDD6FE]",
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Assessment Cards */}
      {loading ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
          Loading your assessments...
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-8 text-center">
          <FileCheck2 className="mx-auto size-8 text-[#94A3B8]" />

          <p className="mt-3 text-sm font-semibold text-[#171717]">
            {filter === "upcoming"
              ? "No scheduled assessments"
              : "No assessments available"}
          </p>

          <p className="mt-1 text-xs text-[#64748B]">
            {filter === "upcoming"
              ? "Scheduled assessment dates are not configured yet."
              : "Published assessments from your enrolled courses will appear here."}
          </p>
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {visible.map((assessment) => {
            const latest = assessment.attempts[0];
            const isPassed = latest?.passed === true;

            return (
              <Card
                key={assessment.id}
                className="flex flex-col justify-between border-[#E2E8F0] bg-white"
              >
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant={isPassed ? "success" : "brand"}>
                      {isPassed ? "Completed" : "Available"}
                    </Badge>

                    <span className="text-xs font-medium text-[#64748B]">
                      {latest
                        ? "Previous attempt recorded"
                        : "Ready to start"}
                    </span>
                  </div>

                  <CardTitle className="pt-1 text-base font-bold text-[#171717]">
                    {assessment.title}
                  </CardTitle>

                  <p className="text-xs text-[#64748B]">
                    {assessment.course_title}
                  </p>

                  {assessment.description && (
                    <p className="line-clamp-2 text-xs text-[#64748B]">
                      {assessment.description}
                    </p>
                  )}
                </CardHeader>

                <CardContent className="space-y-4">
                  <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center text-xs">
                    <div>
                      <p className="inline-flex items-center gap-1 text-[#64748B]">
                        <Clock className="size-3.5 text-[#6D28D9]" />
                        Duration
                      </p>

                      <p className="mt-0.5 font-bold text-[#171717]">
                        {assessment.duration_minutes} min
                      </p>
                    </div>

                    <div>
                      <p className="inline-flex items-center gap-1 text-[#64748B]">
                        <HelpCircle className="size-3.5 text-[#6D28D9]" />
                        Questions
                      </p>

                      <p className="mt-0.5 font-bold text-[#171717]">
                        {assessment.questions.length}
                      </p>
                    </div>

                    <div>
                      <p className="inline-flex items-center gap-1 text-[#64748B]">
                        <FileCheck2 className="size-3.5 text-[#6D28D9]" />
                        Score
                      </p>

                      <p className="mt-0.5 font-bold text-[#171717]">
                        {latest ? `${latest.score_pct}%` : "Not attempted"}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {isPassed ? (
                      <span className="inline-flex items-center gap-1.5 rounded-lg bg-green-50 px-3 py-2 text-xs font-semibold text-green-700">
                        <CheckCircle2 className="size-4" />
                        Completed
                      </span>
                    ) : (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() =>
                          openAssessmentRunner(assessment.id)
                        }
                        disabled={assessment.questions.length === 0}
                      >
                        {latest ? (
                          <RotateCcw className="size-4" />
                        ) : (
                          <PlayCircle className="size-4" />
                        )}

                        <span>
                          {latest ? "Retake Quiz" : "Start Assessment"}
                        </span>
                      </Button>
                    )}

                    {assessment.attempts.length > 0 && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setResultsAssessmentId(assessment.id)
                        }
                      >
                        <Eye className="size-4" />
                        <span>View Results</span>
                      </Button>
                    )}
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}

      {/* Past Attempts Table */}
      <Card className="border-[#E2E8F0] bg-white">
        <CardHeader>
          <CardTitle className="text-base font-bold text-[#171717]">
            Past Attempts ({allAttempts.length})
          </CardTitle>
        </CardHeader>

        <CardContent>
          {loading ? (
            <p className="text-xs text-[#64748B]">
              Loading attempt history...
            </p>
          ) : allAttempts.length === 0 ? (
            <p className="text-xs text-[#64748B]">
              No assessment attempts submitted yet.
            </p>
          ) : (
            <div>
              <table className="block w-full border-collapse text-left text-xs lg:table">
                <thead className="hidden lg:table-header-group">
                  <tr className="border-b border-[#E2E8F0] text-[#64748B]">
                    <th className="py-2.5 font-semibold">Assessment</th>
                    <th className="py-2.5 font-semibold">Course</th>
                    <th className="py-2.5 font-semibold">Submitted</th>
                    <th className="py-2.5 font-semibold">Score</th>
                    <th className="py-2.5 font-semibold">Status</th>
                  </tr>
                </thead>

                <tbody className="block space-y-2.5 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0]">
                  {allAttempts.map((attempt) => (
                    <tr
                      key={attempt.id}
                      className="block rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/50 p-3 lg:table-row lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
                    >
                      <td className="block pb-1 font-semibold text-[#171717] lg:table-cell lg:py-3">
                        {attempt.assessmentTitle}
                      </td>

                      <td className="flex items-center justify-between gap-2 py-0.5 text-[#64748B] lg:table-cell lg:py-3">
                        <span className="text-[10px] font-semibold uppercase lg:hidden">
                          Course
                        </span>

                        <span>{attempt.courseTitle}</span>
                      </td>

                      <td className="flex items-center justify-between gap-2 py-0.5 text-[#64748B] tabular-nums lg:table-cell lg:py-3">
                        <span className="text-[10px] font-semibold uppercase lg:hidden">
                          Submitted
                        </span>

                        <span>
                          {formatSubmittedDate(attempt.submitted_at)}
                        </span>
                      </td>

                      <td className="flex items-center justify-between gap-2 py-0.5 font-bold text-[#171717] tabular-nums lg:table-cell lg:py-3">
                        <span className="font-sans text-[10px] font-semibold uppercase text-[#64748B] lg:hidden">
                          Score
                        </span>

                        <span>
                          {attempt.score_pct}% ({attempt.correct_count}/
                          {attempt.total_questions})
                        </span>
                      </td>

                      <td className="flex items-center justify-between gap-2 pt-1 lg:table-cell lg:py-3">
                        <span className="text-[10px] font-semibold uppercase text-[#64748B] lg:hidden">
                          Status
                        </span>

                        <Badge
                          variant={attempt.passed ? "success" : "warning"}
                        >
                          {attempt.passed ? "Passed" : "Needs Review"}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}