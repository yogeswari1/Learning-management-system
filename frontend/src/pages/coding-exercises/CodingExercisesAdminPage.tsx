import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  BookOpen,
  Code2,
  Eye,
  EyeOff,
  Link2,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useSearchParams } from "react-router-dom";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SampleDataBadge } from "@/components/ui/sample-data-badge";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  addDemoCourseMapping,
  addDemoExerciseTestCase,
  createDemoCodingExercise,
  deleteDemoCodingExercise,
  deleteDemoCourseMapping,
  deleteDemoExerciseTestCase,
  updateDemoCodingExercise,
  useDemoCodingExercises,
} from "@/data/codingExercisesDemoStore";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import {
  CODING_LANGUAGE_META,
  createAdminCodingExercise,
  createAdminCourseMapping,
  createAdminTestCase,
  deleteAdminCodingExercise,
  deleteAdminCourseMapping,
  deleteAdminTestCase,
  fetchAdminCodingExercises,
  updateAdminCodingExercise,
  type AdminCodingExerciseRecord,
  type CodingLanguage,
  type ExerciseDifficulty,
  type ExerciseStatus,
} from "@/lib/coding-exercises-api";

const LANGUAGE_OPTIONS: CodingLanguage[] = [
  "python",
  "javascript",
  "java",
  "typescript",
  "cpp",
  "c",
  "go",
];

