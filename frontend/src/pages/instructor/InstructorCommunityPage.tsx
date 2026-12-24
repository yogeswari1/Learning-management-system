import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  Bell,
  Calendar,
  HelpCircle,
  Mail,
  Megaphone,
  MessageSquare,
  Search,
  ThumbsUp,
  Users,
  Wifi,
  X,
} from "lucide-react";
import { Link, useNavigate } from "react-router-dom";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useAuth } from "@/context/useAuth";

type CommunityCategory =
  | "All"
  | "Announcements"
  | "Studio U"
  | "General Discussion"
  | "Course Creation"
  | "Marketing"
  | "Course Management"
  | "Stories and Milestones"
  | "User Groups"
  | "Webinars";

interface CommunityPost {
  id: string;
  title: string;
  body: string;
  author: string;
  category: Exclude<CommunityCategory, "All">;
  createdAt: string;
  likes: number;
  likedByMe: boolean;
  replies: Array<{ id: string; author: string; text: string; createdAt: string }>;
}

const ANNOUNCEMENTS_ITEMS: Array<{
  label: string;
  category: Exclude<CommunityCategory, "All">;
}> = [
  { label: "Community News", category: "Announcements" },
  { label: "Community Resources", category: "Announcements" },
  { label: "Events", category: "Webinars" },
];

const STUDIO_U_ITEMS: Array<{
  label: string;
  category: Exclude<CommunityCategory, "All">;
}> = [
  { label: "Introductions", category: "Studio U" },
  { label: "First-time Course Creation", category: "Course Creation" },
  { label: "Audio & Video Solutions", category: "Studio U" },
  { label: "Stories & Inspiration", category: "Stories and Milestones" },
];

const USER_GROUPS_ITEMS: Array<{
  label: string;
  category: Exclude<CommunityCategory, "All">;
}> = [
  { label: "In-course Labs Instructors", category: "User Groups" },
  { label: "Subs Club", category: "User Groups" },
  { label: "Subs Club Ideas Board", category: "General Discussion" },
];

const PUBLISHED_CLUB_ITEMS: Array<Exclude<CommunityCategory, "All">> = [
  "General Discussion",
  "Course Creation",
  "Marketing",
  "Course Management",
  "Stories and Milestones",
];

const INITIAL_POSTS: CommunityPost[] = [
  {
    id: "post-1",
    title: "Welcome to the HRX LMS Instructor Community",
    body: "Read the latest news and announcements from HRX LMS, and share your course creation milestones with fellow instructors.",
    author: "HRX LMS Community Team",
    category: "Announcements",
    createdAt: "2 hours ago",
    likes: 24,
    likedByMe: false,
    replies: [
      {
        id: "rep-1",
        author: "Ananya Verma",
        text: "Excited to connect with other Python and React instructors here!",
        createdAt: "1 hour ago",
      },
    ],
  },
  {
    id: "post-2",
    title: "How I structured my first 10-hour Full Stack course",
    body: "Breaking each module into 8-minute focused lessons with a practical quiz at the end boosted my learner completion rate.",
    author: "Rohan Deshmukh",
    category: "Course Creation",
    createdAt: "5 hours ago",
    likes: 18,
    likedByMe: false,
    replies: [],
  },
  {
    id: "post-3",
    title: "Using Market Insights keywords to improve course discovery",
    body: "Checking top search keywords in HRX LMS Market Insights helped me refine my course subtitle and double weekly enrollments.",
    author: "Priya Nair",
    category: "Marketing",
    createdAt: "1 day ago",
    likes: 15,
    likedByMe: false,
    replies: [],
  },
  {
    id: "post-4",
    title: "Studio U: Tips for passing Test Video on your first try",
    body: "Record a 2-minute sample in a quiet room with soft front lighting and check your microphone levels before filming the full course.",
    author: "HRX Studio Team",
    category: "Studio U",
    createdAt: "2 days ago",
    likes: 31,
    likedByMe: false,
    replies: [],
  },
];

