import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  BookOpen,
  Clock,
  Eye,
  LayoutGrid,
  List,
  Loader2,
  Search,
  Send,
  Star,
  Trash2,
  User,
  Users,
} from "lucide-react";
import { Link, useOutletContext, useSearchParams } from "react-router-dom";

import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { PageHeader } from "@/components/shared/PageHeader";
import { ProgressBar } from "@/components/shared/ProgressBar";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
  BUSINESS_CATALOG_CATEGORIES,
  getDemoBusinessCatalogCourses,
  type BusinessCatalogCourse,
} from "@/data/businessPortalData";
import {
  addCustomCourseLesson,
  createCourseAssignment,
  createCustomCourse,
  deleteCourseAssignment,
  deleteCustomCourse,
  deleteCustomCourseLesson,
  fetchBusinessCourses,
  fetchCourseAssignments,
  fetchCustomCourses,
  fetchOrganizationMembers,
  fetchTeams,
  updateCourseAssignment,
  type BusinessCourseAssignmentRecord,
  type BusinessCourseSummary,
  type OrganizationCustomCourseRecord,
  type OrganizationMemberRecord,
  type TeamRecord,
  type WorkspaceContextResponse,
} from "@/lib/business-api";
import { cn } from "@/lib/utils";

const COLLECTION_TABS = [
  "All",
  "Featured",
  "Trending",
  "Popular",
  "New",
  "Recommended",
] as const;

const PAGE_SIZE = 9;

interface UnifiedCatalogCourse extends BusinessCatalogCourse {
  orgAssignmentCount: number;
  liveSummary?: BusinessCourseSummary;
}

