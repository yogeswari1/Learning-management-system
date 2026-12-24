import { useEffect, useState, type FormEvent } from "react";
import { MessageSquare, Send } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { authenticatedFetch } from "@/lib/api";

interface CommunityPost {
  id: string;
  title: string;
  course_title: string;
  body: string;
  author_name: string;
  created_at: string;
}

export function EmployeeLearningCommunityPage() {
  const [posts, setPosts] = useState<CommunityPost[]>([]);
  const [title, setTitle] = useState("");
  const [courseTitle, setCourseTitle] = useState("");
  const [body, setBody] = useState("");
  const [posting, setPosting] = useState(false);

  const loadPosts = () => {
    authenticatedFetch("/api/v1/organizations/employee/community/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => d?.results && setPosts(d.results));
  };

  useEffect(() => {
    loadPosts();
  }, []);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setPosting(true);
    try {
      const res = await authenticatedFetch("/api/v1/organizations/employee/community/", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          course_title: courseTitle.trim(),
          body: body.trim(),
        }),
      });
      if (res.ok) {
        setTitle("");
        setCourseTitle("");
        setBody("");
        loadPosts();
      }
    } finally {
      setPosting(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Community"
        description="Collaborate with colleagues, share course takeaways, and ask questions."
        badge="Organization Forum"
      />

      <form
        onSubmit={handleSubmit}
        className="space-y-3 rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="text-sm font-bold text-[#171717] dark:text-white">
          Start a Discussion
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Discussion topic..."
          />
          <Input
            value={courseTitle}
            onChange={(e) => setCourseTitle(e.target.value)}
            placeholder="Related course (optional)"
          />
        </div>
        <textarea
          value={body}
          onChange={(e) => setBody(e.target.value)}
          rows={3}
          placeholder="Share insights or ask a question..."
          className="w-full rounded-xl border border-[#E2E8F0] bg-white p-3 text-xs outline-none focus:border-[#6D28D9] dark:border-slate-700 dark:bg-slate-800"
        />
        <Button type="submit" size="sm" disabled={posting} className="gap-1.5">
          <Send className="size-3.5" />
          Post Discussion
        </Button>
      </form>

      <div className="space-y-3">
        {posts.length === 0 ? (
          <p className="text-xs text-[#64748B]">No discussions yet. Start the first conversation above.</p>
        ) : (
          posts.map((p) => (
            <div
              key={p.id}
              className="rounded-2xl border border-[#E2E8F0] bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <MessageSquare className="size-4 text-[#6D28D9]" />
                  <h3 className="text-sm font-bold text-[#171717] dark:text-white">
                    {p.title}
                  </h3>
                </div>
                {p.course_title && <Badge variant="outline">{p.course_title}</Badge>}
              </div>
              <p className="mt-2 text-xs text-[#334155] dark:text-slate-300">{p.body}</p>
              <p className="mt-2 text-[11px] text-[#64748B]">
                Posted by {p.author_name} on {p.created_at}
              </p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
