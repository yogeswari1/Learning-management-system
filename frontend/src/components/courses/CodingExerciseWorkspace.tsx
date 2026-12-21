import { useEffect, useState } from "react";
import Editor from "@monaco-editor/react";
import {
  AlertCircle,
  CheckCircle2,
  Code2,
  FlaskConical,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Terminal,
  XCircle,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { ApiError } from "@/lib/api";
import {
  CODING_LANGUAGE_META,
  fetchLearnerExerciseSubmissions,
  runLearnerExerciseCode,
  runLearnerExerciseTests,
  submitLearnerExerciseSolution,
  type CodingSubmissionRecord,
  type LearnerCodingExerciseRecord,
  type RunCodeResponse,
  type RunTestsResponse,
} from "@/lib/coding-exercises-api";

interface CodingExerciseWorkspaceProps {
  courseId: string;
  exercise: LearnerCodingExerciseRecord;
  onExercisePassed?: (exerciseId: string) => void;
}

export function CodingExerciseWorkspace({
  courseId,
  exercise,
  onExercisePassed,
}: CodingExerciseWorkspaceProps) {
  const langMeta = CODING_LANGUAGE_META[exercise.language] ?? {
    label: exercise.language,
    monacoId: exercise.language,
    defaultStarter: "",
  };

  const [code, setCode] = useState(
    exercise.starter_code || langMeta.defaultStarter
  );
  const [customStdin, setCustomStdin] = useState(
    exercise.sample_test_cases[0]?.stdin ?? ""
  );
  const [isRunning, setIsRunning] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [runOutput, setRunOutput] = useState<RunCodeResponse | null>(null);
  const [testOutput, setTestOutput] = useState<RunTestsResponse | null>(null);
  const [submission, setSubmission] = useState<CodingSubmissionRecord | null>(
    null
  );
  const [history, setHistory] = useState<CodingSubmissionRecord[]>([]);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    setCode(exercise.starter_code || langMeta.defaultStarter);
    setCustomStdin(exercise.sample_test_cases[0]?.stdin ?? "");
    setRunOutput(null);
    setTestOutput(null);
    setSubmission(null);
    setErrorMessage(null);

    let active = true;
    fetchLearnerExerciseSubmissions(courseId, exercise.id)
      .then((items) => {
        if (!active) return;
        setHistory(items);
        if (items.length > 0) {
          setSubmission(items[0]);
        }
      })
      .catch(() => {
        if (active) setHistory([]);
      });

    return () => {
      active = false;
    };
  }, [courseId, exercise.id, exercise.starter_code, exercise.sample_test_cases, langMeta.defaultStarter]);

  const busy = isRunning || isTesting || isSubmitting;

  const formatExecutionError = (err: unknown): string => {
    if (err instanceof ApiError) {
      if (err.status === 401 || err.status === 404) {
        return "Code execution requires an active Django backend session. Please ensure the backend server is running and you are signed in with a Learner account.";
      }
      if (err.status === 503) {
        return err.message;
      }
      return err.message;
    }
    return err instanceof Error
      ? err.message
      : "Failed to execute code via backend.";
  };

  const handleRunCode = async () => {
    setIsRunning(true);
    setErrorMessage(null);
    try {
      const res = await runLearnerExerciseCode(courseId, exercise.id, {
        source_code: code,
        stdin: customStdin,
      });
      setRunOutput(res);
    } catch (err) {
      setErrorMessage(formatExecutionError(err));
    } finally {
      setIsRunning(false);
    }
  };

  const handleRunTests = async () => {
    setIsTesting(true);
    setErrorMessage(null);
    try {
      const res = await runLearnerExerciseTests(courseId, exercise.id, {
        source_code: code,
      });
      setTestOutput(res);
    } catch (err) {
      setErrorMessage(formatExecutionError(err));
    } finally {
      setIsTesting(false);
    }
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await submitLearnerExerciseSolution(courseId, exercise.id, {
        source_code: code,
      });
      setSubmission(res);
      setTestOutput(res);
      setHistory((prev) => [res, ...prev]);
      if (res.status === "passed" && onExercisePassed) {
        onExercisePassed(exercise.id);
      }
    } catch (err) {
      setErrorMessage(formatExecutionError(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeTestReport = testOutput ?? submission;

  return (
    <Card className="overflow-hidden border-[#E2E8F0] bg-white py-0">
      {/* Exercise Header */}
      <CardHeader className="border-b border-[#E2E8F0] bg-[#171717] px-5 py-4 text-white">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">
                <Code2 className="mr-1 size-3" />
                {langMeta.label}
              </Badge>
              <Badge variant="secondary" className="capitalize">
                {exercise.difficulty}
              </Badge>
              <span className="text-xs text-slate-300">
                Max Score: {exercise.max_score} pts · Time Limit:{" "}
                {exercise.time_limit_seconds}s
              </span>
            </div>
            <CardTitle className="text-base font-bold text-white sm:text-lg">
              {exercise.title}
            </CardTitle>
          </div>

          {submission && (
            <div className="flex items-center gap-2 rounded-lg bg-white/10 px-3 py-1.5 text-xs">
              <span className="text-slate-300">Latest Submission:</span>
              <Badge
                variant={
                  submission.status === "passed"
                    ? "success"
                    : submission.status === "partial"
                      ? "warning"
                      : "destructive"
                }
                className="uppercase"
              >
                {submission.status.replace(/_/g, " ")} ({submission.score}/
                {submission.max_score})
              </Badge>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        {/* Problem Description & Instructions */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
            <p className="font-bold text-[#171717]">Problem Description</p>
            <p className="whitespace-pre-line leading-relaxed text-[#334155]">
              {exercise.description}
            </p>
          </div>

          <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3.5 text-xs">
            <p className="font-bold text-[#171717]">Instructions</p>
            <p className="whitespace-pre-line leading-relaxed text-[#334155]">
              {exercise.instructions ||
                "Write your solution in the editor below and run tests before submitting."}
            </p>
          </div>
        </div>

        {/* Sample Test Cases Preview */}
        {exercise.sample_test_cases.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-bold text-[#171717]">
              Sample Test Cases ({exercise.sample_test_cases.length})
              {exercise.hidden_test_count > 0 && (
                <span className="ml-2 font-normal text-[#64748B]">
                  + {exercise.hidden_test_count} hidden test case(s) evaluated on Submit
                </span>
              )}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {exercise.sample_test_cases.map((tc) => (
                <div
                  key={tc.id}
                  className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs"
                >
                  <p className="font-semibold text-[#171717]">{tc.name}</p>
                  <div className="mt-1 grid grid-cols-2 gap-2 font-mono text-[11px] text-[#475569]">
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-[#64748B]">
                        Input
                      </span>
                      <pre className="whitespace-pre-wrap break-all">
                        {tc.stdin || "(empty)"}
                      </pre>
                    </div>
                    <div>
                      <span className="block text-[10px] font-sans uppercase text-[#64748B]">
                        Expected
                      </span>
                      <pre className="whitespace-pre-wrap break-all">
                        {tc.expected_output}
                      </pre>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Monaco Code Editor */}
        <div className="overflow-hidden rounded-lg border border-[#E2E8F0]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2">
            <span className="text-xs font-semibold text-[#171717]">
              Code Editor ({langMeta.label})
            </span>
            <Button
              type="button"
              variant="ghost"
              size="xs"
              onClick={() => setCode(exercise.starter_code || langMeta.defaultStarter)}
            >
              <RotateCcw className="size-3.5" />
              <span>Reset Starter Code</span>
            </Button>
          </div>
          <div className="h-80 w-full bg-[#1E1E1E]">
            <Editor
              height="100%"
              language={langMeta.monacoId}
              value={code}
              theme="vs-dark"
              onChange={(val) => setCode(val ?? "")}
              options={{
                minimap: { enabled: false },
                fontSize: 13,
                scrollBeyondLastLine: false,
                automaticLayout: true,
                tabSize: 4,
              }}
            />
          </div>
        </div>

        {/* Custom Input + Action Buttons */}
        <div className="flex flex-col gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex-1 space-y-1">
            <label
              htmlFor="coding-custom-stdin"
              className="text-xs font-semibold text-[#171717]"
            >
              Custom Input (stdin for Run Code)
            </label>
            <Textarea
              id="coding-custom-stdin"
              rows={2}
              value={customStdin}
              onChange={(e) => setCustomStdin(e.target.value)}
              placeholder="Optional standard input..."
              className="bg-white font-mono text-xs"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void handleRunCode()}
            >
              {isRunning ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Play className="size-3.5" />
              )}
              <span>Run Code</span>
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={busy}
              onClick={() => void handleRunTests()}
            >
              {isTesting ? (
                <Loader2 className="animate-spin" />
              ) : (
                <FlaskConical className="size-3.5" />
              )}
              <span>Run Tests</span>
            </Button>
            <Button
              type="button"
              size="sm"
              disabled={busy}
              onClick={() => void handleSubmit()}
            >
              {isSubmitting ? (
                <Loader2 className="animate-spin" />
              ) : (
                <Send className="size-3.5" />
              )}
              <span>Submit Solution</span>
            </Button>
          </div>
        </div>

        {/* Error Alert */}
        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-700"
          >
            <AlertCircle className="mt-0.5 size-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* Output Panel */}
        {runOutput && (
          <div className="space-y-2 rounded-lg border border-[#E2E8F0] bg-[#0F172A] p-3.5 text-xs text-slate-100">
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-semibold">
                <Terminal className="size-3.5 text-[#A78BFA]" />
                Run Output · {runOutput.status_description}
              </span>
              {runOutput.execution_time_ms !== null && (
                <span className="text-[11px] text-slate-400">
                  {runOutput.execution_time_ms} ms
                </span>
              )}
            </div>
            {runOutput.stdout && (
              <pre className="whitespace-pre-wrap rounded bg-black/30 p-2 font-mono text-[11px] text-emerald-300">
                {runOutput.stdout}
              </pre>
            )}
            {runOutput.compile_output && (
              <pre className="whitespace-pre-wrap rounded bg-black/30 p-2 font-mono text-[11px] text-amber-300">
                {runOutput.compile_output}
              </pre>
            )}
            {runOutput.stderr && (
              <pre className="whitespace-pre-wrap rounded bg-black/30 p-2 font-mono text-[11px] text-rose-300">
                {runOutput.stderr}
              </pre>
            )}
            {!runOutput.stdout && !runOutput.stderr && !runOutput.compile_output && (
              <p className="font-mono text-[11px] text-slate-400">
                (No output printed to stdout)
              </p>
            )}
          </div>
        )}

        {/* Test Case Results & Submission Status */}
        {activeTestReport && (
          <div className="space-y-3 rounded-lg border border-[#E2E8F0] bg-white p-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-xs font-bold text-[#171717]">
                Test Case Results ({activeTestReport.passed_tests}/
                {activeTestReport.total_tests} Passed)
              </p>
              <Badge
                variant={
                  activeTestReport.status === "passed"
                    ? "success"
                    : activeTestReport.status === "partial"
                      ? "warning"
                      : "destructive"
                }
                className="uppercase"
              >
                {activeTestReport.status.replace(/_/g, " ")} · Score:{" "}
                {activeTestReport.score}/{activeTestReport.max_score}
              </Badge>
            </div>

            <div className="space-y-2">
              {activeTestReport.test_results.map((tr, index) => (
                <div
                  key={tr.id ?? `${tr.test_case_name}-${index}`}
                  className="rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#171717]">
                      {tr.passed ? (
                        <CheckCircle2 className="size-4 text-[#16A34A]" />
                      ) : (
                        <XCircle className="size-4 text-red-600" />
                      )}
                      {tr.test_case_name}
                    </span>
                    <span className="text-[11px] text-[#64748B]">
                      {tr.status_label}
                      {tr.execution_time_ms !== null
                        ? ` · ${tr.execution_time_ms} ms`
                        : ""}
                    </span>
                  </div>

                  {!tr.is_hidden && !tr.passed && (
                    <div className="mt-2 grid gap-2 font-mono text-[11px] sm:grid-cols-2">
                      <div className="rounded bg-white p-2">
                        <span className="block font-sans text-[10px] text-[#64748B]">
                          Expected
                        </span>
                        <pre className="whitespace-pre-wrap">{tr.expected_output}</pre>
                      </div>
                      <div className="rounded bg-white p-2">
                        <span className="block font-sans text-[10px] text-[#64748B]">
                          Actual Output
                        </span>
                        <pre className="whitespace-pre-wrap">
                          {tr.actual_output || tr.stderr || "(empty)"}
                        </pre>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Recent Submission History */}
        {history.length > 0 && (
          <div className="space-y-1.5 border-t border-[#E2E8F0] pt-3">
            <p className="text-xs font-bold text-[#171717]">
              Submission History ({history.length})
            </p>
            <div className="space-y-1">
              {history.slice(0, 5).map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-1.5 text-[11px]"
                >
                  <span className="font-medium capitalize text-[#171717]">
                    {item.status.replace(/_/g, " ")} ({item.passed_tests}/
                    {item.total_tests} tests)
                  </span>
                  <span className="text-[#64748B]">
                    Score: {item.score}/{item.max_score} ·{" "}
                    {new Date(item.created_at).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