export function BusinessCoursesPage() {
  const ctx = useOutletContext<WorkspaceContextResponse>();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab =
    searchParams.get("tab") === "manage"
      ? "manage"
      : searchParams.get("tab") === "custom"
        ? "custom"
        : "browse";
  const [activeTab, setActiveTab] = useState<"browse" | "manage" | "custom">(
    initialTab
  );
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");

  const [liveCourses, setLiveCourses] = useState<BusinessCourseSummary[]>([]);
  const [customCourses, setCustomCourses] = useState<OrganizationCustomCourseRecord[]>([]);
  const [assignments, setAssignments] = useState<BusinessCourseAssignmentRecord[]>([]);
  const [members, setMembers] = useState<OrganizationMemberRecord[]>([]);
  const [teams, setTeams] = useState<TeamRecord[]>([]);

  // Custom Course state
  const [customTitle, setCustomTitle] = useState("");
  const [customCategory, setCustomCategory] = useState("Internal Training");
  const [customDesc, setCustomDesc] = useState("");
  const [addingCustom, setAddingCustom] = useState(false);
  const [lessonCourseId, setLessonCourseId] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState("");
  const [lessonType, setLessonType] = useState<"video" | "pdf" | "slide" | "quiz">("video");
  const [lessonUrl, setLessonUrl] = useState("");

  // Browse filters (aligned with Explore Courses)
  const [search, setSearch] = useState("");
  const [collectionTab, setCollectionTab] =
    useState<(typeof COLLECTION_TABS)[number]>("All");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [levelFilter, setLevelFilter] = useState("all");
  const [durationFilter, setDurationFilter] = useState("all");
  const [sortBy, setSortBy] = useState("featured");
  const [page, setPage] = useState(1);

  const [assignmentStatusFilter, setAssignmentStatusFilter] = useState<
    "all" | "pending" | "in_progress" | "completed"
  >("all");
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Assignment form
  const [selectedCourse, setSelectedCourse] = useState<UnifiedCatalogCourse | null>(
    null
  );
  const [targetType, setTargetType] = useState<"employee" | "team">("employee");
  const [assigneeUser, setAssigneeUser] = useState("");
  const [assigneeTeam, setAssigneeTeam] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [message, setMessage] = useState("");
  const [isMandatory, setIsMandatory] = useState(true);
  const [assigning, setAssigning] = useState(false);

  // Edit assignment deadline
  const [editingAssignment, setEditingAssignment] =
    useState<BusinessCourseAssignmentRecord | null>(null);
  const [editDueDate, setEditDueDate] = useState("");
  const [editMandatory, setEditMandatory] = useState(true);
  const [updatingAssignment, setUpdatingAssignment] = useState(false);

  useEffect(() => {
    const paramTab = searchParams.get("tab");
    if (paramTab === "manage" || paramTab === "browse" || paramTab === "custom") {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const switchTab = (tab: "browse" | "manage" | "custom") => {
    setActiveTab(tab);
    setSearchParams({ tab }, { replace: true });
  };

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [courseList, customList] = await Promise.all([
        fetchBusinessCourses(),
        fetchCustomCourses().catch(() => []),
      ]);
      setLiveCourses(courseList);
      setCustomCourses(customList);

      if (ctx.can_manage) {
        const [aList, mList, tList] = await Promise.all([
          fetchCourseAssignments(),
          fetchOrganizationMembers(),
          fetchTeams(),
        ]);
        setAssignments(aList);
        setMembers(mList);
        setTeams(tList);
      }
      setErrorMsg(null);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to load courses.");
    } finally {
      setLoading(false);
    }
  }, [ctx.can_manage]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Merge live backend published courses with the Explore Courses catalog
  const allCourses = useMemo<UnifiedCatalogCourse[]>(() => {
    const mappedLive: UnifiedCatalogCourse[] = liveCourses.map((c) => {
      const mins = c.duration_minutes || 180;
      return {
        id: c.id,
        title: c.title,
        description: c.description || "Enterprise training course.",
        category: c.category_name || "Professional Development",
        level: "Intermediate",
        durationMinutes: mins,
        durationLabel: `${Math.max(1, Math.round(mins / 60))}h 00m`,
        instructorName: c.instructor_name || "HRX Faculty",
        rating: null,
        thumbnailUrl: c.thumbnail_url ?? null,
        tag: c.title.startsWith("[Demo]") ? "Recommended" : "Featured",
        isDemo: c.title.startsWith("[Demo]"),
        orgAssignmentCount: c.org_assignment_count ?? 0,
        liveSummary: c,
      };
    });

    const seen = new Set(mappedLive.map((c) => c.id));
    const demoCatalog: UnifiedCatalogCourse[] = getDemoBusinessCatalogCourses()
      .filter((d) => !seen.has(d.id))
      .map((d) => ({
        ...d,
        orgAssignmentCount: 0,
      }));

    return [...mappedLive, ...demoCatalog];
  }, [liveCourses]);

  const categories = useMemo(() => {
    const set = new Set<string>([
      ...BUSINESS_CATALOG_CATEGORIES,
      ...allCourses.map((c) => c.category).filter(Boolean),
    ]);
    return Array.from(set);
  }, [allCourses]);

  const filtered = useMemo(() => {
    const list = allCourses.filter((c) => {
      if (collectionTab !== "All" && c.tag !== collectionTab) return false;
      if (
        categoryFilter !== "all" &&
        c.category.toLowerCase() !== categoryFilter.toLowerCase()
      ) {
        return false;
      }
      if (levelFilter !== "all" && c.level.toLowerCase() !== levelFilter.toLowerCase()) {
        return false;
      }
      if (durationFilter === "short" && c.durationMinutes > 180) return false;
      if (
        durationFilter === "medium" &&
        (c.durationMinutes <= 180 || c.durationMinutes > 420)
      ) {
        return false;
      }
      if (durationFilter === "long" && c.durationMinutes <= 420) return false;
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        if (
          !c.title.toLowerCase().includes(q) &&
          !c.description.toLowerCase().includes(q) &&
          !c.category.toLowerCase().includes(q) &&
          !c.instructorName.toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === "title") return a.title.localeCompare(b.title);
      if (sortBy === "duration_asc") return a.durationMinutes - b.durationMinutes;
      if (sortBy === "duration_desc") return b.durationMinutes - a.durationMinutes;
      return Number(a.isDemo) - Number(b.isDemo);
    });
  }, [
    allCourses,
    categoryFilter,
    collectionTab,
    durationFilter,
    levelFilter,
    search,
    sortBy,
  ]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginatedCourses = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const handleAssignSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedCourse) return;
    if (!selectedCourse.liveSummary) {
      setErrorMsg(
        "This preview course is from the demo catalog. Load backend demo data on the Overview Dashboard or select a Published Course to assign it in PostgreSQL."
      );
      return;
    }
    setAssigning(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await createCourseAssignment({
        course: selectedCourse.id,
        assignee_user: targetType === "employee" ? assigneeUser || null : null,
        assignee_team: targetType === "team" ? assigneeTeam || null : null,
        due_date: dueDate || null,
        message: message.trim(),
        is_mandatory: isMandatory,
      });
      setFeedback(`Assigned "${selectedCourse.title}" successfully.`);
      setSelectedCourse(null);
      setMessage("");
      setDueDate("");
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to assign course.");
    } finally {
      setAssigning(false);
    }
  };

  const handleUpdateAssignment = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingAssignment) return;
    setUpdatingAssignment(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await updateCourseAssignment(editingAssignment.id, {
        due_date: editDueDate || null,
        is_mandatory: editMandatory,
      });
      setFeedback(`Updated assignment for "${editingAssignment.course_title}".`);
      setEditingAssignment(null);
      await loadData();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to update assignment.");
    } finally {
      setUpdatingAssignment(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX Business · Course Catalog & Management"
        title="Business Courses & Assignments"
        description="Browse the full enterprise course catalogue, open course details, assign training to employees or teams, and monitor completion."
        actions={
          ctx.can_manage ? (
            <div className="flex items-center gap-1.5 rounded-lg border border-[#E2E8F0] bg-white p-1">
              <Button
                type="button"
                size="xs"
                variant={activeTab === "browse" ? "default" : "ghost"}
                onClick={() => switchTab("browse")}
              >
                Browse Courses ({allCourses.length})
              </Button>
              <Button
                type="button"
                size="xs"
                variant={activeTab === "manage" ? "default" : "ghost"}
                onClick={() => switchTab("manage")}
              >
                Manage Courses ({assignments.length})
              </Button>
              <Button
                type="button"
                size="xs"
                variant={activeTab === "custom" ? "default" : "ghost"}
                onClick={() => switchTab("custom")}
              >
                Custom Courses ({customCourses.length})
              </Button>
            </div>
          ) : undefined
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

      {/* Course Assignment Modal/Inline Card */}
      {selectedCourse && ctx.can_manage && (
        <Card className="border-[#6D28D9] bg-white">
          <CardHeader>
            <CardTitle className="text-base">
              Assign &ldquo;{selectedCourse.title}&rdquo;
            </CardTitle>
            <CardDescription>
              Select an individual employee or an entire team, set a deadline, and add an optional message.
            </CardDescription>
          </CardHeader>
          <form onSubmit={(e) => void handleAssignSubmit(e)}>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label htmlFor="assign-target-type">Assign To</Label>
                  <Select
                    id="assign-target-type"
                    value={targetType}
                    onChange={(e) =>
                      setTargetType(e.target.value as "employee" | "team")
                    }
                  >
                    <option value="employee">Individual Employee</option>
                    <option value="team">Entire Team</option>
                  </Select>
                </div>
                <div className="space-y-1">
                  <Label htmlFor="assign-target">
                    {targetType === "employee" ? "Employee" : "Team"}
                  </Label>
                  {targetType === "employee" ? (
                    <Select
                      id="assign-target"
                      value={assigneeUser}
                      onChange={(e) => setAssigneeUser(e.target.value)}
                      required
                    >
                      <option value="">Select employee...</option>
                      {members.map((m) => (
                        <option key={m.user} value={m.user}>
                          {m.full_name || m.email} ({m.email})
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Select
                      id="assign-target"
                      value={assigneeTeam}
                      onChange={(e) => setAssigneeTeam(e.target.value)}
                      required
                    >
                      <option value="">Select team...</option>
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} ({t.member_count} members)
                        </option>
                      ))}
                    </Select>
                  )}
                </div>
                <div className="space-y-1">
                  <Label htmlFor="assign-due">Due Date (Optional)</Label>
                  <Input
                    id="assign-due"
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                  />
                </div>
              </div>

              <div className="space-y-1">
                <Label htmlFor="assign-msg">Assignment Message</Label>
                <Textarea
                  id="assign-msg"
                  rows={2}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Optional note for your team or employee..."
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-[#171717]">
                <input
                  type="checkbox"
                  checked={isMandatory}
                  onChange={(e) => setIsMandatory(e.target.checked)}
                />
                <span>Mandatory training assignment</span>
              </label>

              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => setSelectedCourse(null)}
                >
                  Cancel
                </Button>
                <Button type="submit" size="sm" disabled={assigning}>
                  {assigning ? (
                    <Loader2 className="animate-spin" />
                  ) : (
                    <Send className="size-3.5" />
                  )}
                  <span>Confirm Assignment</span>
                </Button>
              </div>
            </CardContent>
          </form>
        </Card>
      )}

      {activeTab === "browse" && (
        <>
          {/* Collection Tabs */}
          <div className="flex flex-wrap items-center gap-2">
            {COLLECTION_TABS.map((tab) => (
              <Button
                key={tab}
                type="button"
                size="xs"
                variant={collectionTab === tab ? "default" : "outline"}
                onClick={() => {
                  setCollectionTab(tab);
                  setPage(1);
                }}
              >
                {tab}
              </Button>
            ))}
          </div>

          {/* Filter Bar */}
          <Card className="border-[#E2E8F0] bg-white">
            <CardContent className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-7">
              <div className="relative lg:col-span-2">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
                <Input
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Search business courses..."
                  className="pl-9"
                />
              </div>
              <Select
                aria-label="Filter by category"
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Categories</option>
                {categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Filter by level"
                value={levelFilter}
                onChange={(e) => {
                  setLevelFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Levels</option>
                <option value="Beginner">Beginner</option>
                <option value="Intermediate">Intermediate</option>
                <option value="Advanced">Advanced</option>
              </Select>
              <Select
                aria-label="Filter by duration"
                value={durationFilter}
                onChange={(e) => {
                  setDurationFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">Any Duration</option>
                <option value="short">Short (&le; 3h)</option>
                <option value="medium">Medium (3h - 7h)</option>
                <option value="long">Long (&gt; 7h)</option>
              </Select>
              <Select
                aria-label="Sort courses"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
              >
                <option value="featured">Featured First</option>
                <option value="title">Title (A-Z)</option>
                <option value="duration_asc">Shortest Duration</option>
                <option value="duration_desc">Longest Duration</option>
              </Select>
              <div className="flex items-center justify-end gap-1">
                <Button
                  type="button"
                  size="xs"
                  variant={viewMode === "grid" ? "default" : "outline"}
                  onClick={() => setViewMode("grid")}
                  aria-label="Grid layout"
                >
                  <LayoutGrid className="size-3.5" />
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant={viewMode === "list" ? "default" : "outline"}
                  onClick={() => setViewMode("list")}
                  aria-label="List layout"
                >
                  <List className="size-3.5" />
                </Button>
              </div>
            </CardContent>
          </Card>

          {/* Course Grid / List */}
          {loading ? (
            <Card className="p-8 text-center text-xs text-[#64748B]">
              Loading available courses...
            </Card>
          ) : paginatedCourses.length === 0 ? (
            <Card className="p-8 text-center text-xs text-[#64748B]">
              No courses found matching your filters.
            </Card>
          ) : viewMode === "grid" ? (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {paginatedCourses.map((course) => (
                <Card
                  key={course.id}
                  className="flex flex-col justify-between overflow-hidden border-[#E2E8F0] bg-white transition-shadow hover:shadow-md"
                >
                  <div>
                    <Link
                      to={`/business/dashboard/courses/${encodeURIComponent(course.id)}`}
                      className="block aspect-video w-full overflow-hidden bg-slate-900"
                    >
                      <CourseThumbnail
                        src={course.thumbnailUrl ?? undefined}
                        alt={course.title}
                        className="h-full w-full object-cover"
                      />
                    </Link>
                    <CardHeader>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Badge variant="brand">{course.category}</Badge>
                          <Badge variant={course.isDemo ? "secondary" : "success"}>
                            {course.isDemo ? "Demo Catalog" : "Published"}
                          </Badge>
                        </div>
                        <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                          <Clock className="size-3.5" />
                          {course.durationLabel}
                        </span>
                      </div>
                      <CardTitle className="mt-2 text-base">
                        <Link
                          to={`/business/dashboard/courses/${encodeURIComponent(course.id)}`}
                          className="hover:text-[#6D28D9]"
                        >
                          {course.title}
                        </Link>
                      </CardTitle>
                      <CardDescription className="line-clamp-2 text-xs">
                        {course.description}
                      </CardDescription>
                    </CardHeader>
                  </div>
                  <CardContent className="space-y-3 border-t border-[#E2E8F0] pt-3">
                    <div className="flex items-center justify-between text-[11px] text-[#64748B]">
                      <span className="inline-flex items-center gap-1">
                        <User className="size-3" />
                        {course.instructorName}
                      </span>
                      {course.rating ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-600">
                          <Star className="size-3 fill-amber-500 text-amber-500" />
                          {course.rating.toFixed(1)}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1">
                          <Users className="size-3" />
                          {course.orgAssignmentCount} org assigned
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <Link
                        to={`/business/dashboard/courses/${encodeURIComponent(course.id)}`}
                        className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                      >
                        <Eye className="size-3.5" />
                        <span>View Details</span>
                      </Link>
                      {ctx.can_manage && (
                        <Button
                          type="button"
                          size="xs"
                          onClick={() => setSelectedCourse(course)}
                        >
                          <BookOpen className="size-3.5" />
                          <span>Assign Course</span>
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="space-y-3">
              {paginatedCourses.map((course) => (
                <Card
                  key={course.id}
                  className="flex flex-col justify-between gap-4 border-[#E2E8F0] bg-white p-4 sm:flex-row sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <Link
                      to={`/business/dashboard/courses/${encodeURIComponent(course.id)}`}
                      className="hidden h-20 w-32 shrink-0 overflow-hidden rounded-md bg-slate-900 sm:block"
                    >
                      <CourseThumbnail
                        src={course.thumbnailUrl ?? undefined}
                        alt={course.title}
                        className="h-full w-full object-cover"
                      />
                    </Link>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge variant="brand">{course.category}</Badge>
                        <Badge variant={course.isDemo ? "secondary" : "success"}>
                          {course.isDemo ? "Demo Catalog" : "Published"}
                        </Badge>
                        <span className="text-xs text-[#64748B]">
                          {course.instructorName} · {course.durationLabel} · {course.level}
                        </span>
                      </div>
                      <Link
                        to={`/business/dashboard/courses/${encodeURIComponent(course.id)}`}
                        className="block truncate text-sm font-bold text-[#171717] hover:text-[#6D28D9]"
                      >
                        {course.title}
                      </Link>
                      <p className="line-clamp-1 text-xs text-[#64748B]">
                        {course.description}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <Link
                      to={`/business/dashboard/courses/${encodeURIComponent(course.id)}`}
                      className={cn(buttonVariants({ variant: "outline", size: "xs" }))}
                    >
                      <Eye className="size-3.5" />
                      <span>Details</span>
                    </Link>
                    {ctx.can_manage && (
                      <Button
                        type="button"
                        size="xs"
                        onClick={() => setSelectedCourse(course)}
                      >
                        <BookOpen className="size-3.5" />
                        <span>Assign</span>
                      </Button>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-2 text-xs text-[#64748B]">
              <span>
                Showing {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length} courses
              </span>
              <div className="flex gap-2">
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  Previous
                </Button>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Manage Courses / Assigned Course Progress Tracker */}
      {ctx.can_manage && activeTab === "manage" && (
        <div className="space-y-4">
          {editingAssignment && (
            <Card className="border-[#6D28D9] bg-white">
              <CardHeader>
                <CardTitle className="text-base">
                  Update Assignment: {editingAssignment.course_title}
                </CardTitle>
                <CardDescription>
                  Adjust deadline or mandatory requirement.
                </CardDescription>
              </CardHeader>
              <form onSubmit={(e) => void handleUpdateAssignment(e)}>
                <CardContent className="flex flex-wrap items-end gap-4">
                  <div className="space-y-1">
                    <Label htmlFor="edit-assign-due">Due Date</Label>
                    <Input
                      id="edit-assign-due"
                      type="date"
                      value={editDueDate}
                      onChange={(e) => setEditDueDate(e.target.value)}
                    />
                  </div>
                  <label className="flex items-center gap-2 pb-2 text-xs text-[#171717]">
                    <input
                      type="checkbox"
                      checked={editMandatory}
                      onChange={(e) => setEditMandatory(e.target.checked)}
                    />
                    <span>Mandatory</span>
                  </label>
                  <div className="flex gap-2 pb-0.5">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingAssignment(null)}
                    >
                      Cancel
                    </Button>
                    <Button type="submit" size="sm" disabled={updatingAssignment}>
                      {updatingAssignment && <Loader2 className="animate-spin" />}
                      <span>Save Changes</span>
                    </Button>
                  </div>
                </CardContent>
              </form>
            </Card>
          )}

          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">
                  Assigned Courses Tracker ({assignments.length})
                </CardTitle>
                <CardDescription>
                  Monitor completion status across individual and team assignments.
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(["all", "pending", "in_progress", "completed"] as const).map(
                  (st) => (
                    <Button
                      key={st}
                      type="button"
                      size="xs"
                      variant={
                        assignmentStatusFilter === st ? "default" : "outline"
                      }
                      onClick={() => setAssignmentStatusFilter(st)}
                      className="capitalize"
                    >
                      {st.replace("_", " ")}
                    </Button>
                  )
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {assignments.filter(
                (a) =>
                  assignmentStatusFilter === "all" ||
                  a.completion_status === assignmentStatusFilter
              ).length === 0 ? (
                <p className="text-xs text-[#64748B]">
                  No course assignments match the selected status.
                </p>
              ) : (
                assignments
                  .filter(
                    (a) =>
                      assignmentStatusFilter === "all" ||
                      a.completion_status === assignmentStatusFilter
                  )
                  .map((a) => (
                    <div
                      key={a.id}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs sm:flex-row sm:items-center"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link
                            to={`/business/dashboard/courses/${encodeURIComponent(a.course)}`}
                            className="font-bold text-[#171717] hover:text-[#6D28D9]"
                          >
                            {a.course_title}
                          </Link>
                          <Badge
                            variant={
                              a.completion_status === "completed"
                                ? "success"
                                : a.completion_status === "in_progress"
                                  ? "brand"
                                  : "warning"
                            }
                          >
                            {a.completion_status.replace("_", " ")}
                          </Badge>
                          {a.due_date && (
                            <span className="text-[#64748B]">Due: {a.due_date}</span>
                          )}
                        </div>
                        <p className="text-[#64748B]">
                          Assigned to:{" "}
                          <strong>
                            {a.assignee_email
                              ? `${a.assignee_name || a.assignee_email}`
                              : `Team: ${a.team_name}`}
                          </strong>
                        </p>
                      </div>

                      <div className="flex items-center gap-2 sm:w-64">
                        <div className="flex-1">
                          <ProgressBar
                            value={a.progress_percent}
                            showLabel={true}
                            tone={a.progress_percent === 100 ? "success" : "brand"}
                          />
                        </div>
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => {
                            setEditingAssignment(a);
                            setEditDueDate(a.due_date ?? "");
                            setEditMandatory(a.is_mandatory);
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          onClick={() => void deleteCourseAssignment(a.id).then(loadData)}
                        >
                          <Trash2 className="size-3.5 text-red-600" />
                        </Button>
                      </div>
                    </div>
                  ))
              )}
            </CardContent>
          </Card>
        </div>
      )}

      {/* Company-Specific Custom Courses */}
      {activeTab === "custom" && (
        <div className="space-y-4">
          {ctx.can_manage && (
            <Card className="border-[#E2E8F0] bg-white">
              <CardHeader>
                <CardTitle className="text-base">
                  Create Company-Specific Custom Course
                </CardTitle>
                <CardDescription>
                  Build internal training with videos, PDFs, slides, and quizzes exclusive to your organization.
                </CardDescription>
              </CardHeader>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setAddingCustom(true);
                  void createCustomCourse({
                    title: customTitle.trim(),
                    category: customCategory.trim() || "Internal Training",
                    description: customDesc.trim(),
                    is_published: true,
                  })
                    .then(() => {
                      setFeedback(`Created custom course "${customTitle.trim()}".`);
                      setCustomTitle("");
                      setCustomDesc("");
                      return loadData();
                    })
                    .catch((err) =>
                      setErrorMsg(
                        err instanceof Error ? err.message : "Failed to create custom course."
                      )
                    )
                    .finally(() => setAddingCustom(false));
                }}
              >
                <CardContent className="space-y-3">
                  <div className="grid gap-3 sm:grid-cols-2">
                    <Input
                      required
                      value={customTitle}
                      onChange={(e) => setCustomTitle(e.target.value)}
                      placeholder="Custom course title (e.g., Security Onboarding)"
                    />
                    <Input
                      value={customCategory}
                      onChange={(e) => setCustomCategory(e.target.value)}
                      placeholder="Category (e.g., Compliance)"
                    />
                  </div>
                  <Textarea
                    rows={2}
                    value={customDesc}
                    onChange={(e) => setCustomDesc(e.target.value)}
                    placeholder="Course description..."
                  />
                  <Button type="submit" size="sm" disabled={addingCustom}>
                    {addingCustom && <Loader2 className="animate-spin" />}
                    <span>Create Custom Course</span>
                  </Button>
                </CardContent>
              </form>
            </Card>
          )}

          {customCourses.length === 0 ? (
            <Card className="border-[#E2E8F0] bg-white p-8 text-center text-xs text-[#64748B]">
              No company-specific custom courses created yet.
            </Card>
          ) : (
            <div className="space-y-4">
              {customCourses.map((cc) => (
                <Card key={cc.id} className="border-[#E2E8F0] bg-white">
                  <CardHeader className="flex flex-row items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <Badge variant="brand">{cc.category}</Badge>
                        <Badge variant="secondary">{cc.lessons_count} lessons</Badge>
                      </div>
                      <CardTitle className="mt-1.5 text-base">{cc.title}</CardTitle>
                      {cc.description && (
                        <CardDescription className="text-xs">
                          {cc.description}
                        </CardDescription>
                      )}
                    </div>
                    {ctx.can_manage && (
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() =>
                            setLessonCourseId(lessonCourseId === cc.id ? null : cc.id)
                          }
                        >
                          Add Lesson
                        </Button>
                        <Button
                          type="button"
                          size="xs"
                          variant="ghost"
                          onClick={() => void deleteCustomCourse(cc.id).then(loadData)}
                        >
                          <Trash2 className="size-3.5 text-red-600" />
                        </Button>
                      </div>
                    )}
                  </CardHeader>
                  <CardContent className="space-y-3">
                    {lessonCourseId === cc.id && ctx.can_manage && (
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void addCustomCourseLesson(cc.id, {
                            title: lessonTitle.trim(),
                            content_type: lessonType,
                            resource_url: lessonUrl.trim(),
                            order_index: cc.lessons.length + 1,
                          })
                            .then(() => {
                              setLessonTitle("");
                              setLessonUrl("");
                              setLessonCourseId(null);
                              return loadData();
                            })
                            .catch((err) =>
                              setErrorMsg(
                                err instanceof Error ? err.message : "Failed to add lesson."
                              )
                            );
                        }}
                        className="grid gap-2 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF]/40 p-3 sm:grid-cols-4"
                      >
                        <Input
                          required
                          value={lessonTitle}
                          onChange={(e) => setLessonTitle(e.target.value)}
                          placeholder="Lesson title"
                        />
                        <Select
                          value={lessonType}
                          onChange={(e) =>
                            setLessonType(
                              e.target.value as "video" | "pdf" | "slide" | "quiz"
                            )
                          }
                        >
                          <option value="video">Video</option>
                          <option value="pdf">PDF</option>
                          <option value="slide">Slide Deck</option>
                          <option value="quiz">Quiz</option>
                        </Select>
                        <Input
                          type="url"
                          value={lessonUrl}
                          onChange={(e) => setLessonUrl(e.target.value)}
                          placeholder="Resource URL (https://...)"
                        />
                        <Button type="submit" size="sm">
                          Save Lesson
                        </Button>
                      </form>
                    )}

                    {cc.lessons.length > 0 && (
                      <div className="space-y-1.5">
                        {cc.lessons.map((l) => (
                          <div
                            key={l.id}
                            className="flex items-center justify-between rounded border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
                          >
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="uppercase">
                                {l.content_type}
                              </Badge>
                              <span className="font-medium text-[#171717]">
                                {l.order_index}. {l.title}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {l.resource_url && (
                                <a
                                  href={l.resource_url}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="text-[#6D28D9] hover:underline"
                                >
                                  Open Resource
                                </a>
                              )}
                              {ctx.can_manage && (
                                <Button
                                  type="button"
                                  size="xs"
                                  variant="ghost"
                                  onClick={() =>
                                    void deleteCustomCourseLesson(cc.id, l.id).then(
                                      loadData
                                    )
                                  }
                                >
                                  <Trash2 className="size-3 text-red-600" />
                                </Button>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
