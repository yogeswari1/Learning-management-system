import { useEffect, useState } from "react";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Clock,
  Code2,
  PlayCircle,
  Star,
  User,
} from "lucide-react";
import { Link, useParams } from "react-router-dom";

import { CourseThumbnail } from "@/components/shared/CourseThumbnail";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  getDemoBusinessCatalogCourses,
  type BusinessCatalogCourse,
} from "@/data/businessPortalData";
import { fetchCourseById } from "@/lib/courses-api";
import { cn } from "@/lib/utils";

export function BusinessPublicCourseDetailPage() {
  const { courseId = "" } = useParams<{ courseId: string }>();
  const [course, setCourse] = useState<BusinessCatalogCourse | null>(() => {
    return (
      getDemoBusinessCatalogCourses().find((c) => c.id === courseId) ?? null
    );
  });

  useEffect(() => {
    if (!courseId) return;
    let active = true;
    fetchCourseById(courseId)
      .then((live) => {
        if (!active) return;
        const mins = live.duration_minutes ?? 180;
        setCourse({
          id: live.id,
          title: live.title,
          description: live.description,
          category: live.category || "Professional Development",
          level: "Intermediate",
          durationMinutes: mins,
          durationLabel: `${Math.max(1, Math.round(mins / 60))}h 00m`,
          instructorName: live.instructor_name ?? "HRX Faculty",
          rating: live.rating ?? null,
          thumbnailUrl: live.thumbnail_url,
          tag: "Featured",
          isDemo: false,
        });
      })
      .catch(() => {
        // Keep demo fallback if matched
      });
    return () => {
      active = false;
    };
  }, [courseId]);

  if (!course) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="text-xl font-bold text-[#171717]">Course not found</h1>
        <p className="mt-2 text-sm text-[#64748B]">
          The requested business course could not be found.
        </p>
        <Link
          to="/business/courses"
          className={cn(buttonVariants({ size: "sm" }), "mt-4")}
        >
          Back to Business Catalogue
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-[#F8FAFC] text-[#171717]">
      {/* Dark Course Header */}
      <section className="border-b border-[#E2E8F0] bg-[#171717] py-12 text-white">
        <div className="mx-auto grid max-w-[1440px] items-center gap-8 px-4 sm:px-6 lg:grid-cols-12 lg:px-8">
          <div className="space-y-4 lg:col-span-7">
            <Link
              to="/business/courses"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C4B5FD] hover:text-white"
            >
              <ArrowLeft className="size-3.5" />
              <span>Back to Business Catalogue</span>
            </Link>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="brand" className="bg-[#6D28D9] text-white border-none">
                {course.category}
              </Badge>
              <Badge variant={course.isDemo ? "secondary" : "success"}>
                {course.isDemo ? "Demo Catalog" : "Published Course"}
              </Badge>
              <span className="text-xs text-slate-300">{course.level}</span>
            </div>
            <h1 className="text-2xl font-extrabold tracking-tight sm:text-4xl">
              {course.title}
            </h1>
            <p className="text-sm leading-relaxed text-slate-300">
              {course.description}
            </p>
            <div className="flex flex-wrap items-center gap-5 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <User className="size-4 text-[#A78BFA]" />
                {course.instructorName}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock className="size-4 text-[#A78BFA]" />
                {course.durationLabel}
              </span>
              {course.rating !== null && (
                <span className="inline-flex items-center gap-1 font-bold text-amber-400">
                  <Star className="size-4 fill-amber-400" />
                  {course.rating.toFixed(1)} rating
                </span>
              )}
            </div>
          </div>

          <div className="lg:col-span-5">
            <Card className="overflow-hidden border-slate-800 bg-white text-[#171717] py-0">
              <CourseThumbnail
                src={course.thumbnailUrl}
                alt={course.title}
                className="aspect-video w-full"
              />
              <CardContent className="space-y-3 p-5">
                <Link
                  to={`/learn/courses/${encodeURIComponent(course.id)}/play`}
                  className={cn(buttonVariants({ size: "sm" }), "w-full")}
                >
                  <PlayCircle className="size-4" />
                  <span>Open in Course Player</span>
                </Link>
                <Link
                  to="/business/dashboard/courses"
                  className={cn(
                    buttonVariants({ variant: "outline", size: "sm" }),
                    "w-full"
                  )}
                >
                  <Building2 className="size-4" />
                  <span>Assign to Team in Workspace</span>
                </Link>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Course Details & Enterprise Benefits */}
      <section className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="border-[#E2E8F0] bg-white lg:col-span-8">
            <CardHeader>
              <CardTitle className="text-lg">What your team will learn</CardTitle>
              <CardDescription>
                Structured enterprise curriculum integrated with HRX Course Player, quizzes, and coding labs.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {[
                `Core foundations & production patterns in ${course.category}`,
                "Hands-on guided practice inside the HRX Course Player",
                "Interactive assessments and knowledge checks",
                "Department & team progress tracking for Organization Admins",
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-start gap-2 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                >
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-[#6D28D9]" />
                  <span>{item}</span>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card className="border-[#E2E8F0] bg-white lg:col-span-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Code2 className="size-4 text-[#6D28D9]" />
                <span>Enterprise Ready</span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs text-[#64748B]">
              <p>
                Assign this course to individual employees or entire teams, include it inside a custom Learning Path, and monitor completion in Business Analytics.
              </p>
              <a
                href="/business#request-demo"
                className={cn(
                  buttonVariants({ variant: "outline", size: "xs" }),
                  "w-full"
                )}
              >
                Request Business Demo
              </a>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
