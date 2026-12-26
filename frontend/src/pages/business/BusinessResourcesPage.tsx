import { useMemo, useState } from "react";
import { ArrowLeft, BookOpen, Clock, Search } from "lucide-react";
import { Link, useParams, useSearchParams } from "react-router-dom";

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
import { Select } from "@/components/ui/select";
import { BUSINESS_RESOURCES } from "@/data/businessPortalData";
import { cn } from "@/lib/utils";

const RESOURCE_TYPES = [
  "all",
  "Article",
  "Guide",
  "Report",
  "Case Study",
  "Success Story",
  "Webinar",
] as const;

export function BusinessResourcesPage() {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState<string>(
    searchParams.get("type") ?? "all"
  );
  const [categoryFilter, setCategoryFilter] = useState("all");

  const activeArticle = slug
    ? BUSINESS_RESOURCES.find((r) => r.slug === slug)
    : null;

  const categories = useMemo(
    () => Array.from(new Set(BUSINESS_RESOURCES.map((r) => r.category))),
    []
  );

  const filteredResources = useMemo(() => {
    return BUSINESS_RESOURCES.filter((item) => {
      if (typeFilter !== "all" && item.type !== typeFilter) return false;
      if (categoryFilter !== "all" && item.category !== categoryFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.trim().toLowerCase();
        return (
          item.title.toLowerCase().includes(q) ||
          item.summary.toLowerCase().includes(q) ||
          item.category.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [categoryFilter, search, typeFilter]);

  if (activeArticle) {
    return (
      <div className="mx-auto max-w-4xl space-y-6 px-4 py-12 sm:px-6 lg:px-8">
        <Link
          to="/business/resources"
          className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
        >
          <ArrowLeft className="size-4" />
          <span>Back to Resource Library</span>
        </Link>

        <Card className="border-[#E2E8F0] bg-white">
          <CardHeader className="space-y-3 border-b border-[#E2E8F0]">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand">{activeArticle.type}</Badge>
              <Badge variant="secondary">{activeArticle.category}</Badge>
              <span className="inline-flex items-center gap-1 text-xs text-[#64748B]">
                <Clock className="size-3.5" />
                {activeArticle.readTime} · {activeArticle.publishedAt}
              </span>
            </div>
            <CardTitle className="text-2xl font-extrabold text-[#171717]">
              {activeArticle.title}
            </CardTitle>
            <CardDescription className="text-sm text-[#334155]">
              {activeArticle.summary}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 py-6 text-sm leading-relaxed text-[#334155]">
            {activeArticle.content.map((para, idx) => (
              <p key={idx}>{para}</p>
            ))}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 rounded-lg border border-[#DDD6FE] bg-[#F5F3FF]/60 p-4">
              <div>
                <p className="text-sm font-bold text-[#171717]">
                  Ready to launch this in your organization?
                </p>
                <p className="text-xs text-[#64748B]">
                  Explore our Business Course Catalogue or request a personalized demo.
                </p>
              </div>
              <div className="flex gap-2">
                <Link
                  to="/business/courses"
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
                >
                  Explore Courses
                </Link>
                <a
                  href="/business#request-demo"
                  className={cn(buttonVariants({ size: "sm" }))}
                >
                  Request a Demo
                </a>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="bg-[#F8FAFC] text-[#171717]">
      <section className="border-b border-[#E2E8F0] bg-[#171717] py-14 text-white">
        <div className="mx-auto max-w-[1440px] px-4 sm:px-6 lg:px-8">
          <Badge variant="brand" className="bg-[#6D28D9] text-white border-none">
            HRX Business · Resource Library
          </Badge>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">
            Articles, Guides, Research & Customer Stories
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-300">
            Practical L&D playbooks, benchmark reports, case studies, and on-demand webinars for enterprise learning leaders.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-[1440px] space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        {/* Search & Filter Toolbar */}
        <Card className="border-[#E2E8F0] bg-white">
          <CardContent className="grid gap-3 p-4 sm:grid-cols-4">
            <div className="relative sm:col-span-2">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search articles, guides, case studies..."
                className="pl-9"
              />
            </div>
            <Select
              aria-label="Filter by resource type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
            >
              {RESOURCE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {t === "all" ? "All Resource Types" : t}
                </option>
              ))}
            </Select>
            <Select
              aria-label="Filter by topic"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
            >
              <option value="all">All Topics</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </Select>
          </CardContent>
        </Card>

        {filteredResources.length === 0 ? (
          <Card className="border-[#E2E8F0] bg-white p-8 text-center text-sm text-[#64748B]">
            No resources match your search criteria.{" "}
            <Button
              type="button"
              variant="link"
              size="sm"
              onClick={() => {
                setSearch("");
                setTypeFilter("all");
                setCategoryFilter("all");
              }}
            >
              Reset filters
            </Button>
          </Card>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filteredResources.map((item) => (
              <Card
                key={item.slug}
                className="flex flex-col justify-between border-[#E2E8F0] bg-white"
              >
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <Badge variant="brand">{item.type}</Badge>
                    <span className="text-xs text-[#64748B]">{item.readTime}</span>
                  </div>
                  <CardTitle className="mt-2 text-base">{item.title}</CardTitle>
                  <CardDescription className="text-xs font-medium text-[#6D28D9]">
                    {item.category} · {item.publishedAt}
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <p className="text-xs leading-relaxed text-[#64748B]">
                    {item.summary}
                  </p>
                  <Link
                    to={`/business/resources/${item.slug}`}
                    className={cn(
                      buttonVariants({ variant: "outline", size: "xs" })
                    )}
                  >
                    <BookOpen className="size-3.5" />
                    <span>Read {item.type}</span>
                  </Link>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
