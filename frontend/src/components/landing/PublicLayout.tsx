import { useState, type FormEvent } from "react";
import { Menu, Search, X } from "lucide-react";
import { Link, Outlet, useNavigate } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { DomainCategoryBar } from "@/components/navigation/DomainCategoryBar";
import { PublicFooter } from "@/components/landing/PublicFooter";
import { ExploreMegaMenu } from "@/components/shared/ExploreMegaMenu";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Two-level HRX LMS public storefront navigation bar and chrome. */
export function PublicLayout() {
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [navSearch, setNavSearch] = useState("");

  const handleNavSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = navSearch.trim();
    setMobileMenuOpen(false);
    if (!trimmed) {
      navigate("/explore");
      return;
    }
    navigate(`/explore?search=${encodeURIComponent(trimmed)}`);
  };

  return (
    <div className="landing-editorial flex min-h-screen flex-col bg-[#F8FAFC] text-[#171717]">
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-4 sm:gap-3 sm:px-6 lg:gap-4 lg:px-8">
          <div className="flex min-w-0 shrink-0 items-center gap-2 sm:gap-3">
            <Link
              to="/welcome"
              onClick={() => setMobileMenuOpen(false)}
              className="shrink-0"
            >
              <BrandLogo subtitle="Learning Marketplace" />
            </Link>

            <div className="hidden sm:block">
              <ExploreMegaMenu
                exploreBasePath="/explore"
                onNavigate={() => setMobileMenuOpen(false)}
              />
            </div>
          </div>

          <form
            onSubmit={handleNavSearch}
            className="relative hidden max-w-md flex-1 md:block"
          >
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-[#64748B]" />
            <Input
              type="search"
              aria-label="Global public course search"
              placeholder="Search for courses, topics, or skills..."
              value={navSearch}
              onChange={(e) => setNavSearch(e.target.value)}
              className="h-10 w-full rounded-full border-[#CBD5E1] bg-[#F8FAFC] pr-4 pl-10 text-sm focus-visible:bg-white"
            />
          </form>

          <nav
            aria-label="Public navigation"
            className="hidden items-center gap-5 text-sm font-medium text-[#64748B] lg:flex"
          >
            <Link
              to="/welcome"
              className="whitespace-nowrap transition-colors hover:text-[#6D28D9]"
            >
              Home
            </Link>
            <Link
              to="/explore"
              className="whitespace-nowrap transition-colors hover:text-[#6D28D9]"
            >
              Explore Courses
            </Link>
            <Link
              to="/business"
              className="whitespace-nowrap font-semibold text-[#171717] transition-colors hover:text-[#6D28D9]"
            >
              HRX Business
            </Link>
            <Link
              to="/pricing"
              onClick={() => setMobileMenuOpen(false)}
              className="whitespace-nowrap transition-colors hover:text-[#6D28D9]"
            >
              Pricing
            </Link>
            <a
              href="/welcome#categories"
              className="whitespace-nowrap transition-colors hover:text-[#6D28D9]"
            >
              Categories
            </a>
            <Link
              to="/about"
              className="whitespace-nowrap transition-colors hover:text-[#6D28D9]"
            >
              About
            </Link>
            <Link
              to="/contact"
              className="whitespace-nowrap transition-colors hover:text-[#6D28D9]"
            >
              Contact
            </Link>
          </nav>

          <div className="hidden shrink-0 items-center gap-2 lg:flex">
            <Link
              to="/login"
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Login
            </Link>
            <Link
              to="/learn/register"
              className={cn(buttonVariants({ variant: "default", size: "sm" }))}
            >
              Get Started
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="inline-flex size-9 items-center justify-center rounded-md border border-[#E2E8F0] bg-white text-[#171717] lg:hidden"
            aria-label={
              mobileMenuOpen ? "Close public menu" : "Open public menu"
            }
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? (
              <X className="size-4" />
            ) : (
              <Menu className="size-4" />
            )}
          </button>
        </div>

        {/* Secondary Domain-Based Category Navigation Row (hidden on Landing Page) */}
        {location.pathname !== "/" && location.pathname !== "/welcome" && (
          <DomainCategoryBar
            exploreBasePath="/explore"
            onNavigate={() => setMobileMenuOpen(false)}
          />
        )}

        {mobileMenuOpen && (
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-4 lg:hidden">
            <form onSubmit={handleNavSearch} className="relative mb-3 md:hidden">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-3.5 -translate-y-1/2 text-[#64748B]" />
              <Input
                type="search"
                aria-label="Mobile public course search"
                placeholder="Search for courses..."
                value={navSearch}
                onChange={(e) => setNavSearch(e.target.value)}
                className="h-9 rounded-full bg-[#F8FAFC] pl-9 text-xs"
              />
            </form>

            <nav
              aria-label="Mobile public navigation"
              className="flex flex-col space-y-1.5 text-sm font-medium text-[#171717]"
            >
              <Link
                to="/welcome"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              >
                Home
              </Link>
              <Link
                to="/explore"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              >
                Explore Courses
              </Link>
              <Link
                to="/business"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 font-semibold text-[#6D28D9] hover:bg-[#F5F3FF]"
              >
                HRX Business
              </Link>
              <a
                href="/welcome#categories"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              >
                Categories
              </a>
              <Link
                to="/about"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              >
                About
              </Link>
              <Link
                to="/contact"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-md px-3 py-2 hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
              >
                Contact
              </Link>
            </nav>
            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-[#E2E8F0] pt-4">
              <Link
                to="/login"
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  buttonVariants({ variant: "outline", size: "sm" }),
                  "w-full"
                )}
              >
                Login
              </Link>
              <Link
                to="/learn/register"
                onClick={() => setMobileMenuOpen(false)}
                className={cn(
                  buttonVariants({ variant: "default", size: "sm" }),
                  "w-full"
                )}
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

      <PublicFooter />
    </div>
  );
}
