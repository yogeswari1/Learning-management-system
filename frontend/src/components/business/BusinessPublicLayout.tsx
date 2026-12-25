import { useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  Building2,
  ChevronDown,
  Menu,
  Sparkles,
  X,
} from "lucide-react";
import { Link, Outlet, useLocation } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { buttonVariants } from "@/components/ui/button";
import {
  AI_TRANSFORMATION_TOPICS,
  HOW_WE_DO_IT_TOPICS,
  WHAT_WE_DO_TOPICS,
} from "@/data/businessPortalData";
import { cn } from "@/lib/utils";

type DropdownKey = "what" | "how" | "ai" | "resources" | null;

const RESOURCE_MENU_ITEMS = [
  { label: "Resource Library", to: "/business/resources" },
  { label: "Articles", to: "/business/resources?type=Article" },
  { label: "Business Learning Guides", to: "/business/resources?type=Guide" },
  { label: "Reports & Research", to: "/business/resources?type=Report" },
  { label: "Case Studies", to: "/business/resources?type=Case%20Study" },
  { label: "Customer Success Stories", to: "/business/resources?type=Success%20Story" },
  { label: "Webinars", to: "/business/resources?type=Webinar" },
  { label: "FAQs", to: "/business#faq" },
];

export function BusinessPublicLayout() {
  const location = useLocation();
  const [openMenu, setOpenMenu] = useState<DropdownKey>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpenMenu(null);
    setMobileOpen(false);
  }, [location.pathname, location.search]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const toggleMenu = (key: DropdownKey) => {
    setOpenMenu((prev) => (prev === key ? null : key));
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#171717]">
      {/* Separate HRX Business Top Utility Strip */}
      <div className="border-b border-slate-800 bg-[#171717] px-4 py-1.5 text-[11px] text-slate-300 sm:px-6 lg:px-8">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4">
          <Link
            to="/welcome"
            className="inline-flex items-center gap-1.5 font-medium text-slate-300 transition-colors hover:text-white"
          >
            <ArrowLeft className="size-3" />
            <span>Back to HRX LMS Marketplace</span>
          </Link>
          <div className="hidden items-center gap-4 sm:flex">
            <Link
              to="/business/courses"
              className="transition-colors hover:text-white"
            >
              Business Course Catalogue
            </Link>
            <Link
              to="/business/dashboard"
              className="inline-flex items-center gap-1 font-semibold text-[#C4B5FD] hover:text-white"
            >
              <Building2 className="size-3" />
              <span>Organization Dashboard</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Dedicated HRX Business Navbar */}
      <header
        ref={navRef}
        className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md"
      >
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-6">
            <Link to="/business" className="shrink-0">
              <BrandLogo subtitle="HRX Business" />
            </Link>

            <nav
              aria-label="HRX Business navigation"
              className="hidden items-center gap-1 lg:flex"
            >
              {/* What We Do */}
              <button
                type="button"
                onClick={() => toggleMenu("what")}
                aria-expanded={openMenu === "what"}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  openMenu === "what"
                    ? "bg-[#F5F3FF] text-[#6D28D9]"
                    : "text-[#171717] hover:text-[#6D28D9]"
                )}
              >
                <span>What We Do</span>
                <ChevronDown className="size-3.5" />
              </button>

              {/* How We Do It */}
              <button
                type="button"
                onClick={() => toggleMenu("how")}
                aria-expanded={openMenu === "how"}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  openMenu === "how"
                    ? "bg-[#F5F3FF] text-[#6D28D9]"
                    : "text-[#171717] hover:text-[#6D28D9]"
                )}
              >
                <span>How We Do It</span>
                <ChevronDown className="size-3.5" />
              </button>

              {/* AI Transformations */}
              <button
                type="button"
                onClick={() => toggleMenu("ai")}
                aria-expanded={openMenu === "ai"}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  openMenu === "ai"
                    ? "bg-[#F5F3FF] text-[#6D28D9]"
                    : "text-[#171717] hover:text-[#6D28D9]"
                )}
              >
                <Sparkles className="size-3.5 text-[#6D28D9]" />
                <span>AI Transformations</span>
                <ChevronDown className="size-3.5" />
              </button>

              {/* Resources */}
              <button
                type="button"
                onClick={() => toggleMenu("resources")}
                aria-expanded={openMenu === "resources"}
                className={cn(
                  "inline-flex items-center gap-1 rounded-md px-3 py-2 text-sm font-medium transition-colors",
                  openMenu === "resources"
                    ? "bg-[#F5F3FF] text-[#6D28D9]"
                    : "text-[#171717] hover:text-[#6D28D9]"
                )}
              >
                <span>Resources</span>
                <ChevronDown className="size-3.5" />
              </button>

              {/* Plans */}
              <Link
                to="/business/plans"
                className="rounded-md px-3 py-2 text-sm font-medium text-[#171717] transition-colors hover:text-[#6D28D9]"
              >
                Plans
              </Link>

              {/* Courses */}
              <Link
                to="/business/courses"
                className="rounded-md px-3 py-2 text-sm font-medium text-[#171717] transition-colors hover:text-[#6D28D9]"
              >
                Courses
              </Link>
            </nav>
          </div>

          <div className="hidden items-center gap-2.5 lg:flex">
            <Link
              to="/business/sign-in"
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              Sign In
            </Link>
            <Link
              to="/business/get-started"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Get Started
            </Link>
            <Link
              to="/business/get-started"
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
            >
              Request a Demo
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "Close business menu" : "Open business menu"}
            className="inline-flex size-9 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#171717] lg:hidden"
          >
            {mobileOpen ? <X className="size-4" /> : <Menu className="size-4" />}
          </button>
        </div>

        {/* Desktop Mega Menu Panels */}
        {openMenu === "what" && (
          <div className="border-t border-[#E2E8F0] bg-white shadow-xl">
            <div className="mx-auto grid max-w-[1440px] gap-4 px-4 py-6 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
              {WHAT_WE_DO_TOPICS.map((item) => (
                <Link
                  key={item.slug}
                  to={`/business/what-we-do/${item.slug}`}
                  className="group rounded-lg border border-transparent p-3 transition-colors hover:border-[#DDD6FE] hover:bg-[#F5F3FF]/60"
                >
                  <p className="text-sm font-bold text-[#171717] group-hover:text-[#6D28D9]">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                    {item.summary}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        )}

        {openMenu === "how" && (
          <div className="border-t border-[#E2E8F0] bg-white shadow-xl">
            <div className="mx-auto grid max-w-[1440px] gap-4 px-4 py-6 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
              {HOW_WE_DO_IT_TOPICS.map((item) => (
                <Link
                  key={item.slug}
                  to={`/business/how-we-do-it/${item.slug}`}
                  className="group rounded-lg border border-transparent p-3 transition-colors hover:border-[#DDD6FE] hover:bg-[#F5F3FF]/60"
                >
                  <p className="text-sm font-bold text-[#171717] group-hover:text-[#6D28D9]">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                    {item.summary}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        )}

        {openMenu === "ai" && (
          <div className="border-t border-[#E2E8F0] bg-white shadow-xl">
            <div className="mx-auto grid max-w-[1440px] gap-4 px-4 py-6 sm:grid-cols-2 lg:grid-cols-3 lg:px-8">
              {AI_TRANSFORMATION_TOPICS.map((item) => (
                <Link
                  key={item.slug}
                  to={`/business/ai-transformations/${item.slug}`}
                  className="group rounded-lg border border-transparent p-3 transition-colors hover:border-[#DDD6FE] hover:bg-[#F5F3FF]/60"
                >
                  <p className="text-sm font-bold text-[#171717] group-hover:text-[#6D28D9]">
                    {item.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                    {item.summary}
                  </p>
                </Link>
              ))}
            </div>
          </div>
        )}

        {openMenu === "resources" && (
          <div className="border-t border-[#E2E8F0] bg-white shadow-xl">
            <div className="mx-auto grid max-w-[1440px] gap-3 px-4 py-6 sm:grid-cols-2 lg:grid-cols-4 lg:px-8">
              {RESOURCE_MENU_ITEMS.map((item) => (
                <Link
                  key={item.label}
                  to={item.to}
                  className="rounded-lg border border-transparent px-3 py-2.5 text-sm font-semibold text-[#171717] transition-colors hover:border-[#DDD6FE] hover:bg-[#F5F3FF]/60 hover:text-[#6D28D9]"
                >
                  {item.label}
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-4 lg:hidden">
            <nav className="flex flex-col space-y-2 text-sm font-semibold">
              <Link
                to="/business/what-we-do"
                className="rounded-md px-3 py-2 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              >
                What We Do
              </Link>
              <Link
                to="/business/how-we-do-it"
                className="rounded-md px-3 py-2 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              >
                How We Do It
              </Link>
              <Link
                to="/business/ai-transformations"
                className="rounded-md px-3 py-2 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              >
                AI Transformations
              </Link>
              <Link
                to="/business/resources"
                className="rounded-md px-3 py-2 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              >
                Resources
              </Link>
              <Link
                to="/business/plans"
                className="rounded-md px-3 py-2 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              >
                Plans
              </Link>
              <Link
                to="/business/courses"
                className="rounded-md px-3 py-2 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              >
                Courses
              </Link>
            </nav>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-[#E2E8F0] pt-4">
              <Link
                to="/business/sign-in"
                className={cn(buttonVariants({ variant: "outline", size: "sm" }), "w-full")}
              >
                Sign In
              </Link>
              <Link
                to="/business/get-started"
                className={cn(buttonVariants({ size: "sm" }), "w-full")}
              >
                Get Started
              </Link>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      {/* Dedicated HRX Business Footer */}
      <footer className="border-t border-slate-800 bg-[#171717] text-white">
        <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-12">
            <div className="space-y-3 md:col-span-4">
              <Link to="/business" className="inline-flex">
                <BrandLogo tone="dark" subtitle="HRX Business" />
              </Link>
              <p className="max-w-sm text-xs leading-relaxed text-slate-300">
                Enterprise workforce learning, role-based Learning Paths, hands-on coding labs, and organization-isolated analytics built on HRX LMS.
              </p>
              <div className="pt-2">
                <Link
                  to="/welcome"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C4B5FD] hover:text-white"
                >
                  <ArrowLeft className="size-3.5" />
                  <span>Return to Main HRX LMS</span>
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 md:col-span-8">
              <div className="space-y-2.5 text-xs">
                <p className="font-bold text-white">What We Do</p>
                <ul className="space-y-2 text-slate-400">
                  {WHAT_WE_DO_TOPICS.slice(0, 5).map((item) => (
                    <li key={item.slug}>
                      <Link
                        to={`/business/what-we-do/${item.slug}`}
                        className="hover:text-[#C4B5FD]"
                      >
                        {item.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5 text-xs">
                <p className="font-bold text-white">How We Do It</p>
                <ul className="space-y-2 text-slate-400">
                  {HOW_WE_DO_IT_TOPICS.slice(0, 5).map((item) => (
                    <li key={item.slug}>
                      <Link
                        to={`/business/how-we-do-it/${item.slug}`}
                        className="hover:text-[#C4B5FD]"
                      >
                        {item.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2.5 text-xs">
                <p className="font-bold text-white">AI & Catalogue</p>
                <ul className="space-y-2 text-slate-400">
                  <li>
                    <Link
                      to="/business/ai-transformations"
                      className="hover:text-[#C4B5FD]"
                    >
                      AI Transformations
                    </Link>
                  </li>
                  <li>
                    <Link to="/business/courses" className="hover:text-[#C4B5FD]">
                      Business Courses
                    </Link>
                  </li>
                  <li>
                    <Link to="/business/plans" className="hover:text-[#C4B5FD]">
                      Plans & Pricing
                    </Link>
                  </li>
                  <li>
                    <Link to="/business/resources" className="hover:text-[#C4B5FD]">
                      Resources Library
                    </Link>
                  </li>
                </ul>
              </div>

              <div className="space-y-2.5 text-xs">
                <p className="font-bold text-white">Workspace</p>
                <ul className="space-y-2 text-slate-400">
                  <li>
                    <Link
                      to="/business/dashboard"
                      className="hover:text-[#C4B5FD]"
                    >
                      Organization Admin
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/business/dashboard/my-learning"
                      className="hover:text-[#C4B5FD]"
                    >
                      Employee Learning
                    </Link>
                  </li>
                  <li>
                    <Link
                      to="/business/invitations/accept"
                      className="hover:text-[#C4B5FD]"
                    >
                      Accept Invite
                    </Link>
                  </li>
                  <li>
                    <a
                      href="/business#request-demo"
                      className="hover:text-[#C4B5FD]"
                    >
                      Request a Demo
                    </a>
                  </li>
                </ul>
              </div>
            </div>
          </div>

          <div className="mt-10 flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-6 text-xs text-slate-400">
            <p>&copy; {new Date().getFullYear()} HRX Business · Enterprise Learning Platform</p>
            <div className="flex gap-4">
              <Link to="/privacy" className="hover:text-white">
                Privacy
              </Link>
              <Link to="/terms" className="hover:text-white">
                Terms
              </Link>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
