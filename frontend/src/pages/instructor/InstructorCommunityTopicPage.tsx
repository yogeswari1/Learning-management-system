import { useState, type FormEvent } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, ChevronRight, MessageSquare, Plus, Search, Users } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

interface CommunityPost {
  id: string;
  title: string;
  author: string;
  role: string;
  date: string;
  replies: number;
  status: "Answered" | "Open";
  excerpt: string;
}

const DEFAULT_POSTS: CommunityPost[] = [
  {
    id: "p1",
    title: "Best microphone placement for untreated home offices",
    author: "Aarav Sharma",
    role: "Published Instructor",
    date: "2 days ago",
    replies: 14,
    status: "Answered",
    excerpt: "Keeping a dynamic mic 6 inches away at a 30-degree angle cut my room echo in half.",
  },
  {
    id: "p2",
    title: "How to structure coding exercises for higher completion rates",
    author: "Priya Nair",
    role: "Published Instructor",
    date: "4 days ago",
    replies: 9,
    status: "Answered",
    excerpt: "Short 5-minute checkpoints after every two lectures boosted my Section 3 completion by 18%.",
  },
  {
    id: "p3",
    title: "Sharing my first-week launch checklist for new courses",
    author: "Rohan Verma",
    role: "Studio U Member",
    date: "1 week ago",
    replies: 6,
    status: "Open",
    excerpt: "Here is the exact pre-launch announcement and Q&A response cadence I used.",
  },
];

export function InstructorCommunityTopicPage() {
  const { slug = "general-discussion" } = useParams();
  const navigate = useNavigate();
  const title = slug
    .split("-")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");

  const [posts, setPosts] = useState<CommunityPost[]>(DEFAULT_POSTS);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"All" | "Answered" | "Open">("All");
  const [newTitle, setNewTitle] = useState("");
  const [newBody, setNewBody] = useState("");

  const filtered = posts.filter((p) => {
    if (filter !== "All" && p.status !== filter) return false;
    const q = search.trim().toLowerCase();
    return !q || p.title.toLowerCase().includes(q) || p.excerpt.toLowerCase().includes(q);
  });

  function handleCreatePost(e: FormEvent) {
    e.preventDefault();
    if (!newTitle.trim() || !newBody.trim()) return;
    setPosts((prev) => [
      {
        id: `p-${Date.now()}`,
        title: newTitle.trim(),
        author: "HRX Demo Learner",
        role: "Instructor",
        date: "Just now",
        replies: 0,
        status: "Open",
        excerpt: newBody.trim(),
      },
      ...prev,
    ]);
    setNewTitle("");
    setNewBody("");
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div className="flex items-center gap-2 text-xs text-[#64748B]">
          <Link to="/instructor/resources/community" className="font-medium text-[#6D28D9] hover:underline">
            Instructor Community
          </Link>
          <ChevronRight className="size-3.5" />
          <span className="font-semibold text-[#171717]">{title}</span>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => navigate(-1)}>
          <ArrowLeft className="mr-1.5 size-3.5" />
          Back
        </Button>
      </div>

      <section className="rounded-2xl bg-gradient-to-r from-[#2B244D] via-[#3B2173] to-[#6D28D9] p-7 text-white shadow-md">
        <Badge className="mb-2 bg-white/15 text-white">Instructor Community</Badge>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-1.5 text-sm text-white/85">
          Discuss {title.toLowerCase()} with fellow HRX LMS instructors, share playbooks, and ask questions.
        </p>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search discussions..."
            className="pl-9"
          />
        </div>
        <div className="flex gap-2">
          {(["All", "Answered", "Open"] as const).map((status) => (
            <Button
              key={status}
              type="button"
              size="sm"
              variant={filter === status ? "default" : "outline"}
              className={filter === status ? "bg-[#6D28D9] text-white" : ""}
              onClick={() => setFilter(status)}
            >
              {status}
            </Button>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.6fr)]">
        <div className="space-y-3">
          {filtered.map((post) => (
            <Card key={post.id} className="border-[#E8E4F3] shadow-sm">
              <CardContent className="space-y-2 p-4">
                <div className="flex items-start justify-between gap-2">
                  <h2 className="text-sm font-bold text-[#171717]">{post.title}</h2>
                  <Badge variant={post.status === "Answered" ? "success" : "secondary"}>
                    {post.status}
                  </Badge>
                </div>
                <p className="text-xs text-[#475569]">{post.excerpt}</p>
                <div className="flex items-center gap-4 pt-1 text-[11px] text-[#64748B]">
                  <span className="inline-flex items-center gap-1">
                    <Users className="size-3.5" />
                    {post.author} · {post.role}
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <MessageSquare className="size-3.5" />
                    {post.replies} replies
                  </span>
                  <span>{post.date}</span>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>

        <Card className="h-fit border-[#E8E4F3] shadow-sm">
          <CardHeader>
            <CardTitle className="text-base">Start a Discussion</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreatePost} className="space-y-3">
              <Input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Discussion title"
                required
              />
              <textarea
                value={newBody}
                onChange={(e) => setNewBody(e.target.value)}
                placeholder="Share your question or insight..."
                rows={4}
                required
                className="w-full rounded-md border border-[#E2E8F0] px-3 py-2 text-sm"
              />
              <Button type="submit" className="w-full bg-[#6D28D9] text-white hover:bg-[#5B21B6]">
                <Plus className="mr-1.5 size-4" />
                Post Discussion
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