export function InstructorCommunityPage() {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [posts, setPosts] = useState<CommunityPost[]>(INITIAL_POSTS);
  const [activeCategory, setActiveCategory] = useState<CommunityCategory>("All");
  const [activeTopNav, setActiveTopNav] = useState<
    "Announcements" | "Studio U" | "Published Instructor Club" | "User Groups" | "Webinars" | null
  >(null);
  const [activeSubItem, setActiveSubItem] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [language, setLanguage] = useState("English (en)");
  const [selectedPostId, setSelectedPostId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");
  const [newCategory, setNewCategory] =
    useState<Exclude<CommunityCategory, "All">>("General Discussion");
  const [composerOpen, setComposerOpen] = useState(false);
  const clubRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onClickOutside = (e: MouseEvent) => {
      if (clubRef.current && !clubRef.current.contains(e.target as Node)) {
      }
    };
    const onKeyDown = (_e: KeyboardEvent) => {
    };
    document.addEventListener("mousedown", onClickOutside);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onClickOutside);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((post) => {
      const matchesCategory =
        activeCategory === "All" || post.category === activeCategory;
      const matchesQuery =
        !q ||
        post.title.toLowerCase().includes(q) ||
        post.body.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q) ||
        post.author.toLowerCase().includes(q);
      return matchesCategory && matchesQuery;
    });
  }, [activeCategory, posts, searchQuery]);

  const selectedPost = useMemo(
    () => posts.find((p) => p.id === selectedPostId) ?? null,
    [posts, selectedPostId]
  );

  const rawName = user?.full_name?.trim() || "Instructor";
  const displayName = rawName.startsWith("HRX ")
    ? rawName.slice(4).trim() || rawName
    : rawName;
  const totalComments = posts.reduce((sum, p) => sum + p.replies.length, 0);

  const handleToggleLike = (id: string) => {
    setPosts((prev) =>
      prev.map((p) =>
        p.id === id
          ? {
              ...p,
              likedByMe: !p.likedByMe,
              likes: p.likedByMe ? p.likes - 1 : p.likes + 1,
            }
          : p
      )
    );
  };

  const handleCreatePost = (e: FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    const created: CommunityPost = {
      id: `post-${Date.now()}`,
      title: newTitle.trim(),
      body: newBody.trim(),
      author: user?.full_name || "HRX Instructor",
      category: newCategory,
      createdAt: "Just now",
      likes: 0,
      likedByMe: false,
      replies: [],
    };
    setPosts((prev) => [created, ...prev]);
    setNewTitle("");
    setNewBody("");
    setComposerOpen(false);
    setActiveCategory("All");
  };

  const handleAddReply = (e: FormEvent) => {
    e.preventDefault();
    if (!selectedPost || !replyText.trim()) return;
    const reply = {
      id: `rep-${Date.now()}`,
      author: user?.full_name || "HRX Instructor",
      text: replyText.trim(),
      createdAt: "Just now",
    };
    setPosts((prev) =>
      prev.map((p) =>
        p.id === selectedPost.id ? { ...p, replies: [...p.replies, reply] } : p
      )
    );
    setReplyText("");
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#171717]">
      {/* Top Navigation Bar */}
      <header className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-8">
          <div className="flex items-center gap-6">
            <Link
              to="/instructor"
              className="inline-flex items-center gap-2 font-extrabold tracking-tight text-[#171717]"
            >
              <span className="flex size-7 items-center justify-center rounded-md bg-[#6D28D9] text-xs font-bold text-white">
                H
              </span>
              <span className="text-base">HRX LMS</span>
            </Link>

            <nav
              aria-label="Instructor Community Navigation"
              className="hidden items-center gap-6 lg:flex"
            >
              <button
                type="button"
                onClick={() => {
                  setActiveTopNav("Announcements");
                  setActiveSubItem(null);
                  setActiveCategory("Announcements");
                }}
                className={`px-2 py-1 text-xs font-medium transition-colors ${
                  activeTopNav === "Announcements"
                    ? "border-b-2 border-[#6D28D9] bg-[#F5F3FF] text-[#6D28D9]"
                    : "text-[#334155] hover:text-[#6D28D9]"
                }`}
              >
                Announcements
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTopNav("Studio U");
                  setActiveSubItem("Introductions");
                  setActiveCategory("Studio U");
                }}
                className={`px-2 py-1 text-xs font-medium transition-colors ${
                  activeTopNav === "Studio U"
                    ? "border-b-2 border-[#6D28D9] bg-[#F5F3FF] text-[#6D28D9]"
                    : "text-[#334155] hover:text-[#6D28D9]"
                }`}
              >
                Studio U
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTopNav("Published Instructor Club");
                  setActiveSubItem("General Discussion");
                  setActiveCategory("General Discussion");
                }}
                className={`px-2 py-1 text-xs font-medium transition-colors ${
                  activeTopNav === "Published Instructor Club"
                    ? "border-b-2 border-[#6D28D9] bg-[#F5F3FF] text-[#6D28D9]"
                    : "text-[#334155] hover:text-[#6D28D9]"
                }`}
              >
                Published Instructor Club
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTopNav("User Groups");
                  setActiveSubItem(null);
                  setActiveCategory("User Groups");
                }}
                className={`px-2 py-1 text-xs font-medium transition-colors ${
                  activeTopNav === "User Groups"
                    ? "border-b-2 border-[#6D28D9] bg-[#F5F3FF] text-[#6D28D9]"
                    : "text-[#334155] hover:text-[#6D28D9]"
                }`}
              >
                User Groups
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTopNav("Webinars");
                  setActiveSubItem(null);
                  setActiveCategory("Webinars");
                }}
                className={`px-2 py-1 text-xs font-medium transition-colors ${
                  activeTopNav === "Webinars"
                    ? "border-b-2 border-[#6D28D9] bg-[#F5F3FF] text-[#6D28D9]"
                    : "text-[#334155] hover:text-[#6D28D9]"
                }`}
              >
                Webinars
              </button>
              <Link
                to="/instructor/resources/help"
                className="px-2 py-1 text-xs font-medium text-[#334155] hover:text-[#6D28D9]"
              >
                Support
              </Link>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <select
              aria-label="Community language"
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              className="hidden rounded-md border border-[#E2E8F0] bg-white px-2 py-1 text-xs text-[#334155] sm:block"
            >
              <option value="English (en)">English (en)</option>
              <option value="Spanish (es)">Spanish (es)</option>
            </select>
            <Link
              to="/instructor/announcements"
              aria-label="Community notifications"
              className="text-[#334155] hover:text-[#6D28D9]"
            >
              <Bell className="size-4" />
            </Link>
            <Link
              to="/instructor/messages"
              aria-label="Instructor messages"
              className="text-[#334155] hover:text-[#6D28D9]"
            >
              <Mail className="size-4" />
            </Link>
            <Link
              to="/instructor/resources"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6D28D9] hover:text-[#5B21B6]"
            >
              <ArrowLeft className="size-3.5" />
              <span>Resources</span>
            </Link>
          </div>
        </div>

        {/* Vertical Secondary Navigation Dropdown */}
        {(activeTopNav === "Announcements" ||
          activeTopNav === "Studio U" ||
          activeTopNav === "Published Instructor Club" ||
          activeTopNav === "User Groups") && (
          <div className="border-t border-[#E2E8F0] bg-[#F8FAFC]">
            <nav
              aria-label="Secondary Community Navigation"
              className="mx-auto flex max-w-[1440px] flex-col items-start gap-2 px-4 py-3 sm:px-8"
            >
              {(activeTopNav === "Announcements"
                ? ANNOUNCEMENTS_ITEMS
                : activeTopNav === "Studio U"
                  ? STUDIO_U_ITEMS
                  : activeTopNav === "User Groups"
                    ? USER_GROUPS_ITEMS
                    : PUBLISHED_CLUB_ITEMS.map((label) => ({
                        label,
                        category: label,
                      }))
              ).map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => {
                    const slug = item.label
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/(^-|-$)/g, "");
                    navigate(`/instructor/resources/community/topic/${slug}`);
                  }}
                  className={`text-xs transition-colors ${
                    activeSubItem === item.label
                      ? "font-semibold text-[#6D28D9]"
                      : "font-normal text-[#334155] hover:text-[#6D28D9]"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </nav>
          </div>
        )}
      </header>

      {/* Violet Hero Banner */}
      <section className="bg-gradient-to-r from-[#8B5CF6] to-[#6D28D9] text-white">
        <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
          <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">
            Hi {displayName}!
          </h1>
          <p className="mt-2 text-sm text-white/90">
            Connect with like-minded instructors on HRX LMS to change lives
            through learning
          </p>

          <form
            onSubmit={(e) => e.preventDefault()}
            className="mt-6 flex max-w-xl items-center overflow-hidden rounded-sm bg-white shadow-md"
          >
            <div className="flex flex-1 items-center px-3">
              <Search className="mr-2 size-4 text-[#64748B]" />
              <input
                type="text"
                aria-label="Search community discussions"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search"
                className="w-full py-2.5 text-sm text-[#171717] outline-none placeholder:text-[#64748B]"
              />
              {searchQuery && (
                <button
                  type="button"
                  aria-label="Clear community search"
                  onClick={() => setSearchQuery("")}
                  className="text-[#64748B] hover:text-[#171717]"
                >
                  <X className="size-4" />
                </button>
              )}
            </div>
            <button
              type="submit"
              className="bg-[#6D28D9] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#5B21B6]"
            >
              Search
            </button>
          </form>
        </div>
      </section>

      {/* Community Stats Bar */}
      <div className="border-b border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-4 py-3 text-xs text-[#475569] sm:px-6">
          <span className="inline-flex items-center gap-1.5">
            <Users className="size-3.5 text-[#6D28D9]" />
            <strong>1,240</strong> Members
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MessageSquare className="size-3.5 text-[#6D28D9]" />
            <strong>{posts.length}</strong> Posts
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Wifi className="size-3.5 text-[#16A36A]" />
            <strong>38</strong> Online Users
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MessageSquare className="size-3.5 text-[#6D28D9]" />
            <strong>{posts.length}</strong> Discussions
          </span>
          <span className="inline-flex items-center gap-1.5">
            <MessageSquare className="size-3.5 text-[#6D28D9]" />
            <strong>{totalComments}</strong> Comments
          </span>
          <span className="inline-flex items-center gap-1.5">
            <HelpCircle className="size-3.5 text-[#6D28D9]" />
            <strong>{posts.filter((p) => p.category !== "Announcements").length}</strong>{" "}
            Questions
          </span>
        </div>
      </div>

      {/* Main Content: Category Cards + Discussions */}
      <main className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6">
        {/* Top 2 Feature Cards matching screenshot */}
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <button
            type="button"
            onClick={() => setActiveCategory("Announcements")}
            className="flex flex-col items-center rounded-lg border border-[#E2E8F0] bg-white p-6 text-center shadow-2xs transition-colors hover:border-[#6D28D9]"
          >
            <div className="flex h-16 w-48 items-center justify-center rounded-md bg-[#6D28D9] text-white">
              <Megaphone className="size-7" />
            </div>
            <h2 className="mt-4 text-base font-bold text-[#171717]">
              Announcements
            </h2>
            <p className="mt-1.5 text-xs text-[#475569]">
              Read the latest news and announcements from HRX LMS, and learn how
              to use the Instructor Community.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveCategory("Studio U")}
            className="flex flex-col items-center rounded-lg border border-[#E2E8F0] bg-white p-6 text-center shadow-2xs transition-colors hover:border-[#6D28D9]"
          >
            <div className="flex h-16 w-48 items-center justify-center rounded-md bg-[#7C3AED] text-white">
              <Users className="size-7" />
            </div>
            <h2 className="mt-4 text-base font-bold text-[#171717]">Studio U</h2>
            <p className="mt-1.5 text-xs text-[#475569]">
              Studio U is a space for aspiring HRX LMS instructors to encourage
              one another and learn from published instructors.
            </p>
          </button>
        </div>

        {/* Discussions Header + Ask Question */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-[#171717]">
              Community Discussions
            </h2>
            <Badge variant="outline">{activeCategory}</Badge>
            {activeCategory !== "All" && (
              <button
                type="button"
                onClick={() => setActiveCategory("All")}
                className="text-xs font-semibold text-[#6D28D9] hover:underline"
              >
                Show All
              </button>
            )}
          </div>
          <Button
            type="button"
            size="sm"
            className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
            onClick={() => setComposerOpen((o) => !o)}
          >
            {composerOpen ? "Close" : "Ask a Question"}
          </Button>
        </div>

        {composerOpen && (
          <Card className="border-[#E2E8F0] bg-white">
            <CardHeader>
              <CardTitle className="text-base font-bold">
                Start a New Discussion
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleCreatePost} className="space-y-3">
                <Input
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="Discussion title..."
                />
                <select
                  aria-label="Discussion category"
                  value={newCategory}
                  onChange={(e) =>
                    setNewCategory(
                      e.target.value as Exclude<CommunityCategory, "All">
                    )
                  }
                  className="h-10 w-full rounded-md border border-[#E2E8F0] bg-white px-3 text-sm"
                >
                  {PUBLISHED_CLUB_ITEMS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                  <option value="Studio U">Studio U</option>
                  <option value="Announcements">Announcements</option>
                </select>
                <Textarea
                  value={newBody}
                  onChange={(e) => setNewBody(e.target.value)}
                  placeholder="Share your question, teaching tip, or experience..."
                  rows={3}
                />
                <Button
                  type="submit"
                  className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                >
                  Post Discussion
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* Discussion List */}
        {filteredPosts.length === 0 ? (
          <Card className="border-[#E2E8F0] bg-white p-8 text-center">
            <p className="text-sm font-medium text-[#171717]">
              No matching discussions found.
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Try a different search term or reset the category filter.
            </p>
          </Card>
        ) : (
          <div className="space-y-4">
            {filteredPosts.map((post) => (
              <Card key={post.id} className="border-[#E2E8F0] bg-white">
                <CardContent className="space-y-3 p-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="outline">{post.category}</Badge>
                    <span className="text-xs text-[#64748B]">
                      {post.author} · {post.createdAt}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setSelectedPostId((id) =>
                        id === post.id ? null : post.id
                      )
                    }
                    className="text-left text-base font-bold text-[#171717] hover:text-[#6D28D9]"
                  >
                    {post.title}
                  </button>
                  <p className="text-sm text-[#475569]">{post.body}</p>
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => handleToggleLike(post.id)}
                    >
                      <ThumbsUp className="mr-1.5 size-3.5 text-[#6D28D9]" />
                      <span>Helpful ({post.likes})</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        setSelectedPostId((id) =>
                          id === post.id ? null : post.id
                        )
                      }
                    >
                      <MessageSquare className="mr-1.5 size-3.5 text-[#6D28D9]" />
                      <span>Replies ({post.replies.length})</span>
                    </Button>
                  </div>

                  {selectedPost?.id === post.id && (
                    <div className="mt-4 space-y-3 border-t border-[#E2E8F0] pt-4">
                      {post.replies.map((rep) => (
                        <div
                          key={rep.id}
                          className="rounded-md bg-[#F8FAFC] p-3 text-xs"
                        >
                          <p className="font-semibold text-[#171717]">
                            {rep.author} ·{" "}
                            <span className="font-normal text-[#64748B]">
                              {rep.createdAt}
                            </span>
                          </p>
                          <p className="mt-1 text-[#334155]">{rep.text}</p>
                        </div>
                      ))}
                      <form onSubmit={handleAddReply} className="flex gap-2">
                        <Input
                          value={replyText}
                          onChange={(e) => setReplyText(e.target.value)}
                          placeholder="Write a reply..."
                        />
                        <Button
                          type="submit"
                          size="sm"
                          className="bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                        >
                          Reply
                        </Button>
                      </form>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}

        {/* Quick Resource Links */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#E2E8F0] pt-6 text-xs text-[#64748B]">
          <span className="inline-flex items-center gap-1.5">
            <Calendar className="size-3.5 text-[#6D28D9]" />
            HRX LMS Instructor Community Guidelines
          </span>
          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => navigate("/instructor/resources/teaching-center")}
              className="font-semibold text-[#6D28D9] hover:underline"
            >
              Teaching Center
            </button>
            <button
              type="button"
              onClick={() => navigate("/instructor/resources/help")}
              className="font-semibold text-[#6D28D9] hover:underline"
            >
              Help &amp; Support
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}
