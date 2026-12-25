import { useCallback, useEffect, useState, type FormEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  Layers,
  Loader2,
  Pencil,
  Plus,
  Send,
  Trash2,
} from "lucide-react";
import { useOutletContext } from "react-router-dom";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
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
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  addCourseToLearningPath,
  assignLearningPath,
  createLearningPath,
  deleteLearningPath,
  fetchBusinessCourses,
  fetchLearningPathAssignments,
  fetchLearningPaths,
  fetchOrganizationMembers,
  fetchTeams,
  removeCourseFromLearningPath,
  reorderLearningPathCourses,
  updateLearningPath,
  type BusinessCourseSummary,
  type LearningPathAssignmentRecord,
  type LearningPathRecord,
  type OrganizationMemberRecord,
  type TeamRecord,
  type WorkspaceContextResponse,
} from "@/lib/business-api";

export function BusinessLearningPathsPage() {
  const ctx = useOutletContext<WorkspaceContextResponse>();

  const [paths, setPaths] = useState<LearningPathRecord[]>([]);
  const [courses, setCourses] = useState<BusinessCourseSummary[]>([]);
  const [members, setMembers] = useState<OrganizationMemberRecord[]>([]);
  const [teams, setTeams] = useState<TeamRecord[]>([]);
  const [assignments, setAssignments] = useState<LearningPathAssignmentRecord[]>([]);

  const [selectedPathId, setSelectedPathId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Create/Edit Form
  const [showForm, setShowForm] = useState(false);
  const [editingPathId, setEditingPathId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Technology");
  const [level, setLevel] = useState<"beginner" | "intermediate" | "advanced">("intermediate");
  const [estimatedHours, setEstimatedHours] = useState("12");
  const [saving, setSaving] = useState(false);

  // Add Course to Path
  const [courseToAdd, setCourseToAdd] = useState("");

  // Assign Path Form
  const [assignTargetType, setAssignTargetType] = useState<"employee" | "team">("employee");
  const [assignUser, setAssignUser] = useState("");
  const [assignTeam, setAssignTeam] = useState("");
  const [assignDue, setAssignDue] = useState("");
  const [assignMsg, setAssignMsg] = useState("");

  const [deleteTarget, setDeleteTarget] = useState<LearningPathRecord | null>(null);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [lpList, cList] = await Promise.all([
        fetchLearningPaths(),
        fetchBusinessCourses(),
      ]);
      setPaths(lpList);
      setCourses(cList);
      if (lpList.length > 0 && !selectedPathId) {
        setSelectedPathId(lpList[0].id);
      }
      if (ctx.can_manage) {
        const [mList, tList, aList] = await Promise.all([
          fetchOrganizationMembers(),
          fetchTeams(),
          fetchLearningPathAssignments(),
        ]);
        setMembers(mList);
        setTeams(tList);
        setAssignments(aList);
      }
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load learning paths.");
    } finally {
      setLoading(false);
    }
  }, [ctx.can_manage, selectedPathId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const activePath = paths.find((p) => p.id === selectedPathId) ?? null;

  const handleCreatePath = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      if (editingPathId) {
        await updateLearningPath(editingPathId, {
          title: title.trim(),
          description: description.trim(),
          category: category.trim(),
          level,
          estimated_hours: Number.parseInt(estimatedHours, 10) || 10,
        });
        setFeedback(`Learning Path "${title.trim()}" updated.`);
      } else {
        const created = await createLearningPath({
          title: title.trim(),
          description: description.trim(),
          category: category.trim(),
          level,
          estimated_hours: Number.parseInt(estimatedHours, 10) || 10,
          is_published: true,
        });
        setSelectedPathId(created.id);
        setFeedback(`Learning Path "${created.title}" created.`);
      }
      setEditingPathId(null);
      setTitle("");
      setDescription("");
      setShowForm(false);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to save learning path.");
    } finally {
      setSaving(false);
    }
  };

  const openCreatePath = () => {
    setEditingPathId(null);
    setTitle("");
    setDescription("");
    setCategory("Technology");
    setLevel("intermediate");
    setEstimatedHours("12");
    setShowForm(true);
  };

  const openEditPath = (lp: LearningPathRecord) => {
    setEditingPathId(lp.id);
    setTitle(lp.title);
    setDescription(lp.description);
    setCategory(lp.category || "Technology");
    setLevel(lp.level);
    setEstimatedHours(String(lp.estimated_hours));
    setShowForm(true);
  };

  const handleAddCourse = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePath || !courseToAdd) return;
    try {
      await addCourseToLearningPath(activePath.id, {
        course: courseToAdd,
        order_index: activePath.courses.length + 1,
        is_required: true,
      });
      setCourseToAdd("");
      setFeedback("Course added to learning path sequence.");
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to add course.");
    }
  };

  const handleMoveCourse = async (index: number, direction: -1 | 1) => {
    if (!activePath) return;
    const list = [...activePath.courses];
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const [moved] = list.splice(index, 1);
    list.splice(targetIdx, 0, moved);
    const items = list.map((item, idx) => ({ id: item.id, order_index: idx + 1 }));
    await reorderLearningPathCourses(activePath.id, items);
    await loadAll();
  };

  const handleAssignPath = async (e: FormEvent) => {
    e.preventDefault();
    if (!activePath) return;
    try {
      await assignLearningPath({
        learning_path: activePath.id,
        assignee_user: assignTargetType === "employee" ? assignUser || null : null,
        assignee_team: assignTargetType === "team" ? assignTeam || null : null,
        due_date: assignDue || null,
        message: assignMsg.trim(),
      });
      setAssignMsg("");
      setAssignDue("");
      setFeedback(`Assigned "${activePath.title}" successfully.`);
      await loadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to assign learning path.");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX Business · Structured Upskilling"
        title="Learning Paths"
        description="Build sequenced multi-course learning tracks, publish them for your organization, and assign them to employees or teams."
        actions={
          ctx.can_manage && (
            <Button type="button" size="sm" onClick={openCreatePath}>
              <Plus />
              <span>New Learning Path</span>
            </Button>
          )
        }
      />

      {feedback && (
        <div className="rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-[#16A34A]">
          {feedback}
        </div>
      )}
      {errorMsg && (
        <div className="rounded-lg border border-red-200 bg-red-50 px-4 py-2.5 text-xs font-medium text-red-700">
          {errorMsg}
        </div>
      )}

      {showForm && ctx.can_manage && (
        <Card className="border-[#DDD6FE] bg-white">
          <CardHeader>
            <CardTitle className="text-base">
              {editingPathId ? "Edit Learning Path" : "Create Learning Path"}
            </CardTitle>
          </CardHeader>
          <form onSubmit={(e) => void handleCreatePath(e)}>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="space-y-1 sm:col-span-2">
                  <Label htmlFor="lp-title">Path Title</Label>
                  <Input
                    id="lp-title"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Python Developer Learning Path"
                    required
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lp-cat">Category</Label>
                  <Input
                    id="lp-cat"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lp-level">Level</Label>
                  <Select
                    id="lp-level"
                    value={level}
                    onChange={(e) =>
                      setLevel(e.target.value as "beginner" | "intermediate" | "advanced")
                    }
                  >
                    <option value="beginner">Beginner</option>
                    <option value="intermediate">Intermediate</option>
                    <option value="advanced">Advanced</option>
                  </Select>
                </div>
              </div>
              <div className="grid gap-4 sm:grid-cols-4">
                <div className="space-y-1 sm:col-span-3">
                  <Label htmlFor="lp-desc">Description</Label>
                  <Textarea
                    id="lp-desc"
                    rows={2}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Skills and outcomes covered by this path..."
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor="lp-hours">Estimated Hours</Label>
                  <Input
                    id="lp-hours"
                    type="number"
                    min={1}
                    value={estimatedHours}
                    onChange={(e) => setEstimatedHours(e.target.value)}
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setShowForm(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  {saving && <Loader2 className="animate-spin" />}
                  <span>{editingPathId ? "Save Changes" : "Create Path"}</span>
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      <div className="grid gap-5 lg:grid-cols-12">
        {/* Path List */}
        <div className="space-y-3 lg:col-span-5">
          {loading ? (
            <Card className="p-6 text-center text-xs text-[#64748B]">
              Loading learning paths...
            </Card>
          ) : paths.length === 0 ? (
            <Card className="p-6 text-center text-xs text-[#64748B]">
              No learning paths created yet.
            </Card>
          ) : (
            paths.map((lp) => (
              <Card
                key={lp.id}
                onClick={() => setSelectedPathId(lp.id)}
                className={
                  lp.id === activePath?.id
                    ? "cursor-pointer border-[#6D28D9] bg-[#F5F3FF]/40"
                    : "cursor-pointer border-[#E2E8F0] bg-white hover:bg-[#F8FAFC]"
                }
              >
                <CardContent className="space-y-2 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge variant="brand" className="capitalize">
                        {lp.level}
                      </Badge>
                      <Badge variant={lp.is_published ? "success" : "secondary"}>
                        {lp.is_published ? "Published" : "Draft"}
                      </Badge>
                    </div>
                    <span className="text-xs text-[#64748B]">
                      {lp.course_count} courses · {lp.estimated_hours}h
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-[#171717]">{lp.title}</h3>
                  <p className="line-clamp-2 text-xs text-[#64748B]">
                    {lp.description || "Structured multi-course curriculum."}
                  </p>
                </CardContent>
              </Card>
            ))
          )}
        </div>

        {/* Selected Path Sequence & Assignment */}
        <div className="lg:col-span-7">
          {activePath ? (
            <div className="space-y-4">
              <Card className="border-[#E2E8F0] bg-white">
                <CardHeader className="flex flex-row items-start justify-between gap-4">
                  <div>
                    <CardTitle className="flex items-center gap-2 text-base">
                      <Layers className="size-4 text-[#6D28D9]" />
                      <span>{activePath.title}</span>
                    </CardTitle>
                    <CardDescription>
                      {activePath.description || "Ordered sequence of courses."}
                    </CardDescription>
                  </div>
                  {ctx.can_manage && (
                    <div className="flex gap-1.5">
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => openEditPath(activePath)}
                      >
                        <Pencil className="size-3.5" />
                        <span>Edit</span>
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() =>
                          void updateLearningPath(activePath.id, {
                            is_published: !activePath.is_published,
                          }).then(loadAll)
                        }
                      >
                        {activePath.is_published ? "Unpublish" : "Publish"}
                      </Button>
                      <Button
                        type="button"
                        size="xs"
                        variant="outline"
                        onClick={() => setDeleteTarget(activePath)}
                      >
                        <Trash2 className="size-3.5 text-red-600" />
                      </Button>
                    </div>
                  )}
                </CardHeader>
                <CardContent className="space-y-3">
                  {activePath.courses.length === 0 ? (
                    <p className="text-xs text-[#64748B]">
                      No courses added to this path yet.
                    </p>
                  ) : (
                    activePath.courses.map((item, idx) => (
                      <div
                        key={item.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-bold text-[#171717]">
                            Step {idx + 1}: {item.course_title}
                          </p>
                          <p className="text-[#64748B]">
                            {item.course_category} ·{" "}
                            {Math.max(1, Math.round((item.duration_minutes || 60) / 60))}h
                          </p>
                        </div>
                        {ctx.can_manage && (
                          <div className="flex shrink-0 items-center gap-1">
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              disabled={idx === 0}
                              onClick={() => void handleMoveCourse(idx, -1)}
                            >
                              <ArrowUp className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              disabled={idx === activePath.courses.length - 1}
                              onClick={() => void handleMoveCourse(idx, 1)}
                            >
                              <ArrowDown className="size-3.5" />
                            </Button>
                            <Button
                              type="button"
                              size="xs"
                              variant="ghost"
                              onClick={() =>
                                void removeCourseFromLearningPath(
                                  activePath.id,
                                  item.id
                                ).then(loadAll)
                              }
                            >
                              <Trash2 className="size-3.5 text-red-600" />
                            </Button>
                          </div>
                        )}
                      </div>
                    ))
                  )}

                  {ctx.can_manage && (
                    <form
                      onSubmit={(e) => void handleAddCourse(e)}
                      className="flex gap-2 border-t border-[#E2E8F0] pt-3"
                    >
                      <Select
                        value={courseToAdd}
                        onChange={(e) => setCourseToAdd(e.target.value)}
                      >
                        <option value="">Add course to sequence...</option>
                        {courses.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.title}
                          </option>
                        ))}
                      </Select>
                      <Button type="submit" size="sm" disabled={!courseToAdd}>
                        <Plus className="size-4" />
                        <span>Add</span>
                      </Button>
                    </form>
                  )}
                </CardContent>
              </Card>

              {ctx.can_manage && (
                <Card className="border-[#E2E8F0] bg-white">
                  <CardHeader>
                    <CardTitle className="text-sm">
                      Assign Learning Path ({assignments.filter((a) => a.learning_path === activePath.id).length} assigned)
                    </CardTitle>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <form
                      onSubmit={(e) => void handleAssignPath(e)}
                      className="grid gap-3 sm:grid-cols-4"
                    >
                      <Select
                        value={assignTargetType}
                        onChange={(e) =>
                          setAssignTargetType(e.target.value as "employee" | "team")
                        }
                      >
                        <option value="employee">Employee</option>
                        <option value="team">Team</option>
                      </Select>
                      {assignTargetType === "employee" ? (
                        <Select
                          value={assignUser}
                          onChange={(e) => setAssignUser(e.target.value)}
                          required
                        >
                          <option value="">Select employee...</option>
                          {members.map((m) => (
                            <option key={m.user} value={m.user}>
                              {m.full_name || m.email}
                            </option>
                          ))}
                        </Select>
                      ) : (
                        <Select
                          value={assignTeam}
                          onChange={(e) => setAssignTeam(e.target.value)}
                          required
                        >
                          <option value="">Select team...</option>
                          {teams.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.name}
                            </option>
                          ))}
                        </Select>
                      )}
                      <Input
                        type="date"
                        value={assignDue}
                        onChange={(e) => setAssignDue(e.target.value)}
                      />
                      <Button type="submit" size="sm">
                        <Send className="size-3.5" />
                        <span>Assign</span>
                      </Button>
                    </form>

                    <div className="space-y-2">
                      {assignments
                        .filter((a) => a.learning_path === activePath.id)
                        .map((a) => (
                          <div
                            key={a.id}
                            className="flex items-center justify-between gap-3 rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                          >
                            <div>
                              <p className="font-semibold text-[#171717]">
                                {a.assignee_email
                                  ? a.assignee_name || a.assignee_email
                                  : `Team: ${a.team_name}`}
                              </p>
                              {a.due_date && (
                                <p className="text-[11px] text-[#64748B]">
                                  Due: {a.due_date}
                                </p>
                              )}
                            </div>
                            <div className="w-32">
                              <ProgressBar value={a.progress_percent} showLabel />
                            </div>
                          </div>
                        ))}
                    </div>
                  </CardContent>
                </Card>
              )}
            </div>
          ) : (
            <Card className="border-[#E2E8F0] bg-white p-6 text-center text-xs text-[#64748B]">
              Select a Learning Path to view or configure its course sequence.
            </Card>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete Learning Path"
        description={`Delete "${deleteTarget?.title ?? ""}"?`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (deleteTarget) {
            void deleteLearningPath(deleteTarget.id).then(() => {
              setDeleteTarget(null);
              setSelectedPathId(null);
              void loadAll();
            });
          }
        }}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
