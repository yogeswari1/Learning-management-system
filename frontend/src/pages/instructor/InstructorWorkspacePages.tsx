import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Activity,
  BookOpen,
  Bookmark,
  CheckCircle2,
  Clock3,
  CirclePlay,
  Compass,
  Eye,
  FileVideo,
  Gauge,
  GraduationCap,
  HelpCircle,
  Layers,
  Lightbulb,
  Mail,
  MessageSquare,
  MousePointer2,
  Pencil,
  Plus,
  Search,
  Send,
  Sparkles,
  Tag,
  Users,
  Video,
  X,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  getDemoInstructorCourses,
  type DemoInstructorConversation,
  type DemoInstructorCourseBundle,
} from "@/data/demoInstructorData";
import {
  updateDemoInstructorData,
  useDemoPlatformStore,
} from "@/data/demoPlatformStore";
import { isInstructorDemoMode } from "@/lib/instructors-api";
import { cn } from "@/lib/utils";
import { InstructorSecondaryNavigation } from "@/pages/instructor/InstructorSecondaryNavigation";
import { InstructorKpiGrid, InstructorPanel } from "@/pages/instructor/InstructorInsights";

function DemoDataNotice() {
  return (
    <div
      role="note"
      className="rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] px-3 py-2 text-xs text-[#5B21B6]"
    >
      Sample records are displayed in Instructor Demo Mode and persist in this
      browser only.
    </div>
  );
}

function DemoOnlyMessage({ feature }: { feature: string }) {
  return (
    <Card>
      <CardContent className="p-8 text-center">
        <Sparkles className="mx-auto size-8 text-[#7C3AED]" />
        <h2 className="mt-3 text-base font-semibold text-[#171717]">
          {feature} demo is available locally
        </h2>
        <p className="mx-auto mt-1 max-w-lg text-sm text-[#64748B]">
          This feature has no connected production API yet. Switch to local
          Instructor Demo Mode to explore sample data without changing live
          records.
        </p>
      </CardContent>
    </Card>
  );
}

function formatCurrency(value: number): string {
  return `$${value.toLocaleString(undefined, { maximumFractionDigits: 2 })}`;
}

function formatDate(value: string): string {
  return new Date(`${value.slice(0, 10)}T12:00:00`).toLocaleDateString(
    undefined,
    { month: "short", day: "numeric", year: "numeric" }
  );
}

