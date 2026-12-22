import { useEffect, useRef, useState } from "react";
import {
  CheckCircle2,
  Clock,
  Eye,
  FileCheck2,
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
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { KpiCard, type KpiMetricItem } from "@/components/ui/kpi-card";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import type {
  LearnerAssessmentStatus,
  LearnerDemoAssessment,
} from "@/data/learnerDemoData";
import { cn } from "@/lib/utils";

type AssessmentFilter = "all" | LearnerAssessmentStatus;

export function LearnerAssessmentsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { assessments, submitAssessmentAttempt } = useLearnerDemo();

  const [filter, setFilter] = useState<AssessmentFilter>("all");
  const startParam = searchParams.get("start");
  const [runnerAssessmentId, setRunnerAssessmentId] = useState<string | null>(
    startParam
  );
  const [resultsAssessmentId, setResultsAssessmentId] = useState<string | null>(
    null
  );
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [justSubmitted, setJustSubmitted] = useState(false);
const [timeLeftSeconds, setTimeLeftSeconds] = useState<number | null>(null);
const submissionGuard = useRef(false);
  const activeAssessment: LearnerDemoAssessment | null = runnerAssessmentId
    ? (assessments.find((a) => a.id === runnerAssessmentId) ?? null)
    : null;

  const resultsAssessment: LearnerDemoAssessment | null = resultsAssessmentId
    ? (assessments.find((a) => a.id === resultsAssessmentId) ?? null)
    : null;

  const availableCount = assessments.filter((a) => a.status === "available").length;
  const upcomingCount = assessments.filter((a) => a.status === "upcoming").length;
  const completedCount = assessments.filter(
    (a) => a.status === "completed" || a.attempts[0]?.passed === true
  ).length;
  const allAttempts = assessments.flatMap((a) =>
    a.attempts.map((att) => ({
      ...att,
      assessmentId: a.id,
      assessmentTitle: a.title,
      courseTitle: a.courseTitle,
    }))
  );
  const avgScore =
    allAttempts.length > 0
      ? Math.round(
          allAttempts.reduce((sum, a) => sum + a.scorePct, 0) /
            allAttempts.length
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
      caption: "Scheduled checkpoints",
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
      caption: "Demo attempt evaluations",
      icon: Trophy,
      isAvailable: avgScore !== null,
      tone: "brand",
    },
  ];

  const visible = assessments.filter((item) => {
    if (filter === "all") return true;
    if (filter === "completed") {
      return item.status === "completed" || item.attempts[0]?.passed === true;
    }
    return item.status === filter && item.attempts[0]?.passed !== true;
  });

  const openAssessmentRunner = (assessmentId: string) => {
    const assessment = assessments.find((item) => item.id === assessmentId);
    if (!assessment) return;

    submissionGuard.current = false;
    setAnswers({});
    setTimeLeftSeconds(assessment.durationMinutes * 60);
    setJustSubmitted(false);
    setRunnerAssessmentId(assessmentId);
  };

  const closeRunner = () => {
    setRunnerAssessmentId(null);
    setJustSubmitted(false);
    setTimeLeftSeconds(null);
    submissionGuard.current = false;
    if (searchParams.has("start")) {
      const next = new URLSearchParams(searchParams);
      next.delete("start");
      setSearchParams(next, { replace: true });
    }
  };

  const handleSubmitQuiz = () => {
    if (!activeAssessment || submissionGuard.current) return;
    submissionGuard.current = true;
    submitAssessmentAttempt(activeAssessment.id, answers);
    setJustSubmitted(true);
  };

  // Initialize the countdown when an assessment is opened directly via its URL.
  useEffect(() => {
    if (!activeAssessment) {
      setTimeLeftSeconds(null);
      return;
    }

    submissionGuard.current = false;
    setTimeLeftSeconds(activeAssessment.durationMinutes * 60);
  }, [activeAssessment?.id]);

  // Run a one-second countdown while the quiz is active.
  useEffect(() => {
    if (!activeAssessment || justSubmitted || timeLeftSeconds === null || timeLeftSeconds <= 0) {
      return;
    }

    const timer = window.setInterval(() => {
      setTimeLeftSeconds((current) => {
        if (current === null) return null;
        if (current <= 1) {
          window.clearInterval(timer);
          return 0;
        }
        return current - 1;
      });
    }, 1000);

    return () => window.clearInterval(timer);
  }, [activeAssessment?.id, justSubmitted, timeLeftSeconds === null, timeLeftSeconds !== null && timeLeftSeconds <= 0]);

  // Automatically submit the answers when the countdown reaches zero.
  useEffect(() => {
    if (
      !activeAssessment ||
      justSubmitted ||
      timeLeftSeconds !== 0 ||
      submissionGuard.current
    ) {
      return;
    }

    submissionGuard.current = true;
    submitAssessmentAttempt(activeAssessment.id, answers);
    setJustSubmitted(true);
  }, [timeLeftSeconds, activeAssessment?.id, justSubmitted, submitAssessmentAttempt, answers]);

  const latestRunnerAttempt = activeAssessment?.attempts[0] ?? null;
  const latestResultsAttempt = resultsAssessment?.attempts[0] ?? null;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Learner Portal · Evaluations"
        title="Assessments"
        description="Complete interactive quizzes, review past attempts, and inspect question-level explanations."
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpiItems.map((item) => (
          <KpiCard key={item.id} item={item} showInlineBadge={false} />
        ))}
      </div>

      {/* Interactive Demo Assessment Runner Modal */}
      <Modal
        open={Boolean(activeAssessment)}
        onClose={closeRunner}
        title={activeAssessment?.title ?? "Demo Assessment"}
        subtitle={
          activeAssessment
            ? `${activeAssessment.courseTitle} · ${activeAssessment.durationMinutes} min · Passing ${activeAssessment.passingScorePct}% (Demo Mode)`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {activeAssessment && (
          <div className="space-y-5">
            {justSubmitted && latestRunnerAttempt ? (
              <div className="space-y-4">
                <div
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4",
                    latestRunnerAttempt.passed
                      ? "border-green-200 bg-green-50"
                      : "border-amber-200 bg-amber-50"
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
                        Demo Score: {latestRunnerAttempt.scorePct}% (
                        {latestRunnerAttempt.correctCount}/
                        {latestRunnerAttempt.totalQuestions} correct)
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {latestRunnerAttempt.passed
                          ? "You passed this assessment. It is now marked as completed."
                          : "You failed this assessment. Review your answers and retake the quiz."}
                      </p>
                    </div>
                  </div>
                  <Badge
                    variant={
                      latestRunnerAttempt.passed ? "success" : "warning"
                    }
                  >
                    {latestRunnerAttempt.passed ? "Passed" : "Needs Review"}
                  </Badge>
                </div>

                <div className="max-h-72 space-y-3 overflow-y-auto pr-1">
                  {activeAssessment.questions.map((q, idx) => {
                    const chosen = latestRunnerAttempt.selectedAnswers?.[q.id];
                    const isRight = chosen === q.correctIndex;
                    return (
                      <div
                        key={q.id}
                        className="space-y-1.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs"
                      >
                        <p className="font-bold text-[#171717]">
                          {idx + 1}. {q.prompt}
                        </p>
                        <p
                          className={
                            isRight
                              ? "font-semibold text-[#16A34A]"
                              : "font-semibold text-[#DC2626]"
                          }
                        >
                          Your answer:{" "}
                          {typeof chosen === "number"
                            ? q.options[chosen]
                            : "Not answered"}
                        </p>
                        {!isRight && (
                          <p className="font-semibold text-[#16A34A]">
                            Correct answer: {q.options[q.correctIndex]}
                          </p>
                        )}
                        <p className="text-[#64748B]">{q.explanation}</p>
                      </div>
                    );
                  })}
                </div>

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  {!latestRunnerAttempt.passed && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openAssessmentRunner(activeAssessment.id)}
                    >
                      <RotateCcw className="size-3.5" />
                      <span>Retake Quiz</span>
                    </Button>
                  )}
                  <Button type="button" size="sm" onClick={closeRunner}>
                    Done
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3.5 py-2 text-xs text-[#5B21B6]">
                  <span>
                    Answered{" "}
                    <strong>{Object.keys(answers).length}</strong> of{" "}
                    <strong>{activeAssessment.questions.length}</strong> sample
                    questions
                  </span>
                  <div className="flex items-center gap-2">
                    <Badge variant="brand">Demo Evaluation</Badge>
                    <Badge variant={timeLeftSeconds !== null && timeLeftSeconds <= 60 ? "warning" : "brand"}>
                      Time Left: {String(Math.floor((timeLeftSeconds ?? 0) / 60)).padStart(2, "0")}:
                      {String((timeLeftSeconds ?? 0) % 60).padStart(2, "0")}
                    </Badge>
                  </div>
                </div>

                <div className="max-h-80 space-y-4 overflow-y-auto pr-1">
                  {activeAssessment.questions.map((q, qIdx) => (
                    <fieldset
                      key={q.id}
                      className="space-y-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4"
                    >
                      <legend className="px-1 text-xs font-bold text-[#171717]">
                        Question {qIdx + 1}: {q.prompt}
                      </legend>
                      <div className="space-y-1.5">
                        {q.options.map((opt, optIdx) => {
                          const selected = answers[q.id] === optIdx;
                          return (
                            <label
                              key={optIdx}
                              className={cn(
                                "flex cursor-pointer items-center gap-2.5 rounded-lg border px-3 py-2 text-xs transition-colors",
                                selected
                                  ? "border-[#6D28D9] bg-[#F5F3FF] font-semibold text-[#5B21B6]"
                                  : "border-[#E2E8F0] bg-white text-[#171717] hover:border-[#DDD6FE]"
                              )}
                            >
                              <input
                                type="radio"
                                name={q.id}
                                checked={selected}
                                onChange={() =>
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [q.id]: optIdx,
                                  }))
                                }
                                className="accent-[#6D28D9]"
                              />
                              <span>{opt}</span>
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  ))}
                </div>

                <div className="flex flex-wrap justify-end gap-2 pt-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={closeRunner}
                  >
                    Cancel
                  </Button>
                  <Button type="button" size="sm" onClick={handleSubmitQuiz}>
                    Submit Assessment
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* Past Results Viewer Modal */}
      <Modal
        open={Boolean(resultsAssessment)}
        onClose={() => setResultsAssessmentId(null)}
        title={resultsAssessment?.title ?? "Assessment Results"}
        subtitle={
          resultsAssessment
            ? `${resultsAssessment.courseTitle} · Demo Result Summary`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {resultsAssessment && latestResultsAttempt ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] p-4">
              <div>
                <p className="text-sm font-extrabold text-[#171717]">
                  Score: {latestResultsAttempt.scorePct}% (
                  {latestResultsAttempt.correctCount}/
                  {latestResultsAttempt.totalQuestions} correct)
                </p>
                <p className="text-xs text-[#64748B]">
                  Submitted {latestResultsAttempt.submittedAt}
                </p>
              </div>
              <Badge
                variant={latestResultsAttempt.passed ? "success" : "warning"}
              >
                {latestResultsAttempt.passed ? "Passed" : "Needs Review"}
              </Badge>
            </div>

            <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {resultsAssessment.questions.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                >
                  <p className="font-bold text-[#171717]">
                    {idx + 1}. {q.prompt}
                  </p>
                  <p className="mt-1 font-semibold text-[#16A34A]">
                    Answer: {q.options[q.correctIndex]}
                  </p>
                  <p className="mt-0.5 text-[#64748B]">{q.explanation}</p>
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
        ).map(([val, label]) => (
          <button
            key={val}
            type="button"
            onClick={() => setFilter(val)}
            className={cn(
              "rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
              filter === val
                ? "border-[#6D28D9] bg-[#6D28D9] text-white"
                : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#DDD6FE]"
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Assessment Cards */}
      <div className="grid gap-4 md:grid-cols-2">
        {visible.map((asm) => {
          const latest = asm.attempts[0];
          const isPassed = latest?.passed === true;
          const cardStatus = isPassed ? "completed" : asm.status;
          return (
            <Card
              key={asm.id}
              className="flex flex-col justify-between border-[#E2E8F0] bg-white"
            >
              <CardHeader className="pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge
                    variant={
                      cardStatus === "completed"
                        ? "success"
                        : cardStatus === "available"
                          ? "brand"
                          : "warning"
                    }
                  >
                    {cardStatus === "completed"
                      ? "Completed"
                      : cardStatus === "available"
                        ? "Available"
                        : "Upcoming"}
                  </Badge>
                  <span className="text-xs font-medium text-[#64748B]">
                    {asm.scheduledLabel}
                  </span>
                </div>
                <CardTitle className="pt-1 text-base font-bold text-[#171717]">
                  {asm.title}
                </CardTitle>
                <p className="text-xs text-[#64748B]">{asm.courseTitle}</p>
              </CardHeader>

              <CardContent className="space-y-4">
                <div className="grid grid-cols-3 gap-2 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-center text-xs">
                  <div>
                    <p className="inline-flex items-center gap-1 text-[#64748B]">
                      <Clock className="size-3.5 text-[#6D28D9]" />
                      Duration
                    </p>
                    <p className="mt-0.5 font-bold text-[#171717]">
                      {asm.durationMinutes} min
                    </p>
                  </div>
                  <div>
                    <p className="inline-flex items-center gap-1 text-[#64748B]">
                      <HelpCircle className="size-3.5 text-[#6D28D9]" />
                      Questions
                    </p>
                    <p className="mt-0.5 font-bold text-[#171717]">
                      {asm.questions.length}
                    </p>
                  </div>
                  <div>
                    <p className="inline-flex items-center gap-1 text-[#64748B]">
                      <FileCheck2 className="size-3.5 text-[#6D28D9]" />
                      Score
                    </p>
                    <p className="mt-0.5 font-bold text-[#171717]">
                      {latest ? `${latest.scorePct}%` : "Not attempted"}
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
                      onClick={() => openAssessmentRunner(asm.id)}
                    >
                      {latest ? (
                        <RotateCcw className="size-4" />
                      ) : (
                        <PlayCircle className="size-4" />
                      )}
                      <span>{latest ? "Retake Quiz" : "Start Assessment"}</span>
                    </Button>
                  )}
                  {asm.attempts.length > 0 && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setResultsAssessmentId(asm.id)}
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

      {/* Past Attempts Table */}
      <Card className="border-[#E2E8F0] bg-white">
        <CardHeader>
          <CardTitle className="text-base font-bold text-[#171717]">
            Past Attempts ({allAttempts.length})
          </CardTitle>
        </CardHeader>
        <CardContent>
          {allAttempts.length === 0 ? (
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
                  {allAttempts.map((att) => (
                    <tr
                      key={att.id}
                      className="block rounded-xl border border-[#E2E8F0] bg-[#F8FAFC]/50 p-3 lg:table-row lg:rounded-none lg:border-0 lg:bg-transparent lg:p-0"
                    >
                      <td className="block pb-1 font-semibold text-[#171717] lg:table-cell lg:py-3">
                        {att.assessmentTitle}
                      </td>
                      <td className="flex items-center justify-between gap-2 py-0.5 text-[#64748B] lg:table-cell lg:py-3">
                        <span className="text-[10px] font-semibold uppercase lg:hidden">
                          Course
                        </span>
                        <span>{att.courseTitle}</span>
                      </td>
                      <td className="flex items-center justify-between gap-2 py-0.5 text-[#64748B] tabular-nums lg:table-cell lg:py-3">
                        <span className="text-[10px] font-semibold uppercase lg:hidden">
                          Submitted
                        </span>
                        <span>{att.submittedAt}</span>
                      </td>
                      <td className="flex items-center justify-between gap-2 py-0.5 font-bold text-[#171717] tabular-nums lg:table-cell lg:py-3">
                        <span className="font-sans text-[10px] font-semibold uppercase text-[#64748B] lg:hidden">
                          Score
                        </span>
                        <span>
                          {att.scorePct}% ({att.correctCount}/{att.totalQuestions})
                        </span>
                      </td>
                      <td className="flex items-center justify-between gap-2 pt-1 lg:table-cell lg:py-3">
                        <span className="text-[10px] font-semibold uppercase text-[#64748B] lg:hidden">
                          Status
                        </span>
                        <Badge variant={att.passed ? "success" : "warning"}>
                          {att.passed ? "Passed" : "Needs Review"}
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
