import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  BookOpen, CheckCircle2, Circle, ListPlus, PlayCircle, Search,
  TrendingUp, X, ArrowLeft, FolderOpen,
} from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import type { UnifiedCourseCardData } from "@/components/shared/CourseCard";
import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { EmptyState } from "@/components/shared/EmptyState";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import { useDemoPlatformStore } from "@/data/demoPlatformStore";
import { computeEnrollmentStats, type EnrollmentProgressStatus } from "@/data/learnerDemoData";
import { fetchLearnerMyLearning, type MyLearningRecord } from "@/lib/my-learning-api";
import { authenticatedFetch } from "@/lib/api";
import { useEmployeeDashboard } from "@/hooks/useEmployeeDashboard";
import { getBackendCourseId } from "@/data/demoCourseBackendMap";
import { cn } from "@/lib/utils";
import {
  fetchCourseLists, createCourseList, updateCourseList, deleteCourseList,
  addCourseToList, removeCourseFromList, type CourseList,
} from "@/lib/course-lists-api";

type TabFilter = "all" | EnrollmentProgressStatus;

interface DemoLearningEntry {
  source: "demo";
  course: UnifiedCourseCardData;
  stats: {
    status: EnrollmentProgressStatus;
    progressPct: number;
    completedModules: number;
    totalModules: number;
  };
  enrollment: ReturnType<typeof useLearnerDemo>["enrollments"][number];
}

interface BackendLearningEntry {
  source: "backend";
  course: UnifiedCourseCardData;
  stats: {
    status: EnrollmentProgressStatus;
    progressPct: number;
    completedModules: number;
    totalModules: number;
  };
  record: MyLearningRecord;
}

type LearningEntry = DemoLearningEntry | BackendLearningEntry;

function getBackendProgressStatus(record: MyLearningRecord): EnrollmentProgressStatus {
  if (record.status === "completed") return "completed";
  return record.progress_percent > 0 ? "in_progress" : "not_started";
}

function mapBackendCourse(
  record: MyLearningRecord,
  fallbackThumbnail?: string | null
): UnifiedCourseCardData {
  return {
    id: record.course_id,
    title: record.course_title,
    category: record.course_category || "General",
    description: record.subtitle || record.description || undefined,
    thumbnail_url: record.thumbnail_url || fallbackThumbnail || null,
    instructor_name: record.instructor_name || null,
    price: Number(record.price) || 0,
    currency: record.currency || "INR",
    level: record.level as UnifiedCourseCardData["level"],
    duration_label: record.duration_label || "Self-paced",
  };
}