export function InstructorCourseBundlesPage() {
  const { instructorDemo } = useDemoPlatformStore();
  const courses = getDemoInstructorCourses(instructorDemo);
  const demoMode = isInstructorDemoMode();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [preview, setPreview] = useState<DemoInstructorCourseBundle | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [thumbnailUrl, setThumbnailUrl] = useState("");
  const [price, setPrice] = useState("");
  const [courseIds, setCourseIds] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const bundleKpis = [
    { label: "Total Bundles", value: instructorDemo.bundles.length, icon: Layers, detail: "Saved course bundles" },
    { label: "Active Bundles", value: instructorDemo.bundles.filter((bundle) => bundle.status === "published").length, icon: CheckCircle2, detail: "Published in the local demo catalog" },
    { label: "Draft Bundles", value: instructorDemo.bundles.filter((bundle) => bundle.status === "draft").length, icon: FileVideo, detail: "Not yet published" },
    { label: "Bundle Enrollments", value: "Not tracked", icon: GraduationCap, detail: "Bundle purchase tracking is not connected" },
  ];

  function resetForm() {
    setEditingId(null);
    setTitle("");
    setDescription("");
    setThumbnailUrl("");
    setPrice("");
    setCourseIds([]);
    setError(null);
  }

  function editBundle(bundle: DemoInstructorCourseBundle) {
    setEditingId(bundle.id);
    setTitle(bundle.title);
    setDescription(bundle.description);
    setThumbnailUrl(bundle.thumbnailUrl);
    setPrice(String(bundle.price));
    setCourseIds(bundle.courseIds);
    setError(null);
  }

  function toggleCourse(id: string) {
    setCourseIds((current) =>
      current.includes(id)
        ? current.filter((courseId) => courseId !== id)
        : [...current, id]
    );
  }

  function saveBundle(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const numericPrice = Number(price);
    if (!demoMode) return;
    if (!title.trim() || !description.trim()) {
      setError("Enter a bundle title and description.");
      return;
    }
    if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
      setError("Enter a bundle price greater than zero.");
      return;
    }
    if (courseIds.length === 0) {
      setError("Select at least one instructor course.");
      return;
    }

    const now = new Date().toISOString();
    updateDemoInstructorData((current) => {
      const existing = current.bundles.find((bundle) => bundle.id === editingId);
      const next: DemoInstructorCourseBundle = {
        id: existing?.id ?? `demo-bundle-${Date.now()}`,
        title: title.trim(),
        description: description.trim(),
        thumbnailUrl: thumbnailUrl.trim(),
        price: numericPrice,
        courseIds,
        status: existing?.status ?? "draft",
        createdAt: existing?.createdAt ?? now,
        updatedAt: now,
      };
      return {
        ...current,
        bundles: existing
          ? current.bundles.map((bundle) =>
              bundle.id === existing.id ? next : bundle
            )
          : [next, ...current.bundles],
      };
    });
    setNotice(editingId ? "Bundle details saved." : "Draft bundle created.");
    resetForm();
  }

  function togglePublished(bundle: DemoInstructorCourseBundle) {
    updateDemoInstructorData((current) => ({
      ...current,
      bundles: current.bundles.map((item) =>
        item.id === bundle.id
          ? {
              ...item,
              status: item.status === "published" ? "draft" : "published",
              updatedAt: new Date().toISOString(),
            }
          : item
      ),
    }));
    setNotice(
      bundle.status === "published"
        ? "Bundle moved to draft."
        : "Bundle published in the local demo catalog."
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Courses"
        title="Course Bundles"
        description="Package your existing courses into focused learning paths."
      />
      <InstructorSecondaryNavigation section="courses" />
      {!demoMode ? (
        <DemoOnlyMessage feature="Course bundle management" />
      ) : (
        <>
          <DemoDataNotice />
          {notice && (
            <div role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {notice}
            </div>
          )}
          <InstructorKpiGrid items={bundleKpis} />
          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.65fr)]">
            <div className="space-y-4">
              <section aria-label="Course bundles" className="grid gap-4 md:grid-cols-2">
                {instructorDemo.bundles.map((bundle) => {
                  const included = courses.filter((course) =>
                    bundle.courseIds.includes(course.id)
                  );
                  return (
                    <Card key={bundle.id} className="overflow-hidden border-[#E8E4F3] py-0 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-[#C4B5FD] hover:shadow-md">
                      {bundle.thumbnailUrl ? (
                        <img src={bundle.thumbnailUrl} alt="" className="h-36 w-full object-cover" />
                      ) : (
                        <div className="flex h-36 items-center justify-center bg-gradient-to-br from-violet-100 to-slate-100 text-[#6D28D9]">
                          <Layers className="size-10" />
                        </div>
                      )}
                      <CardContent className="space-y-3 p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <h2 className="font-semibold text-[#171717]">{bundle.title}</h2>
                            <p className="mt-1 text-xs text-[#64748B]">{included.length} {included.length === 1 ? "course" : "courses"} · {formatCurrency(bundle.price)}</p>
                          </div>
                          <Badge variant={bundle.status === "published" ? "success" : "secondary"}>{bundle.status}</Badge>
                        </div>
                        <p className="line-clamp-2 text-sm text-[#475569]">{bundle.description}</p>
                        <div className="flex flex-wrap gap-2">
                          <Button type="button" variant="outline" size="sm" onClick={() => editBundle(bundle)}><Pencil className="mr-1.5 size-3.5" />Edit</Button>
                          <Button type="button" variant="outline" size="sm" onClick={() => setPreview(bundle)}><Eye className="mr-1.5 size-3.5" />Preview</Button>
                          <Button type="button" size="sm" onClick={() => togglePublished(bundle)}>{bundle.status === "published" ? "Unpublish" : "Publish"}</Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </section>
              <InstructorPanel title="Bundle management" description="Review bundle status, pricing, included courses, and last update.">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[720px] text-left text-xs">
                    <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]"><tr><th className="px-3 py-3 font-semibold">Bundle</th><th className="px-3 py-3 text-right font-semibold">Courses</th><th className="px-3 py-3 text-right font-semibold">Price</th><th className="px-3 py-3 font-semibold">Status</th><th className="px-3 py-3 font-semibold">Updated</th><th className="px-3 py-3 text-right font-semibold">Actions</th></tr></thead>
                    <tbody className="divide-y divide-[#F1F5F9]">
                      {instructorDemo.bundles.map((bundle) => (
                        <tr key={bundle.id} className="transition-colors hover:bg-[#FAF9FC]">
                          <td className="px-3 py-3 font-semibold text-[#334155]">{bundle.title}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{bundle.courseIds.length}</td>
                          <td className="px-3 py-3 text-right tabular-nums">{formatCurrency(bundle.price)}</td>
                          <td className="px-3 py-3"><Badge variant={bundle.status === "published" ? "success" : "secondary"}>{bundle.status}</Badge></td>
                          <td className="whitespace-nowrap px-3 py-3 text-[#64748B]">{formatDate(bundle.updatedAt)}</td>
                          <td className="px-3 py-3"><div className="flex justify-end gap-1"><Button type="button" size="sm" variant="outline" onClick={() => editBundle(bundle)}>Edit</Button><Button type="button" size="sm" variant="outline" onClick={() => setPreview(bundle)}>Preview</Button></div></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </InstructorPanel>
            </div>

            <Card className="border-[#E8E4F3] shadow-sm">
              <CardHeader>
                <CardTitle className="text-base">
                  {editingId ? "Edit bundle" : "Create a bundle"}
                </CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={saveBundle} className="space-y-3">
                  <label className="block space-y-1 text-xs font-medium">
                    <span>Bundle title</span>
                    <Input value={title} onChange={(event) => setTitle(event.target.value)} required />
                  </label>
                  <label className="block space-y-1 text-xs font-medium">
                    <span>Description</span>
                    <textarea
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      rows={3}
                      required
                      className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="block space-y-1 text-xs font-medium">
                    <span>Thumbnail URL (optional)</span>
                    <Input value={thumbnailUrl} onChange={(event) => setThumbnailUrl(event.target.value)} type="url" />
                  </label>
                  <label className="block space-y-1 text-xs font-medium">
                    <span>Bundle price (USD)</span>
                    <Input value={price} onChange={(event) => setPrice(event.target.value)} type="number" min="0.01" step="0.01" required />
                  </label>
                  <fieldset className="space-y-2">
                    <legend className="text-xs font-semibold">Include courses</legend>
                    <div className="max-h-44 space-y-2 overflow-y-auto rounded-lg border border-[#E2E8F0] p-3">
                      {courses.map((course) => (
                        <label key={course.id} className="flex items-start gap-2 text-xs">
                          <input
                            type="checkbox"
                            checked={courseIds.includes(course.id)}
                            onChange={() => toggleCourse(course.id)}
                            className="mt-0.5 accent-[#6D28D9]"
                          />
                          <span>{course.title}</span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                  {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
                  <div className="flex gap-2">
                    <Button type="submit" className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]">
                      <Plus className="mr-1.5 size-4" />
                      {editingId ? "Save changes" : "Create draft"}
                    </Button>
                    {editingId && <Button type="button" variant="outline" onClick={resetForm}>Cancel</Button>}
                  </div>
                </form>
              </CardContent>
            </Card>
          </div>
          {preview && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="bundle-preview-title"
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
              onMouseDown={(event) => {
                if (event.target === event.currentTarget) setPreview(null);
              }}
            >
              <Card className="w-full max-w-xl">
                <CardContent className="space-y-4 p-5">
                  <div className="flex items-center justify-between gap-3">
                    <h2 id="bundle-preview-title" className="text-lg font-semibold">
                      {preview.title}
                    </h2>
                    <Button variant="ghost" size="icon" aria-label="Close preview" onClick={() => setPreview(null)}>
                      <X className="size-4" />
                    </Button>
                  </div>
                  <p className="text-sm text-[#475569]">{preview.description}</p>
                  <p className="font-semibold">{formatCurrency(preview.price)}</p>
                  <ul className="list-inside list-disc space-y-1 text-sm text-[#475569]">
                    {courses
                      .filter((course) => preview.courseIds.includes(course.id))
                      .map((course) => <li key={course.id}>{course.title}</li>)}
                  </ul>
                </CardContent>
              </Card>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export function InstructorMessagesPage() {
  const { instructorDemo } = useDemoPlatformStore();
  const [selectedId, setSelectedId] = useState(
    instructorDemo.conversations[0]?.id ?? ""
  );
  const [draft, setDraft] = useState("");
  const [messageSearch, setMessageSearch] = useState("");
  const [conversationFilter, setConversationFilter] = useState<"all" | "unread" | "pending" | "replied">("all");
  const demoMode = isInstructorDemoMode();
  const selected = instructorDemo.conversations.find(
    (conversation) => conversation.id === selectedId
  );
  const unreadCount = instructorDemo.conversations.reduce(
    (total, conversation) => total + conversation.unreadCount,
    0
  );
  const filteredConversations = instructorDemo.conversations.filter((conversation) => {
    const query = messageSearch.trim().toLowerCase();
    const lastSender = conversation.messages.at(-1)?.sender;
    const matchesStatus =
      conversationFilter === "all" ||
      (conversationFilter === "unread" && conversation.unreadCount > 0) ||
      (conversationFilter === "pending" && lastSender === "student") ||
      (conversationFilter === "replied" && lastSender === "instructor");
    const matchesSearch =
      !query ||
      conversation.studentName.toLowerCase().includes(query) ||
      conversation.courseTitle.toLowerCase().includes(query) ||
      (conversation.messages.at(-1)?.body ?? "").toLowerCase().includes(query);
    return (
      matchesStatus && matchesSearch
    );
  });
  const messageKpis = [
    { label: "Total Conversations", value: instructorDemo.conversations.length, icon: Users, detail: "Learner conversations in demo data" },
    { label: "Unread Messages", value: unreadCount, icon: Mail, detail: "Unread counts from sample records" },
    { label: "Replied", value: instructorDemo.conversations.filter((conversation) => conversation.messages.some((message) => message.sender === "instructor")).length, icon: CheckCircle2, detail: "Conversations with an instructor reply" },
    { label: "Pending Replies", value: instructorDemo.conversations.filter((conversation) => conversation.messages.at(-1)?.sender === "student").length, icon: MessageSquare, detail: "Latest message is from a learner" },
  ];

  function selectConversation(conversation: DemoInstructorConversation) {
    setSelectedId(conversation.id);
    if (conversation.unreadCount > 0) {
      updateDemoInstructorData((current) => ({
        ...current,
        conversations: current.conversations.map((item) =>
          item.id === conversation.id ? { ...item, unreadCount: 0 } : item
        ),
      }));
    }
  }

  function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const body = draft.trim();
    if (!selected || !body || !demoMode) return;
    updateDemoInstructorData((current) => ({
      ...current,
      conversations: current.conversations.map((conversation) =>
        conversation.id === selected.id
          ? {
              ...conversation,
              messages: [
                ...conversation.messages,
                {
                  id: `demo-message-${Date.now()}`,
                  sender: "instructor" as const,
                  body,
                  createdAt: new Date().toISOString(),
                },
              ],
              unreadCount: 0,
            }
          : conversation
      ),
    }));
    setDraft("");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Communication"
        title="Messages"
        description="Keep course conversations and learner follow-ups in one place."
      />
      <InstructorSecondaryNavigation section="communication" />
      {!demoMode ? (
        <DemoOnlyMessage feature="Instructor messages" />
      ) : (
        <>
          <DemoDataNotice />
          <InstructorKpiGrid items={messageKpis} />
          <InstructorPanel
            title="Conversation inbox"
            description="Find a learner conversation and open its message history."
          >
            <div className="mb-3 grid gap-2 sm:grid-cols-[minmax(0,1fr)_180px]">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[#94A3B8]" />
                <Input
                  value={messageSearch}
                  onChange={(event) => setMessageSearch(event.target.value)}
                  placeholder="Search learner, course, or message..."
                  aria-label="Search conversations"
                  className="pl-9"
                />
              </div>
              <select value={conversationFilter} onChange={(event) => setConversationFilter(event.target.value as typeof conversationFilter)} aria-label="Filter conversations" className="h-9 rounded-md border border-[#E2E8F0] bg-white px-3 text-xs">
                <option value="all">All conversations</option>
                <option value="unread">Unread</option>
                <option value="pending">Reply needed</option>
                <option value="replied">Instructor replied</option>
              </select>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-left text-xs">
                <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]">
                  <tr>
                    <th className="px-3 py-3 font-semibold">Learner</th>
                    <th className="px-3 py-3 font-semibold">Course</th>
                    <th className="px-3 py-3 font-semibold">Latest message</th>
                    <th className="px-3 py-3 font-semibold">Status</th>
                    <th className="px-3 py-3 text-right font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {filteredConversations.map((conversation) => (
                    <tr key={conversation.id} className={cn("transition-colors hover:bg-[#FAF9FC]", selectedId === conversation.id && "bg-[#FAF8FF]")}>
                      <td className="px-3 py-3 font-semibold text-[#334155]">{conversation.studentName}</td>
                      <td className="max-w-52 truncate px-3 py-3 text-[#64748B]">{conversation.courseTitle}</td>
                      <td className="max-w-72 truncate px-3 py-3 text-[#64748B]">{conversation.messages.at(-1)?.body ?? "No messages yet"}</td>
                      <td className="px-3 py-3">
                        {conversation.unreadCount > 0 ? (
                          <Badge variant="warning">{conversation.unreadCount} unread</Badge>
                        ) : (
                          <Badge variant="secondary">{conversation.messages.at(-1)?.sender === "student" ? "Reply needed" : "Up to date"}</Badge>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Button type="button" size="sm" variant="outline" aria-pressed={selectedId === conversation.id} onClick={() => selectConversation(conversation)}>
                          Open
                        </Button>
                      </td>
                    </tr>
                  ))}
                  {filteredConversations.length === 0 && (
                    <tr><td colSpan={5} className="py-8 text-center text-sm text-[#64748B]">No conversations match this search.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </InstructorPanel>
          <Card className="overflow-hidden border-[#E8E4F3] shadow-sm">
            <section className="flex min-h-[420px] min-w-0 flex-col">
                {selected ? (
                  <>
                    <div className="border-b border-[#E2E8F0] px-4 py-3">
                      <h2 className="text-sm font-semibold">{selected.studentName}</h2>
                      <p className="text-xs text-[#64748B]">{selected.courseTitle}</p>
                    </div>
                    <div className="flex-1 space-y-3 overflow-y-auto bg-[#FAFAFC] p-4">
                      {selected.messages.map((message) => (
                        <div
                          key={message.id}
                          className={cn(
                            "max-w-[85%] rounded-xl px-3 py-2 text-sm",
                            message.sender === "instructor"
                              ? "ml-auto bg-[#6D28D9] text-white"
                              : "bg-white text-[#334155] shadow-sm"
                          )}
                        >
                          <p>{message.body}</p>
                          <time className="mt-1 block text-[10px] opacity-70">
                            {new Date(message.createdAt).toLocaleString()}
                          </time>
                        </div>
                      ))}
                    </div>
                    <form onSubmit={sendReply} className="flex gap-2 border-t border-[#E2E8F0] p-3">
                      <Input value={draft} onChange={(event) => setDraft(event.target.value)} placeholder="Write a reply..." aria-label="Message reply" />
                      <Button type="submit" disabled={!draft.trim()} className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]">
                        <Send className="size-4" />
                        <span className="sr-only">Send reply</span>
                      </Button>
                    </form>
                  </>
                ) : (
                  <div className="grid flex-1 place-items-center p-8 text-center text-sm text-[#64748B]">
                    Select a conversation to view its messages.
                  </div>
                )}
            </section>
          </Card>
        </>
      )}
    </div>
  );
}

type ToolId = "video" | "marketplace" | "coupons";

const TOOL_CARDS: Array<{
  id: ToolId | "bundles";
  title: string;
  description: string;
  icon: typeof Video;
  action: string;
}> = [
  {
    id: "video",
    title: "Test Video",
    description: "Preview a lesson video and check its playback before publishing.",
    icon: FileVideo,
    action: "Test a video",
  },
  {
    id: "marketplace",
    title: "Marketplace Insights",
    description: "Explore sample demand by topic and compare your course catalog.",
    icon: Compass,
    action: "View insights",
  },
  {
    id: "coupons",
    title: "Bulk Coupon Creation",
    description: "Create a set of course discounts with clear validity dates.",
    icon: Tag,
    action: "Create coupons",
  },
  {
    id: "bundles",
    title: "Course Bundling",
    description: "Build and manage learning paths from your existing courses.",
    icon: Layers,
    action: "Manage bundles",
  },
];

export function InstructorToolsPage() {
  const navigate = useNavigate();
  const { instructorDemo } = useDemoPlatformStore();
  const demoMode = isInstructorDemoMode();
  const [activeTool, setActiveTool] = useState<ToolId | null>(null);
  const [videoUrl, setVideoUrl] = useState("");
  const [videoSource, setVideoSource] = useState("");
  const [videoError, setVideoError] = useState("");
  const [videoMetadata, setVideoMetadata] = useState<{
    width: number;
    height: number;
    duration: number;
  } | null>(null);
  const [couponCode, setCouponCode] = useState("");
  const [discountType, setDiscountType] = useState<"percentage" | "fixed">("percentage");
  const [discountValue, setDiscountValue] = useState("");
  const [validFrom, setValidFrom] = useState("");
  const [validUntil, setValidUntil] = useState("");
  const [couponCourseIds, setCouponCourseIds] = useState<string[]>([]);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [couponNotice, setCouponNotice] = useState<string | null>(null);
  const courses = getDemoInstructorCourses(instructorDemo);
  const courseDemand = Array.from(
    courses.reduce((categories, course) => {
      const current = categories.get(course.category) ?? { courses: 0, learners: 0 };
      current.courses += 1;
      current.learners += instructorDemo.students.filter(
        (student) => student.course === course.id && student.status !== "cancelled"
      ).length;
      categories.set(course.category, current);
      return categories;
    }, new Map<string, { courses: number; learners: number }>()),
    ([category, metrics]) => ({ category, ...metrics })
  ).sort((left, right) => right.learners - left.learners);
  const sampleEnrollments = instructorDemo.students.filter(
    (student) => student.status !== "cancelled"
  ).length;

  useEffect(() => {
    if (!videoSource.startsWith("blob:")) return;
    return () => URL.revokeObjectURL(videoSource);
  }, [videoSource]);

  function toggleCouponCourse(id: string) {
    setCouponCourseIds((current) =>
      current.includes(id)
        ? current.filter((courseId) => courseId !== id)
        : [...current, id]
    );
  }

  function createCoupons(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCouponError(null);
    setCouponNotice(null);
    if (!demoMode) return;
    const value = Number(discountValue);
    if (!/^[A-Z0-9_-]{4,24}$/.test(couponCode.trim().toUpperCase())) {
      setCouponError("Use 4–24 letters, numbers, hyphens, or underscores for the code.");
      return;
    }
    if (!Number.isFinite(value) || value <= 0 || (discountType === "percentage" && value > 100)) {
      setCouponError(discountType === "percentage" ? "Percentage must be from 1 to 100." : "Enter a discount greater than zero.");
      return;
    }
    if (couponCourseIds.length === 0) {
      setCouponError("Select at least one course.");
      return;
    }
    if (!validFrom || !validUntil || validFrom > validUntil) {
      setCouponError("Choose valid start and end dates.");
      return;
    }
    if (discountType === "fixed") {
      const minimumPrice = Math.min(
        ...courses
          .filter((course) => couponCourseIds.includes(course.id))
          .map((course) => Number(course.price))
      );
      if (value >= minimumPrice) {
        setCouponError("The fixed discount must be lower than every selected course price.");
        return;
      }
    }
    const today = new Date().toISOString().slice(0, 10);
    const baseCode = couponCode.trim().toUpperCase();
    const couponCodes = couponCourseIds.map((_, index) =>
      couponCourseIds.length === 1 ? baseCode : `${baseCode}-${index + 1}`
    );
    if (
      couponCodes.some((code) => code.length > 24) ||
      couponCodes.some((code) =>
        instructorDemo.coupons.some((existing) => existing.code === code)
      )
    ) {
      setCouponError("Generated coupon codes must be unique and no longer than 24 characters.");
      return;
    }
    const createdAt = new Date().toISOString();
    const coupons = couponCourseIds.map((courseId, index) => ({
      id: `demo-coupon-${Date.now()}-${index}`,
      code: couponCodes[index],
      courseIds: [courseId],
      discountType,
      discountValue: value,
      validFrom,
      validUntil,
      status: validFrom > today ? "scheduled" as const : validUntil < today ? "expired" as const : "active" as const,
      createdAt,
    }));
    updateDemoInstructorData((current) => ({
      ...current,
      coupons: [...coupons, ...current.coupons],
    }));
    setCouponNotice(
      `${coupons.length} course ${coupons.length === 1 ? "coupon" : "coupons"} saved to the local demo.`
    );
    setCouponCode("");
    setDiscountValue("");
    setCouponCourseIds([]);
  }

  function selectVideoFile(file: File | undefined) {
    if (!file) return;
    if (!file.type.startsWith("video/")) {
      setVideoError("Choose a supported video file.");
      return;
    }
    setVideoError("");
    setVideoMetadata(null);
    setVideoSource(URL.createObjectURL(file));
  }

  const activePanel = activeTool ? (
    <Card className="border-[#DDD6FE] shadow-sm">
      <CardHeader className="flex flex-row items-center justify-between gap-3">
        <CardTitle className="text-base">
          {TOOL_CARDS.find((tool) => tool.id === activeTool)?.title}
        </CardTitle>
        <Button type="button" variant="ghost" size="icon" aria-label="Close tool" onClick={() => setActiveTool(null)}>
          <X className="size-4" />
        </Button>
      </CardHeader>
      <CardContent>
        {activeTool === "video" && (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]">
            <div className="space-y-3">
              <p className="text-sm text-[#64748B]">Choose a local video or enter a direct video URL. Playback stays in this browser.</p>
              <label className="block space-y-1 text-xs font-medium">
                <span>Video file</span>
                <Input type="file" accept="video/*" onChange={(event) => selectVideoFile(event.target.files?.[0])} />
              </label>
              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(event) => {
                  event.preventDefault();
                  setVideoError("");
                  setVideoMetadata(null);
                  setVideoSource(videoUrl.trim());
                }}
              >
                <Input type="url" value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} placeholder="https://example.test/lesson.mp4" aria-label="Video URL" />
                <Button type="submit" variant="outline" disabled={!videoUrl.trim()}>Load URL</Button>
              </form>
              {videoError && <p role="alert" className="text-xs text-red-700">{videoError}</p>}
            </div>
            <div className="overflow-hidden rounded-xl bg-[#171717]">
              {videoSource ? (
                <video
                  key={videoSource}
                  controls
                  className="aspect-video w-full"
                  src={videoSource}
                  onLoadedMetadata={(event) =>
                    setVideoMetadata({
                      width: event.currentTarget.videoWidth,
                      height: event.currentTarget.videoHeight,
                      duration: event.currentTarget.duration,
                    })
                  }
                  onError={() => setVideoError("The selected video could not be played by this browser.")}
                >
                  Your browser does not support video playback.
                </video>
              ) : (
                <div className="grid aspect-video place-items-center p-6 text-center text-sm text-white/70">
                  <span><CirclePlay className="mx-auto mb-2 size-9" />Video preview appears here</span>
                </div>
              )}
            </div>
            {videoMetadata && (
              <p role="status" className="text-xs text-[#64748B]">
                Video quality: {videoMetadata.width} × {videoMetadata.height}
                {" · "}
                {Math.floor(videoMetadata.duration / 60)}:
                {String(Math.floor(videoMetadata.duration % 60)).padStart(2, "0")} runtime
              </p>
            )}
          </div>
        )}

        {activeTool === "marketplace" && (
          <div className="space-y-3">
            <DemoDataNotice />
            <p className="text-sm text-[#64748B]">Sample demand is based on the centralized local enrollment and course records; it is not live marketplace traffic.</p>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-sm">
                <thead><tr className="border-b text-xs text-[#64748B]"><th className="py-2">Category</th><th className="py-2 text-right">Courses</th><th className="py-2 text-right">Sample enrollments</th></tr></thead>
                <tbody className="divide-y">
                  {courseDemand.map((row) => (
                    <tr key={row.category}><td className="py-2.5 font-medium">{row.category}</td><td className="py-2.5 text-right">{row.courses}</td><td className="py-2.5 text-right">{row.learners}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {activeTool === "coupons" && (
          <div className="grid gap-5 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
            <form onSubmit={createCoupons} className="space-y-3">
              <label className="block space-y-1 text-xs font-medium">
                <span>Coupon code</span>
                <Input value={couponCode} onChange={(event) => setCouponCode(event.target.value.toUpperCase())} maxLength={24} placeholder="SPRING15" required />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs font-medium"><span>Discount type</span><select value={discountType} onChange={(event) => setDiscountType(event.target.value as "percentage" | "fixed")} className="h-9 w-full rounded-md border border-[#E2E8F0] bg-white px-2"><option value="percentage">Percentage</option><option value="fixed">Fixed USD</option></select></label>
                <label className="block space-y-1 text-xs font-medium"><span>Value</span><Input type="number" min="0.01" max={discountType === "percentage" ? "100" : undefined} step="0.01" value={discountValue} onChange={(event) => setDiscountValue(event.target.value)} required /></label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1 text-xs font-medium"><span>Valid from</span><Input type="date" value={validFrom} onChange={(event) => setValidFrom(event.target.value)} required /></label>
                <label className="block space-y-1 text-xs font-medium"><span>Valid until</span><Input type="date" value={validUntil} onChange={(event) => setValidUntil(event.target.value)} required /></label>
              </div>
              <fieldset className="space-y-2">
                <legend className="text-xs font-semibold">Apply to courses</legend>
                <div className="max-h-36 space-y-2 overflow-y-auto rounded-lg border border-[#E2E8F0] p-3">
                  {courses.map((course) => <label key={course.id} className="flex gap-2 text-xs"><input type="checkbox" checked={couponCourseIds.includes(course.id)} onChange={() => toggleCouponCourse(course.id)} className="accent-[#6D28D9]" /><span>{course.title}</span></label>)}
                </div>
              </fieldset>
              {couponError && <p role="alert" className="text-xs text-red-700">{couponError}</p>}
              {couponNotice && <p role="status" className="text-xs text-emerald-700">{couponNotice}</p>}
              <Button type="submit" className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"><Plus className="mr-1.5 size-4" />Save coupon</Button>
            </form>
            <div>
              <h3 className="mb-2 text-sm font-semibold">Saved demo coupons</h3>
              <div className="space-y-2">
                {instructorDemo.coupons.map((coupon) => (
                  <div key={coupon.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E2E8F0] p-3">
                    <div><p className="font-mono text-sm font-semibold">{coupon.code}</p><p className="text-xs text-[#64748B]">{coupon.discountType === "percentage" ? `${coupon.discountValue}%` : formatCurrency(coupon.discountValue)} · {coupon.courseIds.length} courses</p></div>
                    <Badge variant={coupon.status === "active" ? "success" : "secondary"}>{coupon.status}</Badge>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  ) : null;

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Instructor Workspace" title="Teaching Tools" description="Practical tools for lesson quality, marketplace research, and promotions." />
      {demoMode && <DemoDataNotice />}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {TOOL_CARDS.map(({ id, title, description, icon: Icon, action }) => (
          <Card key={id} className="border-[#E8E4F3] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#C4B5FD] hover:shadow-md">
            <CardContent className="flex h-full flex-col gap-4 p-5">
              <span className="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#F5F3FF] to-[#EDE9FE] text-[#6D28D9] shadow-sm"><Icon className="size-6" /></span>
              <div className="flex-1"><h2 className="font-semibold text-[#171717]">{title}</h2><p className="mt-1 text-sm leading-relaxed text-[#64748B]">{description}</p></div>
              <p className="rounded-md bg-[#FAF9FC] px-2.5 py-2 text-[11px] font-medium text-[#64748B]">
                {id === "video" ? "Local video playback check" : id === "marketplace" ? `${sampleEnrollments} sample enrollments across the demo catalog` : id === "coupons" ? `${instructorDemo.coupons.length} saved demo coupons` : `${instructorDemo.bundles.length} demo bundles`}
              </p>
              {id === "bundles" ? (
                <Link to="/instructor/course-bundles" className={buttonVariants({ variant: "outline", size: "sm" })}>{action}</Link>
              ) : (
                <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  if (id === "video") {
                    navigate("/instructor/tools/test-video", {
                      state: { from: "/instructor/tools" },
                    });
                    return;
                  }
                  if (id === "marketplace") {
                    navigate("/instructor/tools/market-insights");
                    return;
                  }
                  setActiveTool(id);
                }}
              >
                {action}
              </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
      {activePanel}
    </div>
  );
}

const RESOURCE_CARDS = [
  {
    id: "teaching-center",
    title: "Teaching Center",
    description: "Course planning, lesson production, and learner support guidance.",
    icon: Lightbulb,
  },
  {
    id: "community",
    title: "Instructor Community",
    description: "Exchange teaching ideas and find peer support inside HRX.",
    icon: Users,
  },
  {
    id: "help",
    title: "Help and Support",
    description: "Find practical help for course setup, review, and publishing.",
    icon: HelpCircle,
  },
] as const;

const RESOURCE_DETAILS: Record<string, { title: string; intro: string; items: string[] }> = {
  "teaching-center": {
    title: "Teaching Center",
    intro: "A practical checklist for building clear, learner-friendly courses.",
    items: [
      "Start with measurable outcomes and a short course roadmap.",
      "Break complex topics into focused lessons with examples and practice.",
      "Check captions, keyboard access, audio clarity, and mobile layouts.",
      "Use formative quizzes and assignments to reinforce each module.",
    ],
  },
  community: {
    title: "Instructor Community",
    intro: "A sample community space for exchanging teaching practices.",
    items: [
      "Share lesson structure ideas with other HRX instructors.",
      "Compare approaches for supporting learners with different experience levels.",
      "Use the Messages workspace to follow up with learners in your courses.",
    ],
  },
  help: {
    title: "Help and Support",
    intro: "Quick guidance for common instructor workflows.",
    items: [
      "Course submission and review status are available in Courses.",
      "Curriculum sections and lessons are managed from the course editor.",
      "For learner questions, open Communication → Q&A.",
      "For account access, use the existing HRX authentication support channel.",
    ],
  },
};

export function InstructorResourcesPage() {
  const { instructorDemo } = useDemoPlatformStore();
  const supportStats: Record<string, string> = {
    "teaching-center": `${RESOURCE_DETAILS["teaching-center"].items.length} practical teaching guides`,
    community: `${instructorDemo.conversations.length} sample learner conversations`,
    help: `${RESOURCE_DETAILS.help.items.length} workflow support topics`,
  };
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Instructor Workspace" title="Resources" description="Curated guidance and support for creating effective learning experiences." />
      <div className="grid gap-4 md:grid-cols-3">
        {RESOURCE_CARDS.map(({ id, title, description, icon: Icon }) => (
          <Card key={id} className="border-[#E8E4F3] shadow-sm transition-all hover:-translate-y-0.5 hover:border-[#C4B5FD] hover:shadow-md">
            <CardContent className="flex h-full flex-col gap-4 p-5">
              <span className="flex size-12 items-center justify-center rounded-xl bg-gradient-to-br from-[#F5F3FF] to-[#EDE9FE] text-[#6D28D9] shadow-sm"><Icon className="size-6" /></span>
              <div className="flex-1"><h2 className="font-semibold">{title}</h2><p className="mt-1 text-sm text-[#64748B]">{description}</p></div>
              <p className="rounded-md bg-[#FAF9FC] px-2.5 py-2 text-[11px] font-medium text-[#64748B]">{supportStats[id]}</p>
              <Link to={`/instructor/resources/${id}`} className={buttonVariants({ variant: "outline", size: "sm" })}>Open {title}</Link>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function InstructorResourceDetailPage() {
  const { pathname } = useLocation();
  const resourceKey = pathname.split("/").at(-1) ?? "";
  const resource = RESOURCE_DETAILS[resourceKey];
  if (!resource) {
    return (
      <Card><CardContent className="p-8 text-center"><h1 className="font-semibold">Resource not found</h1><Link to="/instructor/resources" className="mt-3 inline-block text-sm text-[#6D28D9]">Back to Resources</Link></CardContent></Card>
    );
  }
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Resources" title={resource.title} description={resource.intro} actions={<Link to="/instructor/resources" className={buttonVariants({ variant: "outline", size: "sm" })}><ArrowLeft className="mr-1.5 size-4" />All resources</Link>} />
      <Card><CardContent className="p-5">
        <ul className="space-y-3">
          {resource.items.map((item) => <li key={item} className="flex gap-2 text-sm text-[#334155]"><CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#6D28D9]" />{item}</li>)}
        </ul>
        {resourceKey === "community" && <Link to="/instructor/messages" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-[#6D28D9]"><MessageSquare className="size-4" />Open instructor messages</Link>}
        {resourceKey === "help" && <Link to="/instructor/questions" className="mt-5 inline-flex items-center gap-2 text-sm font-medium text-[#6D28D9]"><Mail className="size-4" />Open course Q&A</Link>}
      </CardContent></Card>
      <p className="text-xs text-[#64748B]">Sample guidance is informational and does not change account data.</p>
    </div>
  );
}

export function InstructorEngagementPage() {
  const { instructorDemo } = useDemoPlatformStore();
  const demoMode = isInstructorDemoMode();
  const [now] = useState(() => new Date());
  const courses = getDemoInstructorCourses(instructorDemo);
  const activeEnrollments = instructorDemo.students.filter((student) => student.status !== "cancelled");
  const activeLearners = new Set(activeEnrollments.filter((student) => student.status === "active").map((student) => student.learner_email)).size;
  const completedEnrollments = activeEnrollments.filter((student) => student.status === "completed").length;
  const completionRate = activeEnrollments.length ? (completedEnrollments / activeEnrollments.length) * 100 : 0;
  const sessions = instructorDemo.learningSessions ?? [];
  const averageLearningTime = sessions.length ? sessions.reduce((sum, session) => sum + session.durationMinutes, 0) / sessions.length : 0;
  const completedLessons = sessions.reduce((sum, session) => sum + session.lessonsCompleted, 0);
  const activityDays = Array.from({ length: 7 }, (_, index) => {
    const date = new Date(now);
    date.setHours(0, 0, 0, 0);
    date.setDate(date.getDate() - (6 - index));
    const count = sessions.filter((session) => {
      const sessionDate = new Date(session.date);
      return sessionDate.getFullYear() === date.getFullYear() && sessionDate.getMonth() === date.getMonth() && sessionDate.getDate() === date.getDate();
    }).length;
    return { label: date.toLocaleDateString(undefined, { weekday: "short" }), count };
  });
  const maxActivity = Math.max(1, ...activityDays.map((day) => day.count));
  const engagementKpis = [
    { label: "Active Learners", value: activeLearners, icon: Users, detail: "Unique learners with active enrollments" },
    { label: "Average Learning Time", value: `${averageLearningTime.toFixed(0)} min`, icon: Clock3, detail: "Mean duration of recorded demo sessions" },
    { label: "Completion Rate", value: `${completionRate.toFixed(1)}%`, icon: Gauge, detail: "Completed enrollment records" },
    { label: "Lecture Engagement", value: completedLessons, icon: CirclePlay, detail: "Lessons completed in sample sessions" },
  ];
  const courseEngagement = courses.map((course) => {
    const courseSessions = sessions.filter((session) => session.courseId === course.id);
    const learners = activeEnrollments.filter((student) => student.course === course.id);
    return {
      course,
      learners: learners.length,
      averageProgress: learners.length ? learners.reduce((sum, student) => sum + student.progress_pct, 0) / learners.length : 0,
      sessionCount: courseSessions.length,
      lessonCount: courseSessions.reduce((sum, session) => sum + session.lessonsCompleted, 0),
      averageTime: courseSessions.length ? courseSessions.reduce((sum, session) => sum + session.durationMinutes, 0) / courseSessions.length : 0,
    };
  });

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Performance" title="Engagement" description="Review learner progress, study time, lesson activity, and completions." />
      <InstructorSecondaryNavigation section="performance" />
      {!demoMode ? <DemoOnlyMessage feature="Engagement analytics" /> : (
        <>
          <DemoDataNotice />
          <InstructorKpiGrid items={engagementKpis} />
          <div className="grid gap-4 xl:grid-cols-2">
            <InstructorPanel title="Learning activity" description="Sample learning sessions recorded by day.">
              <div className="flex h-48 items-end gap-3 border-b border-[#E2E8F0] px-2">
                {activityDays.map((day) => (
                  <div key={day.label} className="flex h-full flex-1 flex-col items-center justify-end gap-2">
                    <span className="text-[11px] font-semibold tabular-nums text-[#64748B]">{day.count}</span>
                    <div className="flex h-[72%] w-full items-end rounded-t bg-[#F5F3FF]">
                      <div className="w-full rounded-t bg-gradient-to-t from-[#6D28D9] to-[#A78BFA] transition-[height] duration-300" style={{ height: `${day.count ? Math.max(8, (day.count / maxActivity) * 100) : 0}%` }} title={`${day.label}: ${day.count} sessions`} />
                    </div>
                    <span className="text-[10px] text-[#64748B]">{day.label}</span>
                  </div>
                ))}
              </div>
            </InstructorPanel>
            <InstructorPanel title="Course activity" description="Learner progress and session metrics by course.">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[660px] text-left text-xs">
                  <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]"><tr><th className="px-3 py-3 font-semibold">Course</th><th className="px-3 py-3 text-right font-semibold">Learners</th><th className="px-3 py-3 text-right font-semibold">Progress</th><th className="px-3 py-3 text-right font-semibold">Sessions</th><th className="px-3 py-3 text-right font-semibold">Lessons</th></tr></thead>
                  <tbody className="divide-y divide-[#F1F5F9]">{courseEngagement.map((row) => <tr key={row.course.id} className="hover:bg-[#FAF9FC]"><td className="max-w-60 truncate px-3 py-3 font-medium">{row.course.title}</td><td className="px-3 py-3 text-right tabular-nums">{row.learners}</td><td className="px-3 py-3 text-right tabular-nums">{row.averageProgress.toFixed(0)}%</td><td className="px-3 py-3 text-right tabular-nums">{row.sessionCount}</td><td className="px-3 py-3 text-right tabular-nums">{row.lessonCount}</td></tr>)}</tbody>
                </table>
              </div>
            </InstructorPanel>
          </div>
          <InstructorPanel title="Recent student activity" description="Latest milestones recorded in the centralized demo dataset.">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]"><tr><th className="px-3 py-3 font-semibold">Student</th><th className="px-3 py-3 font-semibold">Activity</th><th className="px-3 py-3 font-semibold">Course</th><th className="px-3 py-3 text-right font-semibold">Date</th></tr></thead>
                <tbody className="divide-y divide-[#F1F5F9]">{[...instructorDemo.activities].sort((a, b) => b.created_at.localeCompare(a.created_at)).map((item) => <tr key={item.id} className="hover:bg-[#FAF9FC]"><td className="whitespace-nowrap px-3 py-3 font-semibold">{item.learner_name}</td><td className="px-3 py-3 text-[#475569]">{item.activity}</td><td className="max-w-56 truncate px-3 py-3 text-[#6D28D9]">{item.course_title}</td><td className="whitespace-nowrap px-3 py-3 text-right text-[#64748B]">{formatDate(item.created_at)}</td></tr>)}</tbody>
              </table>
            </div>
          </InstructorPanel>
        </>
      )}
    </div>
  );
}

export function InstructorContentQualityPage() {
  const { instructorDemo } = useDemoPlatformStore();
  const demoMode = isInstructorDemoMode();
  const courses = instructorDemo.courses;
  const qualityRows = courses.map((course) => {
    const sections = course.sections ?? [];
    const lessons = sections.flatMap((section) => section.lectures ?? []);
    const videos = lessons.filter((lecture) => lecture.lecture_type === "video").length;
    const hasOutcomes = (course.learning_outcomes?.length ?? 0) > 0;
    const hasStructure = sections.length > 0 && lessons.length > 0;
    const linkedAssignments = instructorDemo.assignments.filter((assignment) => assignment.course === course.id).length;
    const recommendations = [
      !hasOutcomes && "Add measurable learning outcomes.",
      !hasStructure && "Build at least one section with lessons.",
      videos === 0 && "Add a video lesson or guided walkthrough.",
      linkedAssignments === 0 && "Consider adding a practice assignment.",
    ].filter((item): item is string => Boolean(item));
    return { course, sections: sections.length, lessons: lessons.length, videos, hasOutcomes, hasStructure, recommendations };
  });
  const curriculumComplete = qualityRows.filter((row) => row.hasStructure).length;
  const completionPercent = qualityRows.length ? (curriculumComplete / qualityRows.length) * 100 : 0;
  const qualityKpis = [
    { label: "Total Courses", value: courses.length, icon: BookOpen, detail: "Courses in the instructor catalog" },
    { label: "Published Courses", value: courses.filter((course) => course.status === "published").length, icon: CheckCircle2, detail: "Available to enrolled learners" },
    { label: "Needs Improvement", value: qualityRows.filter((row) => row.recommendations.length > 0).length, icon: Activity, detail: "At least one quality indicator is missing" },
    { label: "Curriculum Completion", value: `${completionPercent.toFixed(0)}%`, icon: Gauge, detail: "Courses with sections and lessons" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Performance" title="Content Quality" description="Check course structure and identify practical curriculum improvements." />
      <InstructorSecondaryNavigation section="performance" />
      {!demoMode ? <DemoOnlyMessage feature="Content quality analytics" /> : (
        <>
          <DemoDataNotice />
          <InstructorKpiGrid items={qualityKpis} />
          <InstructorPanel title="Course quality indicators" description="Derived from course outcomes, sections, lessons, videos, and linked assignments—not a production quality score.">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-left text-xs">
                <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]"><tr><th className="px-3 py-3 font-semibold">Course</th><th className="px-3 py-3 font-semibold">Status</th><th className="px-3 py-3 text-right font-semibold">Outcomes</th><th className="px-3 py-3 text-right font-semibold">Sections / lessons</th><th className="px-3 py-3 text-right font-semibold">Videos</th><th className="px-3 py-3 font-semibold">Improvement opportunities</th></tr></thead>
                <tbody className="divide-y divide-[#F1F5F9]">
                  {qualityRows.map((row) => (
                    <tr key={row.course.id} className="align-top transition-colors hover:bg-[#FAF9FC]">
                      <td className="max-w-56 px-3 py-3 font-semibold text-[#334155]">{row.course.title}</td>
                      <td className="px-3 py-3"><Badge variant={row.course.status === "published" ? "success" : "secondary"}>{row.course.status.replace("_", " ")}</Badge></td>
                      <td className="px-3 py-3 text-right"><Badge variant={row.hasOutcomes ? "success" : "warning"}>{row.course.learning_outcomes?.length ?? 0}</Badge></td>
                      <td className="px-3 py-3 text-right tabular-nums">{row.sections} / {row.lessons}</td>
                      <td className="px-3 py-3 text-right tabular-nums">{row.videos}</td>
                      <td className="min-w-[260px] px-3 py-3 text-[#64748B]">{row.recommendations.length ? row.recommendations.join(" ") : <span className="font-medium text-emerald-700">Core indicators present</span>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </InstructorPanel>
        </>
      )}
    </div>
  );
}

export function InstructorTrafficConversionPage() {
  const { instructorDemo } = useDemoPlatformStore();
  const demoMode = isInstructorDemoMode();
  const courses = getDemoInstructorCourses(instructorDemo);
  const totalViews = instructorDemo.traffic.courseViews.reduce((sum, row) => sum + row.views, 0);
  const totalVisits = instructorDemo.traffic.sources.reduce((sum, row) => sum + row.visits, 0);
  const totalEnrollments = instructorDemo.students.filter((student) => student.status !== "cancelled").length;
  const totalWishlists = instructorDemo.traffic.wishlistAdds.reduce((sum, row) => sum + row.count, 0);
  const conversionRate = totalViews ? (totalEnrollments / totalViews) * 100 : 0;
  const maxSource = Math.max(1, ...instructorDemo.traffic.sources.map((row) => row.visits));
  const trafficKpis = [
    { label: "Course Page Views", value: totalViews.toLocaleString(), icon: Eye, detail: "Sample view records across courses" },
    { label: "Unique Visitors", value: instructorDemo.traffic.uniqueVisitors.toLocaleString(), icon: Users, detail: "Sample visitor metric" },
    { label: "Enrollment Conversion", value: `${conversionRate.toFixed(2)}%`, icon: MousePointer2, detail: "Enrollments divided by course page views" },
    { label: "Wishlist Activity", value: totalWishlists.toLocaleString(), icon: Bookmark, detail: "Wishlist additions by course" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Performance" title="Traffic and Conversion" description="Explore sample course page views, traffic sources, wishlist activity, and enrollment conversion." />
      <InstructorSecondaryNavigation section="performance" />
      {!demoMode ? <DemoOnlyMessage feature="Traffic analytics" /> : (
        <>
          <DemoDataNotice />
          <InstructorKpiGrid items={trafficKpis} />
          <div className="grid gap-4 xl:grid-cols-2">
            <InstructorPanel title="Traffic sources" description="Sample visits grouped by referral source.">
              <div className="space-y-4">
                {instructorDemo.traffic.sources.map((source) => (
                  <div key={source.source}>
                    <div className="mb-1 flex justify-between text-xs"><span className="font-medium text-[#334155]">{source.source}</span><span className="tabular-nums text-[#64748B]">{source.visits.toLocaleString()}</span></div>
                    <div className="h-2.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-gradient-to-r from-[#6D28D9] to-[#A78BFA]" style={{ width: `${(source.visits / maxSource) * 100}%` }} /></div>
                  </div>
                ))}
              </div>
            </InstructorPanel>
            <InstructorPanel title="Course traffic and conversion" description={`${totalVisits.toLocaleString()} sample visits grouped across traffic sources.`}>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-left text-xs">
                  <thead className="bg-[#FAF9FC] text-[10px] uppercase tracking-wide text-[#64748B]"><tr><th className="px-3 py-3 font-semibold">Course</th><th className="px-3 py-3 text-right font-semibold">Views</th><th className="px-3 py-3 text-right font-semibold">Enrollments</th><th className="px-3 py-3 text-right font-semibold">Conversion</th><th className="px-3 py-3 text-right font-semibold">Wishlists</th></tr></thead>
                  <tbody className="divide-y divide-[#F1F5F9]">
                    {courses.map((course) => {
                      const views = instructorDemo.traffic.courseViews.find((row) => row.courseId === course.id)?.views ?? 0;
                      const enrollments = instructorDemo.students.filter((student) => student.course === course.id && student.status !== "cancelled").length;
                      const wishlists = instructorDemo.traffic.wishlistAdds.find((row) => row.courseId === course.id)?.count ?? 0;
                      return <tr key={course.id} className="hover:bg-[#FAF9FC]"><td className="max-w-56 truncate px-3 py-3 font-medium">{course.title}</td><td className="px-3 py-3 text-right tabular-nums">{views.toLocaleString()}</td><td className="px-3 py-3 text-right tabular-nums">{enrollments}</td><td className="px-3 py-3 text-right tabular-nums">{views ? `${((enrollments / views) * 100).toFixed(2)}%` : "—"}</td><td className="px-3 py-3 text-right tabular-nums">{wishlists}</td></tr>;
                    })}
                  </tbody>
                </table>
              </div>
            </InstructorPanel>
          </div>
        </>
      )}
    </div>
  );
}