export function CodingExercisesAdminPage() {
  const [searchParams] = useSearchParams();
  const preselectedCourseId = searchParams.get("courseId") ?? "";

  const demoExercises = useDemoCodingExercises();
  const { courses: demoCourses } = useDemoPlatformStore();

  const [exercises, setExercises] = useState<AdminCodingExerciseRecord[]>([]);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState("");
  const [languageFilter, setLanguageFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Create/Edit Exercise Form state
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [language, setLanguage] = useState<CodingLanguage>("python");
  const [difficulty, setDifficulty] = useState<ExerciseDifficulty>("beginner");
  const [status, setStatus] = useState<ExerciseStatus>("published");
  const [description, setDescription] = useState("");
  const [instructions, setInstructions] = useState("");
  const [starterCode, setStarterCode] = useState(
    CODING_LANGUAGE_META.python.defaultStarter
  );
  const [solutionCode, setSolutionCode] = useState("");
  const [maxScore, setMaxScore] = useState("100");
  const [timeLimit, setTimeLimit] = useState("5");
  const [isSaving, setIsSaving] = useState(false);

  // Selected exercise for managing Test Cases & Course Mappings
  const [activeExerciseId, setActiveExerciseId] = useState<string | null>(null);
  const [tcName, setTcName] = useState("");
  const [tcStdin, setTcStdin] = useState("");
  const [tcExpected, setTcExpected] = useState("");
  const [tcHidden, setTcHidden] = useState(false);

  const [mapCourseId, setMapCourseId] = useState(
    preselectedCourseId || demoCourses[0]?.id || ""
  );
  const [mapLessonTitle, setMapLessonTitle] = useState("");
  const [mapOrderIndex, setMapOrderIndex] = useState("3");

  const [deleteTarget, setDeleteTarget] =
    useState<AdminCodingExerciseRecord | null>(null);

  const loadExercises = useCallback(async () => {
    setIsLoading(true);
    setErrorMsg(null);
    try {
      const data = await fetchAdminCodingExercises({
        search: searchQuery,
        language: languageFilter,
        status: statusFilter,
      });
      setExercises(data);
      setIsDemoMode(false);
    } catch {
      setIsDemoMode(true);
      setExercises(demoExercises);
    } finally {
      setIsLoading(false);
    }
  }, [demoExercises, languageFilter, searchQuery, statusFilter]);

  useEffect(() => {
    void loadExercises();
  }, [loadExercises]);

  const displayedExercises = (isDemoMode ? demoExercises : exercises).filter(
    (ex) => {
      if (languageFilter !== "all" && ex.language !== languageFilter) {
        return false;
      }
      if (statusFilter !== "all" && ex.status !== statusFilter) {
        return false;
      }
      if (
        searchQuery.trim() &&
        !ex.title.toLowerCase().includes(searchQuery.trim().toLowerCase())
      ) {
        return false;
      }
      return true;
    }
  );

  const activeExercise =
    displayedExercises.find((e) => e.id === activeExerciseId) ?? null;

  const openCreateForm = () => {
    setEditingId(null);
    setTitle("");
    setLanguage("python");
    setDifficulty("beginner");
    setStatus("published");
    setDescription("");
    setInstructions("");
    setStarterCode(CODING_LANGUAGE_META.python.defaultStarter);
    setSolutionCode("");
    setMaxScore("100");
    setTimeLimit("5");
    setShowForm(true);
  };

  const openEditForm = (ex: AdminCodingExerciseRecord) => {
    setEditingId(ex.id);
    setTitle(ex.title);
    setLanguage(ex.language);
    setDifficulty(ex.difficulty);
    setStatus(ex.status);
    setDescription(ex.description);
    setInstructions(ex.instructions);
    setStarterCode(ex.starter_code);
    setSolutionCode(ex.solution_code);
    setMaxScore(String(ex.max_score));
    setTimeLimit(String(ex.time_limit_seconds));
    setShowForm(true);
  };

  const handleLanguageChange = (nextLang: CodingLanguage) => {
    setLanguage(nextLang);
    if (!editingId && !starterCode.trim()) {
      setStarterCode(CODING_LANGUAGE_META[nextLang].defaultStarter);
    }
  };

  const handleSaveExercise = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !description.trim()) {
      setErrorMsg("Title and problem description are required.");
      return;
    }
    setIsSaving(true);
    setErrorMsg(null);
    setFeedback(null);

    const payload = {
      title: title.trim(),
      description: description.trim(),
      instructions: instructions.trim(),
      language,
      starter_code: starterCode,
      solution_code: solutionCode,
      difficulty,
      status,
      max_score: Number.parseInt(maxScore, 10) || 100,
      time_limit_seconds: Number.parseFloat(timeLimit) || 5,
    };

    try {
      if (isDemoMode) {
        if (editingId) {
          updateDemoCodingExercise(editingId, payload);
          setFeedback("Coding exercise updated in Demo Mode.");
        } else {
          const created = createDemoCodingExercise(payload);
          setActiveExerciseId(created.id);
          setFeedback("Coding exercise created in Demo Mode.");
        }
      } else if (editingId) {
        await updateAdminCodingExercise(editingId, payload);
        setFeedback("Coding exercise updated.");
        await loadExercises();
      } else {
        const created = await createAdminCodingExercise(payload);
        setActiveExerciseId(created.id);
        setFeedback("Coding exercise created.");
        await loadExercises();
      }
      setShowForm(false);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to save coding exercise."
      );
    } finally {
      setIsSaving(false);
    }
  };

  const handleAddTestCase = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeExercise || !tcName.trim() || !tcExpected.trim()) {
      setErrorMsg("Test case name and expected output are required.");
      return;
    }
    setErrorMsg(null);
    try {
      const payload = {
        name: tcName.trim(),
        stdin: tcStdin,
        expected_output: tcExpected,
        is_hidden: tcHidden,
        weight: 1,
        order_index: activeExercise.test_cases.length + 1,
      };
      if (isDemoMode) {
        addDemoExerciseTestCase(activeExercise.id, payload);
      } else {
        await createAdminTestCase(activeExercise.id, payload);
        await loadExercises();
      }
      setTcName("");
      setTcStdin("");
      setTcExpected("");
      setTcHidden(false);
      setFeedback("Test case added.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to add test case."
      );
    }
  };

  const handleDeleteTestCase = async (testCaseId: string) => {
    if (!activeExercise) return;
    if (isDemoMode) {
      deleteDemoExerciseTestCase(activeExercise.id, testCaseId);
    } else {
      await deleteAdminTestCase(testCaseId);
      await loadExercises();
    }
  };

  const handleAddMapping = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeExercise || !mapCourseId) return;
    const course = demoCourses.find((c) => c.id === mapCourseId);
    const payload = {
      exercise: activeExercise.id,
      course_id: mapCourseId,
      course_title: course?.title ?? mapCourseId,
      lesson_title: mapLessonTitle.trim() || activeExercise.title,
      order_index: Number.parseInt(mapOrderIndex, 10) || 1,
      is_required: true,
      is_published: true,
    };
    try {
      if (isDemoMode) {
        addDemoCourseMapping(payload);
      } else {
        await createAdminCourseMapping(payload);
        await loadExercises();
      }
      setMapLessonTitle("");
      setFeedback("Exercise assigned to course curriculum.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Failed to assign exercise to course."
      );
    }
  };

  const handleRemoveMapping = async (mappingId: string) => {
    if (!activeExercise) return;
    if (isDemoMode) {
      deleteDemoCourseMapping(activeExercise.id, mappingId);
    } else {
      await deleteAdminCourseMapping(mappingId);
      await loadExercises();
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    if (isDemoMode) {
      deleteDemoCodingExercise(deleteTarget.id);
    } else {
      await deleteAdminCodingExercise(deleteTarget.id);
      await loadExercises();
    }
    if (activeExerciseId === deleteTarget.id) {
      setActiveExerciseId(null);
    }
    setDeleteTarget(null);
    setFeedback("Coding exercise deleted.");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Curriculum Labs"
        title="Coding Exercises"
        description="Create Udemy-style coding challenges, configure sample and hidden test cases, and assign exercises to courses."
        actions={
          <>
            {isDemoMode && <SampleDataBadge />}
            <Button type="button" size="sm" onClick={openCreateForm}>
              <Plus />
              <span>New Coding Exercise</span>
            </Button>
          </>
        }
      />

      {feedback && (
        <div
          role="status"
          className="rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-[#16A34A]"
        >
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700"
        >
          {errorMsg}
        </div>
      )}

      {/* Filter Bar */}
      <Card className="border-[#E2E8F0] bg-white">
        <CardContent className="flex flex-wrap items-center gap-3 p-4">
          <div className="relative min-w-56 flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search coding exercises..."
              className="pl-9"
            />
          </div>
          <Select
            aria-label="Filter by language"
            value={languageFilter}
            onChange={(e) => setLanguageFilter(e.target.value)}
            className="w-44"
          >
            <option value="all">All Languages</option>
            {LANGUAGE_OPTIONS.map((lang) => (
              <option key={lang} value={lang}>
                {CODING_LANGUAGE_META[lang].label}
              </option>
            ))}
          </Select>
          <Select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-36"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </Select>
        </CardContent>
      </Card>

      {/* Create / Edit Form */}
      {showForm && (
        <Card className="border-[#DDD6FE] bg-white">
          <CardHeader>
            <CardTitle className="text-base">
              {editingId ? "Edit Coding Exercise" : "Create Coding Exercise"}
            </CardTitle>
            <CardDescription>
              Configure language, starter code, instructions, and execution limits.
            </CardDescription>
          </CardHeader>
          <form onSubmit={(e) => void handleSaveExercise(e)}>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="ex-title">Exercise Title</Label>
                  <Input
                    id="ex-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Two Sum Pair Finder"
                    required
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ex-lang">Language</Label>
                  <Select
                    id="ex-lang"
                    value={language}
                    onChange={(e) =>
                      handleLanguageChange(e.target.value as CodingLanguage)
                    }
                  >
                    {LANGUAGE_OPTIONS.map((lang) => (
                      <option key={lang} value={lang}>
                        {CODING_LANGUAGE_META[lang].label}
                      </option>
                    ))}
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ex-diff">Difficulty</Label>
                  <Select
                    id="ex-diff"
                    value={difficulty}
                    onChange={(e) =>
                      setDifficulty(e.target.value as ExerciseDifficulty)
                    }
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </Select>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="ex-status">Status</Label>
                  <Select
                    id="ex-status"
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ExerciseStatus)}
                  >
                    <option value="published">Published</option>
                    <option value="draft">Draft</option>
                    <option value="archived">Archived</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ex-score">Max Score</Label>
                  <Input
                    id="ex-score"
                    type="number"
                    min={1}
                    max={1000}
                    value={maxScore}
                    onChange={(e) => setMaxScore(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ex-time">Time Limit (seconds)</Label>
                  <Input
                    id="ex-time"
                    type="number"
                    step="0.5"
                    min={0.5}
                    max={15}
                    value={timeLimit}
                    onChange={(e) => setTimeLimit(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ex-desc">Problem Description</Label>
                <Textarea
                  id="ex-desc"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe the problem statement clearly..."
                  required
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ex-inst">Instructions & Constraints</Label>
                <Textarea
                  id="ex-inst"
                  rows={3}
                  value={instructions}
                  onChange={(e) => setInstructions(e.target.value)}
                  placeholder="Step-by-step instructions, input/output format..."
                />
              </div>

              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="ex-starter">Starter Code</Label>
                  <Textarea
                    id="ex-starter"
                    rows={6}
                    className="font-mono text-xs"
                    value={starterCode}
                    onChange={(e) => setStarterCode(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="ex-solution">
                    Reference Solution (Super Admin Only)
                  </Label>
                  <Textarea
                    id="ex-solution"
                    rows={6}
                    className="font-mono text-xs"
                    value={solutionCode}
                    onChange={(e) => setSolutionCode(e.target.value)}
                    placeholder="Optional reference solution..."
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={isSaving}>
                  {isSaving && <Loader2 className="animate-spin" />}
                  <span>{editingId ? "Update Exercise" : "Create Exercise"}</span>
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      {/* Main Split: Exercise List + Test Cases & Course Assignment Panel */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="space-y-3 lg:col-span-7">
          {isLoading ? (
            <Card className="p-8 text-center text-sm text-[#64748B]">
              Loading coding exercises...
            </Card>
          ) : displayedExercises.length === 0 ? (
            <EmptyState
              icon={Code2}
              title="No coding exercises found"
              description="Create a coding exercise and assign it to a course curriculum."
              action={
                <Button type="button" size="sm" onClick={openCreateForm}>
                  <Plus />
                  <span>Create Coding Exercise</span>
                </Button>
              }
            />
          ) : (
            displayedExercises.map((ex) => {
              const isSelected = ex.id === activeExercise?.id;
              return (
                <Card
                  key={ex.id}
                  className={
                    isSelected
                      ? "border-[#6D28D9] bg-[#F5F3FF]/40"
                      : "border-[#E2E8F0] bg-white"
                  }
                >
                  <CardContent className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="brand">
                          {CODING_LANGUAGE_META[ex.language]?.label ?? ex.language}
                        </Badge>
                        <Badge
                          variant={
                            ex.status === "published" ? "success" : "secondary"
                          }
                        >
                          {ex.status}
                        </Badge>
                        <span className="text-xs text-[#64748B] capitalize">
                          {ex.difficulty} · {ex.max_score} pts
                        </span>
                      </div>
                      <h3 className="truncate text-sm font-bold text-[#171717]">
                        {ex.title}
                      </h3>
                      <p className="line-clamp-1 text-xs text-[#64748B]">
                        {ex.sample_test_count} sample tests ·{" "}
                        {ex.hidden_test_count} hidden tests ·{" "}
                        {ex.course_mappings.length} course(s) assigned
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Button
                        type="button"
                        size="xs"
                        variant={isSelected ? "default" : "outline"}
                        onClick={() => setActiveExerciseId(ex.id)}
                      >
                        <Link2 className="size-3.5" />
                        <span>Tests & Courses</span>
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => openEditForm(ex)}
                      >
                        <Pencil className="size-3.5" />
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => setDeleteTarget(ex)}
                      >
                        <Trash2 className="size-3.5 text-red-600" />
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })
          )}
        </div>

        {/* Right Panel: Test Cases & Course Mapping */}
        <div className="lg:col-span-5">
          {activeExercise ? (
            <div className="space-y-4">
              {/* Course Assignment Card */}
              <Card className="border-[#E2E8F0] bg-white">
                <CardHeader className="pb-3">
                  <CardTitle className="flex items-center gap-2 text-sm">
                    <BookOpen className="size-4 text-[#6D28D9]" />
                    <span>Assigned Courses ({activeExercise.course_mappings.length})</span>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Assign &ldquo;{activeExercise.title}&rdquo; to a course curriculum.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {activeExercise.course_mappings.map((m) => (
                    <div
                      key={m.id}
                      className="flex items-center justify-between gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-[#171717]">
                          {m.course_title || m.course_id}
                        </p>
                        <p className="truncate text-[#64748B]">
                          Lesson #{m.order_index}: {m.lesson_title || activeExercise.title}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() => void handleRemoveMapping(m.id)}
                      >
                        <Trash2 className="size-3.5 text-red-600" />
                      </Button>
                    </div>
                  ))}

                  <form
                    onSubmit={(e) => void handleAddMapping(e)}
                    className="space-y-2 border-t border-[#E2E8F0] pt-3"
                  >
                    <Label htmlFor="map-course" className="text-xs">
                      Assign to Course
                    </Label>
                    <Select
                      id="map-course"
                      value={mapCourseId}
                      onChange={(e) => setMapCourseId(e.target.value)}
                    >
                      {demoCourses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.title}
                        </option>
                      ))}
                    </Select>
                    <div className="grid grid-cols-3 gap-2">
                      <Input
                        value={mapLessonTitle}
                        onChange={(e) => setMapLessonTitle(e.target.value)}
                        placeholder="Curriculum lesson title"
                        className="col-span-2 text-xs"
                      />
                      <Input
                        type="number"
                        min={1}
                        value={mapOrderIndex}
                        onChange={(e) => setMapOrderIndex(e.target.value)}
                        placeholder="Order"
                        className="text-xs"
                      />
                    </div>
                    <Button type="submit" size="xs" className="w-full">
                      <Plus className="size-3.5" />
                      <span>Assign to Course</span>
                    </Button>
                  </form>
                </CardContent>
              </Card>

              {/* Test Cases Card */}
              <Card className="border-[#E2E8F0] bg-white">
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">
                    Test Cases ({activeExercise.test_cases.length})
                  </CardTitle>
                  <CardDescription className="text-xs">
                    Sample tests are visible to learners; hidden tests are used only during grading.
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-3">
                  {activeExercise.test_cases.map((tc) => (
                    <div
                      key={tc.id}
                      className="flex items-start justify-between gap-2 rounded-md border border-[#E2E8F0] bg-[#F8FAFC] p-2.5 text-xs"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-1.5">
                          {tc.is_hidden ? (
                            <EyeOff className="size-3.5 text-amber-600" />
                          ) : (
                            <Eye className="size-3.5 text-emerald-600" />
                          )}
                          <span className="font-semibold text-[#171717]">
                            {tc.name}
                          </span>
                          <Badge variant={tc.is_hidden ? "warning" : "success"}>
                            {tc.is_hidden ? "Hidden" : "Sample"}
                          </Badge>
                        </div>
                        <p className="font-mono text-[11px] text-[#64748B]">
                          stdin: {tc.stdin || "(empty)"} → expected:{" "}
                          {tc.expected_output}
                        </p>
                      </div>
                      <Button
                        type="button"
                        size="xs"
                        variant="ghost"
                        onClick={() => void handleDeleteTestCase(tc.id)}
                      >
                        <Trash2 className="size-3.5 text-red-600" />
                      </Button>
                    </div>
                  ))}

                  <form
                    onSubmit={(e) => void handleAddTestCase(e)}
                    className="space-y-2 border-t border-[#E2E8F0] pt-3"
                  >
                    <Input
                      value={tcName}
                      onChange={(e) => setTcName(e.target.value)}
                      placeholder="Test case name (e.g. Edge Case)"
                      className="text-xs"
                      required
                    />
                    <Textarea
                      rows={2}
                      value={tcStdin}
                      onChange={(e) => setTcStdin(e.target.value)}
                      placeholder="Standard input (stdin)"
                      className="font-mono text-xs"
                    />
                    <Textarea
                      rows={2}
                      value={tcExpected}
                      onChange={(e) => setTcExpected(e.target.value)}
                      placeholder="Expected output (stdout)"
                      className="font-mono text-xs"
                      required
                    />
                    <label className="flex items-center gap-2 text-xs text-[#171717]">
                      <input
                        type="checkbox"
                        checked={tcHidden}
                        onChange={(e) => setTcHidden(e.target.checked)}
                      />
                      <span>Hidden test case (never shown to learners)</span>
                    </label>
                    <Button type="submit" size="xs" className="w-full">
                      <Plus className="size-3.5" />
                      <span>Add Test Case</span>
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </div>
          ) : (
            <Card className="border-[#E2E8F0] bg-white p-6 text-center text-xs text-[#64748B]">
              Select &ldquo;Tests & Courses&rdquo; on any coding exercise to manage its sample/hidden test cases and course curriculum assignments.
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Coding Exercise"
        description={`Are you sure you want to delete "${deleteTarget?.title ?? ""}"?`}
        confirmLabel="Delete"
        onConfirm={() => void handleConfirmDelete()}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