function PersonalCourseLists() {
  const [lists, setLists] = useState<CourseList[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedListId, setSelectedListId] = useState<string | null>(null);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const selectedList = lists.find((list) => list.id === selectedListId) ?? null;

  useEffect(() => {
    let active = true;

    async function loadLists() {
      setLoading(true);
      setError("");
      try {
        const data = await fetchCourseLists();
        if (active) setLists(data);
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : "Unable to load lists.");
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadLists();
    return () => {
      active = false;
    };
  }, []);

  function closeForm() {
    setFormOpen(false);
    setEditingId(null);
    setName("");
    setDescription("");
  }

  function openEdit(list: CourseList) {
    setEditingId(list.id);
    setName(list.name);
    setDescription(list.description);
    setError("");
    setFormOpen(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;

    setSaving(true);
    setError("");
    try {
      if (editingId) {
        const updated = await updateCourseList(editingId, trimmed, description);
        setLists((previous) =>
          previous.map((list) => (list.id === updated.id ? updated : list)),
        );
      } else {
        const created = await createCourseList(trimmed, description);
        setLists((previous) => [created, ...previous]);
      }
      closeForm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save list.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("Delete this list? Your enrolled courses will not be deleted.")) {
      return;
    }

    setDeletingId(id);
    setError("");
    try {
      await deleteCourseList(id);
      setLists((previous) => previous.filter((list) => list.id !== id));
      if (editingId === id) closeForm();
      if (selectedListId === id) setSelectedListId(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to delete list.");
    } finally {
      setDeletingId(null);
    }
  }

  async function handleRemoveCourse(listId: string, courseId: string) {
    if (!window.confirm("Remove this course from this list?")) return;

    setRemovingId(courseId);
    setError("");
    try {
      await removeCourseFromList(listId, courseId);
      setLists((previous) =>
        previous.map((list) =>
          list.id === listId
            ? {
                ...list,
                courses: list.courses.filter((course) => course.id !== courseId),
                course_count: Math.max(0, list.course_count - 1),
              }
            : list,
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to remove course.");
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <section className="space-y-6" aria-label="Personal course lists">
      {error && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span className="mt-0.5 size-2 shrink-0 rounded-full bg-red-500" />
          <p>{error}</p>
        </div>
      )}

      {formOpen && (
        <div className="rounded-2xl border border-violet-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex items-start justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-700">
                Learning collection
              </p>
              <h3 className="mt-1 text-lg font-bold text-slate-900">
                {editingId ? "Edit your list" : "Create a new list"}
              </h3>
              <p className="mt-1 text-sm text-slate-500">
                Give your courses a name and keep your learning organized.
              </p>
            </div>
            <button
              type="button"
              onClick={closeForm}
              disabled={saving}
              aria-label="Close list form"
              className="rounded-lg p-2 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 disabled:opacity-50"
            >
              <X className="size-5" />
            </button>
          </div>
          <form onSubmit={handleSave} className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1.5">
              <label
                htmlFor="personal-list-name"
                className="text-sm font-semibold text-slate-700"
              >
                List name
              </label>
              <Input
                id="personal-list-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                placeholder="e.g. Placement Preparation"
                maxLength={100}
                required
                autoFocus
                className="h-11"
              />
            </div>
            <div className="space-y-1.5">
              <label
                htmlFor="personal-list-description"
                className="text-sm font-semibold text-slate-700"
              >
                Description <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <Input
                id="personal-list-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                placeholder="What are you planning to learn?"
                className="h-11"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2 md:col-span-2">
              <button
                type="submit"
                disabled={saving || !name.trim()}
                className="inline-flex h-10 items-center justify-center rounded-lg bg-violet-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {saving ? "Saving..." : editingId ? "Save changes" : "Create list"}
              </button>
              <button
                type="button"
                onClick={closeForm}
                disabled={saving}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-slate-200 bg-white px-5 text-sm font-semibold text-slate-600 transition hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {selectedList ? (
        <div className="space-y-5">
          <button
            type="button"
            onClick={() => {
              setSelectedListId(null);
              setError("");
            }}
            className="inline-flex items-center gap-2 text-sm font-semibold text-violet-700 transition hover:text-violet-900"
          >
            <ArrowLeft className="size-4" />
            Back to all lists
          </button>

          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="bg-gradient-to-r from-violet-950 via-violet-800 to-indigo-800 px-5 py-6 text-white sm:px-7">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex min-w-0 items-start gap-4">
                  <div className="flex size-12 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-white/10">
                    <FolderOpen className="size-6" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-[0.14em] text-violet-200">
                      Your learning collection
                    </p>
                    <h2 className="mt-1 break-words text-2xl font-bold">
                      {selectedList.name}
                    </h2>
                    {selectedList.description && (
                      <p className="mt-1 max-w-2xl text-sm text-violet-100">
                        {selectedList.description}
                      </p>
                    )}
                    <p className="mt-3 text-sm font-medium text-violet-100">
                      {selectedList.course_count}{" "}
                      {selectedList.course_count === 1 ? "course" : "courses"}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(selectedList)}
                    className="rounded-lg border border-white/25 bg-white/10 px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-white/20"
                  >
                    Edit list
                  </button>
                  <button
                    type="button"
                    disabled={deletingId === selectedList.id}
                    onClick={() => void handleDelete(selectedList.id)}
                    className="rounded-lg border border-white/25 px-3.5 py-2 text-sm font-semibold text-white/90 transition hover:bg-white/10 disabled:opacity-50"
                  >
                    {deletingId === selectedList.id ? "Deleting..." : "Delete"}
                  </button>
                </div>
              </div>
            </div>

            <div className="p-4 sm:p-6">
              <div className="mb-4 flex items-center justify-between gap-3">
                <h3 className="font-bold text-slate-900">Courses in this list</h3>
                <span className="rounded-full bg-violet-50 px-3 py-1 text-xs font-semibold text-violet-700">
                  {selectedList.course_count} saved
                </span>
              </div>

              {selectedList.courses.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-5 py-12 text-center">
                  <div className="mx-auto flex size-12 items-center justify-center rounded-xl bg-violet-100 text-violet-700">
                    <BookOpen className="size-6" />
                  </div>
                  <h3 className="mt-3 font-bold text-slate-900">
                    No courses in this list yet
                  </h3>
                  <p className="mt-1 text-sm text-slate-500">
                    Add courses using the Add to list option on your enrolled courses.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {selectedList.courses.map((course) => (
                    <div
                      key={course.id}
                      className="flex flex-col gap-3 py-4 first:pt-1 sm:flex-row sm:items-center"
                    >
                      <div className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-violet-100 to-indigo-100 text-violet-700">
                        <BookOpen className="size-7" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/learn/courses/${encodeURIComponent(course.id)}/play`}
                          className="line-clamp-2 font-bold text-slate-900 transition hover:text-violet-700"
                        >
                          {course.title}
                        </Link>
                        <p className="mt-1 text-xs text-slate-500">
                          Saved in your personal learning list
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Link
                          to={`/learn/courses/${encodeURIComponent(course.id)}/play`}
                          className={cn(
                            buttonVariants({ variant: "default", size: "sm" }),
                            "bg-violet-700 hover:bg-violet-800",
                          )}
                        >
                          <PlayCircle className="mr-1.5 size-4" />
                          Start learning
                        </Link>
                        <button
                          type="button"
                          disabled={removingId === course.id}
                          onClick={() => void handleRemoveCourse(selectedList.id, course.id)}
                          className="inline-flex size-9 items-center justify-center rounded-lg border border-slate-200 text-slate-400 transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                          title="Remove from list"
                          aria-label={`Remove ${course.title} from list`}
                        >
                          <X className="size-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-violet-700">
                Personal learning space
              </p>
              <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">
                My lists
              </h2>
              <p className="mt-1 text-sm text-slate-500">
                Organize courses into collections and keep your learning goals on track.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                closeForm();
                setError("");
                setFormOpen(true);
              }}
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-violet-700 px-5 text-sm font-semibold text-white shadow-sm transition hover:bg-violet-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2"
            >
              <ListPlus className="size-4" />
              Create new list
            </button>
          </div>

          {loading ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {[0, 1, 2].map((item) => (
                <div
                  key={item}
                  className="animate-pulse rounded-2xl border border-slate-200 bg-white p-5"
                >
                  <div className="flex items-center gap-3">
                    <div className="size-12 rounded-xl bg-slate-100" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-2/3 rounded bg-slate-100" />
                      <div className="h-2.5 w-1/3 rounded bg-slate-100" />
                    </div>
                  </div>
                  <div className="mt-6 h-3 w-full rounded bg-slate-100" />
                  <div className="mt-3 h-3 w-4/5 rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : lists.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-5 py-14 text-center">
              <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-violet-100 text-violet-700">
                <FolderOpen className="size-7" />
              </div>
              <h3 className="mt-4 text-lg font-bold text-slate-900">
                Start your first learning collection
              </h3>
              <p className="mx-auto mt-1 max-w-md text-sm text-slate-500">
                Create a list for topics, skills, or goals you want to focus on. You can add enrolled courses at any time.
              </p>
              <button
                type="button"
                onClick={() => {
                  closeForm();
                  setFormOpen(true);
                }}
                className="mt-5 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-violet-700 px-5 text-sm font-semibold text-white transition hover:bg-violet-800"
              >
                <ListPlus className="size-4" />
                Create your first list
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900">Your collections</h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {lists.length} {lists.length === 1 ? "list" : "lists"} created
                  </p>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {lists.map((list, index) => (
                  <article
                    key={list.id}
                    className="group flex min-h-64 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-lg"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedListId(list.id);
                        setError("");
                      }}
                      className="flex flex-1 flex-col p-5 text-left"
                    >
                      <div className="flex w-full items-start justify-between gap-3">
                        <div className="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-violet-100 to-indigo-100 text-violet-700 transition group-hover:from-violet-200 group-hover:to-indigo-200">
                          <FolderOpen className="size-6" />
                        </div>
                        <span className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-600">
                          {list.course_count} {list.course_count === 1 ? "course" : "courses"}
                        </span>
                      </div>
                      <h3 className="mt-5 line-clamp-2 text-lg font-bold text-slate-900 transition group-hover:text-violet-700">
                        {list.name}
                      </h3>
                      <p className="mt-2 line-clamp-2 min-h-10 text-sm leading-5 text-slate-500">
                        {list.description || "A personal collection for your learning journey."}
                      </p>
                      <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-bold text-violet-700">
                        Open collection
                        <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">
                          →
                        </span>
                      </span>
                    </button>
                    <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/70 px-5 py-3">
                      <span className="text-xs font-medium text-slate-400">
                        Learning list {String(index + 1).padStart(2, "0")}
                      </span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() => openEdit(list)}
                          className="text-xs font-semibold text-slate-600 transition hover:text-violet-700"
                        >
                          Edit
                        </button>
                        <span className="h-3 w-px bg-slate-200" />
                        <button
                          type="button"
                          disabled={deletingId === list.id}
                          onClick={() => void handleDelete(list.id)}
                          className="text-xs font-semibold text-slate-500 transition hover:text-red-600 disabled:opacity-50"
                        >
                          {deletingId === list.id ? "Deleting..." : "Delete"}
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
}

function AddToListButton({ courseId, courseTitle }: { courseId: string; courseTitle: string }) {
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState<CourseList[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [originalIds, setOriginalIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function loadLists() {
    setLoading(true);
    setError("");
    try {
      const data = await fetchCourseLists();
      const existingIds = data.filter((list) =>
        list.courses.some((course) => course.id === courseId)
      ).map((list) => list.id);
      setLists(data);
      setSelectedIds(existingIds);
      setOriginalIds(existingIds);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load your lists.");
    } finally {
      setLoading(false);
    }
  }

  function handleOpen() {
    setOpen(true);
    setSuccess("");
    void loadLists();
  }

  function toggleList(listId: string) {
    setSelectedIds((prev) => prev.includes(listId)
      ? prev.filter((id) => id !== listId) : [...prev, listId]);
  }

  async function handleSave() {
    setSaving(true);
    setError("");
    try {
      for (const listId of selectedIds) {
        if (!originalIds.includes(listId)) await addCourseToList(listId, courseId);
      }
      for (const listId of originalIds) {
        if (!selectedIds.includes(listId)) await removeCourseFromList(listId, courseId);
      }
      setOriginalIds([...selectedIds]);
      setOpen(false);
      setSuccess("Lists updated successfully.");
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unable to update your lists.";
      await loadLists();
      setError(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-1">
      <button type="button" onClick={handleOpen}
        className="flex w-full items-center justify-center gap-2 rounded-md border border-violet-300 bg-white px-3 py-2 text-sm font-semibold text-violet-700 hover:bg-violet-50">
        <ListPlus className="size-4" /> Add to list
      </button>
      {success && <p role="status" className="text-center text-xs text-green-600">{success}</p>}
      {open && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => { if (!saving) setOpen(false); }}>
          <div role="dialog" aria-modal="true" aria-label="Add course to list"
            className="w-full max-w-md rounded-xl bg-white p-6 text-slate-900 shadow-xl"
            onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold">Add to list</h2>
                <p className="mt-1 text-sm text-slate-500">{courseTitle}</p>
              </div>
              <button type="button" aria-label="Close" disabled={saving} onClick={() => setOpen(false)}>
                <X className="size-5" />
              </button>
            </div>
            {loading && <p className="py-6 text-sm text-slate-500">Loading your lists...</p>}
            {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
            {!loading && lists.length === 0 && !error && (
              <p className="py-6 text-sm text-slate-500">No lists available. Create a list from the Lists tab first.</p>
            )}
            {!loading && lists.length > 0 && (
              <div className="my-5 max-h-64 space-y-2 overflow-y-auto">
                {lists.map((list) => (
                  <label key={list.id} className="flex cursor-pointer items-center gap-3 rounded-md border p-3 hover:bg-violet-50">
                    <input type="checkbox" checked={selectedIds.includes(list.id)}
                      onChange={() => toggleList(list.id)} className="size-4 accent-violet-700" />
                    <div>
                      <p className="font-medium">{list.name}</p>
                      <p className="text-xs text-slate-500">{list.course_count} {list.course_count === 1 ? "course" : "courses"}</p>
                    </div>
                  </label>
                ))}
              </div>
            )}
            <div className="mt-5 flex justify-end gap-3">
              <button type="button" disabled={saving} onClick={() => setOpen(false)}
                className="rounded-md border px-4 py-2 text-sm">Cancel</button>
              <button type="button" disabled={loading || saving || lists.length === 0}
                onClick={() => void handleSave()}
                className="rounded-md bg-violet-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                {saving ? "Saving..." : "Save changes"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export function LearnerMyLearningPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { enrollments, toggleModuleComplete } = useLearnerDemo();
  const { courses: demoStoreCourses } = useDemoPlatformStore();
  const [tab, setTab] = useState<TabFilter>("all");
  const [mainTab, setMainTab] = useState<"courses" | "lists">("courses");
  const [sourceFilter, setSourceFilter] = useState<"all" | "assigned" | "self">("all");
  const [search, setSearch] = useState("");
  const { assignedCourses } = useEmployeeDashboard();

  const assignedByCourseId = useMemo(() => {
    const map = new Map<string, (typeof assignedCourses)[number]>();
    for (const c of assignedCourses) map.set(c.course_id || c.id, c);
    return map;
  }, [assignedCourses]);

  const [backendEnrollments, setBackendEnrollments] = useState<MyLearningRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [isEmployee, setIsEmployee] = useState(false);

  useEffect(() => {
    let active = true;
    authenticatedFetch("/api/v1/organizations/employee/dashboard/")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => { if (active && data?.is_employee) setIsEmployee(true); })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  const activeCourseParam = searchParams.get("course");

  useEffect(() => {
    const controller = new AbortController();
    async function loadMyLearning() {
      setLoading(true);
      setLoadError("");
      try {
        const records = await fetchLearnerMyLearning(controller.signal);
        setBackendEnrollments(records);
      } catch (error) {
        if (controller.signal.aborted) return;
        setLoadError(error instanceof Error ? error.message : "Unable to load your enrolled courses.");
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void loadMyLearning();
    return () => controller.abort();
  }, []);

  const backendCourseIds = useMemo(
    () => new Set(backendEnrollments.map((record) => record.course_id)), [backendEnrollments]
  );

  const demoEntries = useMemo<DemoLearningEntry[]>(() => {
    return enrollments.map((enrollment) => {
      const demoCourse = demoStoreCourses.find((course) => course.id === enrollment.courseId);
      if (!demoCourse) return null;
      const mappedBackendId = getBackendCourseId(demoCourse.id);
      if (mappedBackendId && backendCourseIds.has(mappedBackendId)) return null;
      return {
        source: "demo" as const,
        course: demoCourse as UnifiedCourseCardData,
        enrollment,
        stats: computeEnrollmentStats(enrollment),
      };
    }).filter((entry): entry is DemoLearningEntry => entry !== null);
  }, [enrollments, demoStoreCourses, backendCourseIds]);

  const backendEntries = useMemo<BackendLearningEntry[]>(() => {
    return backendEnrollments.map((record) => {
      const matchingDemoCourse = demoStoreCourses.find(
        (course) => getBackendCourseId(course.id) === record.course_id
      );
      return {
        source: "backend",
        course: mapBackendCourse(record, matchingDemoCourse?.thumbnail_url),
        record,
        stats: {
          status: getBackendProgressStatus(record),
          progressPct: Math.max(0, Math.min(100, Math.round(record.progress_percent || 0))),
          completedModules: 0,
          totalModules: 0,
        },
      };
    });
  }, [backendEnrollments, demoStoreCourses]);

  const enriched = useMemo<LearningEntry[]>(
    () => [...backendEntries, ...demoEntries], [backendEntries, demoEntries]
  );

  const counts = useMemo(() => ({
    all: enriched.length,
    in_progress: enriched.filter((entry) => entry.stats.status === "in_progress").length,
    completed: enriched.filter((entry) => entry.stats.status === "completed").length,
    not_started: enriched.filter((entry) => entry.stats.status === "not_started").length,
  }), [enriched]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return enriched.filter((item) => {
      if (tab !== "all" && item.stats.status !== tab) return false;
      const isAssigned = item.source === "backend"
        ? item.record.enrollment_type === "company_assigned" || assignedByCourseId.has(item.course.id)
        : assignedByCourseId.has(item.course.id);
      if (isEmployee && sourceFilter === "assigned" && !isAssigned) return false;
      if (isEmployee && sourceFilter === "self" && isAssigned) return false;
      if (!needle) return true;
      return item.course.title.toLowerCase().includes(needle) ||
        item.course.category.toLowerCase().includes(needle);
    });
  }, [enriched, tab, search, isEmployee, sourceFilter, assignedByCourseId]);

  const selectedEntry = activeCourseParam
    ? demoEntries.find((entry) => entry.course.id === activeCourseParam) ?? null : null;

  const avgProgress = enriched.length > 0
    ? Math.round(enriched.reduce((sum, item) => sum + item.stats.progressPct, 0) / enriched.length) : 0;

  const myLearningKpis: KpiMetricItem[] = [
    { id: "ml-enrolled", label: "Enrolled Courses", value: String(counts.all),
      caption: "Your learning library", icon: BookOpen, isAvailable: true, tone: "brand" },
    { id: "ml-in-progress", label: "In Progress", value: String(counts.in_progress),
      caption: "Currently studying", icon: PlayCircle, isAvailable: true, tone: "warning" },
    { id: "ml-completed", label: "Completed", value: String(counts.completed),
      caption: "Finished courses", icon: CheckCircle2, isAvailable: true, tone: "success" },
    { id: "ml-avg-progress", label: "Average Progress", value: `${avgProgress}%`,
      caption: "Across enrolled courses", icon: TrendingUp, isAvailable: true, tone: "brand" },
  ];

  const closeCoursePlayer = () => {
    const next = new URLSearchParams(searchParams);
    next.delete("course");
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Learner Portal · Courses" title="My Learning"
        description="Access your enrolled courses, continue lessons, and track your learning progress."
        actions={<Link to="/learn/explore" className={cn(buttonVariants({ variant: "default", size: "sm" }))}>
          Browse More Courses
        </Link>} />

      <div className="flex gap-6 border-b border-slate-200" role="tablist" aria-label="My Learning sections">
        {(["courses", "lists"] as const).map((value) => (
          <button key={value} type="button" role="tab" aria-selected={mainTab === value}
            onClick={() => setMainTab(value)}
            className={cn("border-b-2 px-1 py-3 text-sm font-semibold",
              mainTab === value ? "border-violet-700 text-violet-700" : "border-transparent text-slate-500 hover:text-violet-700")}>
            {value === "courses" ? "All Courses" : "Lists"}
          </button>
        ))}
      </div>

      {mainTab === "lists" ? <PersonalCourseLists /> : (
        <>
          <KpiCardGrid items={myLearningKpis} columns={4} ariaLabel="My Learning summary metrics" />
          {loadError && (
            <div role="alert" className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Unable to refresh your real enrolled courses: {loadError}
              <p className="mt-1 text-xs">Demo learning data is still available. Refresh the page after checking your connection.</p>
            </div>
          )}
          <SlideOverDrawer open={Boolean(selectedEntry)} onClose={closeCoursePlayer}
            title={selectedEntry?.course.title ?? "Course Modules"} subtitle={selectedEntry?.course.category}
            headerBadge={selectedEntry ? <Badge variant="brand">{selectedEntry.stats.progressPct}% Complete</Badge> : undefined}>
            {selectedEntry && (
              <div className="space-y-4">
                <CourseThumbnail src={selectedEntry.course.thumbnail_url} alt={selectedEntry.course.title}
                  className="aspect-video w-full rounded-xl border border-[#E2E8F0]" />
                <div className="space-y-1">
                  <p className="text-xs font-medium text-[#64748B]">{selectedEntry.stats.completedModules} of {selectedEntry.stats.totalModules} modules completed</p>
                  <ProgressBar value={selectedEntry.stats.progressPct} />
                </div>
                <div className="space-y-2">
                  <p className="text-xs font-bold tracking-wide text-[#64748B] uppercase">Demo Course Modules</p>
                  {selectedEntry.enrollment.modules.map((mod, index) => (
                    <button key={mod.id} type="button"
                      onClick={() => toggleModuleComplete(selectedEntry.course.id, mod.id)}
                      className={cn("flex w-full items-center justify-between gap-3 rounded-xl border p-3 text-left text-xs transition-colors",
                        mod.completed ? "border-green-200 bg-green-50/70" : "border-[#E2E8F0] bg-white hover:border-[#DDD6FE]")}>
                      <div className="flex min-w-0 items-center gap-2.5">
                        {mod.completed ? <CheckCircle2 className="size-4 shrink-0 text-[#16A34A]" /> : <Circle className="size-4 shrink-0 text-[#94A3B8]" />}
                        <div className="min-w-0">
                          <p className="truncate font-bold text-[#171717]">{index + 1}. {mod.title}</p>
                          <p className="text-[11px] text-[#64748B]">Duration: {mod.durationLabel}</p>
                        </div>
                      </div>
                      <Badge variant={mod.completed ? "success" : "outline"}>{mod.completed ? "Completed" : "Pending"}</Badge>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </SlideOverDrawer>

          <div className="flex flex-col justify-between gap-3 rounded-xl border border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center">
            <div className="flex flex-wrap items-center gap-2" role="tablist">
              {([["all", `All Enrolled (${counts.all})`], ["in_progress", `In Progress (${counts.in_progress})`],
                ["completed", `Completed (${counts.completed})`], ["not_started", `Not Started (${counts.not_started})`]] as const).map(([value, label]) => (
                <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
                  className={cn("rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors",
                    tab === value ? "border-[#6D28D9] bg-[#6D28D9] text-white" : "border-[#E2E8F0] bg-[#F8FAFC] text-[#64748B] hover:border-[#DDD6FE] hover:text-[#171717]")}>
                  {label}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
              <Input type="search" aria-label="Search enrolled courses" placeholder="Search my courses..."
                value={search} onChange={(event) => setSearch(event.target.value)} className="pl-9" />
            </div>
          </div>

          {loading && <div className="rounded-xl border border-[#E2E8F0] bg-white p-5 text-center text-sm text-[#64748B]">Loading your enrolled courses...</div>}

          {!loading && visible.length === 0 ? (
            <EmptyState icon={BookOpen} title="No courses in this learning filter"
              description="Try another learning tab or explore courses from the catalog."
              action={<Link to="/learn/explore" className={cn(buttonVariants({ variant: "outline", size: "xs" }))}>Explore Courses</Link>} />
          ) : (
            <>
              {isEmployee && (
                <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Enrollment type filter">
                  {([
                    { id: "all", label: `All (${enriched.length})` },
                    { id: "assigned", label: `Company Assigned (${enriched.filter((e) => assignedByCourseId.has(e.course.id)).length})` },
                    { id: "self", label: `Self-Enrolled (${enriched.filter((e) => !assignedByCourseId.has(e.course.id)).length})` },
                  ] as const).map((opt) => (
                    <button key={opt.id} type="button" onClick={() => setSourceFilter(opt.id)}
                      className={cn("rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors",
                        sourceFilter === opt.id ? "bg-[#6D28D9] text-white" : "border border-[#E2E8F0] bg-white text-[#475569] hover:border-[#DDD6FE] hover:text-[#6D28D9]")}>
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {visible.map((item) => {
                  const statusLabel =
                    item.stats.status === "completed"
                      ? "Completed"
                      : item.stats.status === "in_progress"
                        ? "In Progress"
                        : "Not Started";
                  const ctaLabel =
                    item.stats.status === "completed"
                      ? "Review Course"
                      : item.stats.status === "not_started"
                        ? "Continue Learning"
                        : "Continue Learning";
                  const playTo = `/learn/courses/${encodeURIComponent(item.course.id)}/play`;
                  const detailsTo = `/learn/courses/${encodeURIComponent(item.course.id)}`;

                  return (
                    <article
                      key={`${item.source}-${item.course.id}`}
                      data-testid="my-learning-course-card"
                      className="group flex h-full flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-violet-200 hover:shadow-lg"
                    >
                      <Link
                        to={detailsTo}
                        className="relative block aspect-video overflow-hidden bg-slate-100"
                        aria-label={`View ${item.course.title}`}
                      >
                        <CourseThumbnail
                          src={item.course.thumbnail_url}
                          alt={item.course.title}
                          className="h-full w-full rounded-none border-0 object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <div className="absolute right-3 top-3">
                          <Badge
                            variant="outline"
                            className="border-white/70 bg-white/95 font-semibold text-slate-800 shadow-sm"
                          >
                            {statusLabel}
                          </Badge>
                        </div>
                        <div className="absolute bottom-3 right-3 flex size-10 items-center justify-center rounded-full border border-white/50 bg-slate-950/35 text-white shadow-sm backdrop-blur-sm">
                          <PlayCircle className="size-5 fill-white/15" />
                        </div>
                      </Link>

                      <div className="flex flex-1 flex-col p-4">
                        <div className="mb-2 flex items-center justify-between gap-3">
                          <p className="line-clamp-1 text-xs font-bold uppercase tracking-wide text-violet-700">
                            {item.course.category || "Course"}
                          </p>
                          {item.course.level && (
                            <span className="shrink-0 text-xs text-slate-500">
                              {item.course.level}
                            </span>
                          )}
                        </div>

                        <Link
                          to={detailsTo}
                          className="line-clamp-2 min-h-12 text-base font-bold leading-6 text-slate-900 transition-colors hover:text-violet-700"
                        >
                          {item.course.title}
                        </Link>

                        {item.course.description && (
                          <p className="mt-2 line-clamp-2 min-h-10 text-xs leading-5 text-slate-500">
                            {item.course.description}
                          </p>
                        )}

                        <p className="mt-2 line-clamp-1 text-xs text-slate-500">
                          Instructor: {item.course.instructor_name || "HRX Instructor"}
                        </p>

                        <div className="mt-4 space-y-2">
                          <div className="flex items-center justify-between gap-2 text-xs">
                            <span className="font-semibold text-slate-600">
                              {item.source === "demo"
                                ? `${item.stats.completedModules}/${item.stats.totalModules} lessons completed`
                                : "Course progress"}
                            </span>
                          </div>
                          <ProgressBar value={item.stats.progressPct} />
                        </div>

                        <div className="mt-auto flex items-center justify-between gap-2 border-t border-slate-100 pt-4 mt-4">
                          <Link
                            to={detailsTo}
                            className="text-xs font-semibold text-slate-600 transition-colors hover:text-violet-700"
                          >
                            View Course
                          </Link>
                          <Link
                            to={playTo}
                            className={cn(
                              buttonVariants({ variant: "default", size: "xs" }),
                              "gap-1.5 bg-violet-700 text-white hover:bg-violet-800",
                            )}
                          >
                            <PlayCircle className="size-3.5" />
                            {ctaLabel}
                          </Link>
                        </div>

                        {item.source === "backend" && (
                          <div className="mt-3 border-t border-slate-100 pt-3">
                            <AddToListButton
                              courseId={item.course.id}
                              courseTitle={item.course.title}
                            />
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
