import { useEffect, useState } from "react";
import { ListPlus, X } from "lucide-react";

import {
  addCourseToList,
  fetchCourseLists,
  removeCourseFromList,
  type CourseList,
} from "@/lib/course-lists-api";

interface CourseListSelectorProps {
  courseId: string;
  courseTitle: string;
}

export function CourseListSelector({
  courseId,
  courseTitle,
}: CourseListSelectorProps) {
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState<CourseList[]>([]);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [initialIds, setInitialIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  async function loadLists() {
    setLoading(true);
    setError("");

    try {
      const data = await fetchCourseLists();

      const savedIds = data
        .filter((list) =>
          list.courses.some((course) => course.id === courseId)
        )
        .map((list) => list.id);

      setLists(data);
      setSelectedIds(savedIds);
      setInitialIds(savedIds);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load lists."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open) {
      void loadLists();
    }
  }, [open, courseId]);

  function openPopup() {
    setMessage("");
    setError("");
    setOpen(true);
  }

  function closePopup() {
    if (saving) return;

    setOpen(false);
    setError("");
  }

  function toggleList(listId: string) {
    setSelectedIds((previous) =>
      previous.includes(listId)
        ? previous.filter((id) => id !== listId)
        : [...previous, listId]
    );
  }

  const hasChanges =
    selectedIds.length !== initialIds.length ||
    selectedIds.some((id) => !initialIds.includes(id));

  async function handleSave() {
    if (!hasChanges) return;

    setSaving(true);
    setError("");

    const addedIds = selectedIds.filter(
      (id) => !initialIds.includes(id)
    );

    const removedIds = initialIds.filter(
      (id) => !selectedIds.includes(id)
    );

    // Update successful operations immediately.
    // This also prevents duplicate requests after partial failure.
    let savedIds = [...initialIds];

    try {
      for (const listId of addedIds) {
        await addCourseToList(listId, courseId);

        savedIds = [...savedIds, listId];
        setInitialIds(savedIds);
      }

      for (const listId of removedIds) {
        await removeCourseFromList(listId, courseId);

        savedIds = savedIds.filter((id) => id !== listId);
        setInitialIds(savedIds);
      }

      setMessage("Lists updated successfully.");
      setOpen(false);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to save changes."
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={openPopup}
        className="flex w-full items-center justify-center gap-2 rounded-md border border-violet-200 px-3 py-2 text-sm font-medium text-violet-700 transition-colors hover:bg-violet-50"
      >
        <ListPlus className="size-4" />
        Add to list
      </button>

      {message && (
        <p
          role="status"
          className="mt-1 text-center text-xs text-green-600"
        >
          {message}
        </p>
      )}

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={closePopup}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Add course to list"
            onClick={(event) => event.stopPropagation()}
            className="w-full max-w-md rounded-xl bg-white p-5 shadow-xl"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">
                  Add to list
                </h2>

                <p className="mt-1 text-sm text-slate-500">
                  {courseTitle}
                </p>
              </div>

              <button
                type="button"
                aria-label="Close"
                disabled={saving}
                onClick={closePopup}
                className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
              >
                <X className="size-5" />
              </button>
            </div>

            {error && (
              <p
                role="alert"
                className="mt-4 rounded-md bg-red-50 p-3 text-sm text-red-700"
              >
                {error}
              </p>
            )}

            {loading ? (
              <p className="py-8 text-center text-sm text-slate-500">
                Loading your lists...
              </p>
            ) : lists.length === 0 ? (
              <div className="py-8 text-center">
                <p className="font-medium text-slate-700">
                  No lists available
                </p>

                <p className="mt-1 text-sm text-slate-500">
                  Create a list in the Lists tab first.
                </p>
              </div>
            ) : (
              <div className="mt-4 max-h-64 space-y-1 overflow-y-auto">
                {lists.map((list) => (
                  <label
                    key={list.id}
                    className="flex cursor-pointer items-center gap-3 rounded-md p-3 hover:bg-violet-50"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(list.id)}
                      onChange={() => toggleList(list.id)}
                      disabled={saving}
                      className="size-4 accent-violet-700"
                    />

                    <span className="flex-1 text-sm font-medium text-slate-800">
                      {list.name}
                    </span>

                    <span className="text-xs text-slate-500">
                      {list.course_count}{" "}
                      {list.course_count === 1
                        ? "course"
                        : "courses"}
                    </span>
                  </label>
                ))}
              </div>
            )}

            <div className="mt-5 flex justify-end gap-2 border-t pt-4">
              <button
                type="button"
                disabled={saving}
                onClick={closePopup}
                className="rounded-md border border-slate-300 px-4 py-2 text-sm font-medium disabled:opacity-50"
              >
                Cancel
              </button>

              <button
                type="button"
                disabled={loading || saving || !hasChanges}
                onClick={() => void handleSave()}
                className="rounded-md bg-[#6D28D9] px-4 py-2 text-sm font-semibold text-white hover:bg-[#5B21B6] disabled:opacity-50"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}