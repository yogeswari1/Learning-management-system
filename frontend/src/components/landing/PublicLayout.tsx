import { useState } from "react";
import { Menu, X } from "lucide-react";
import { Link, Outlet } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";
import { PublicFooter } from "@/components/landing/PublicFooter";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/** Unique HRX LMS public storefront navigation bar and chrome. */
export function PublicLayout() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC] text-[#171717]">
      <header className="sticky top-0 z-40 border-b border-[#E2E8F0] bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-8">
            <Link to="/welcome" className="shrink-0">
              <BrandLogo subtitle="Learning Marketplace" />
            </Link>

            <nav
              aria-label="Public navigation"
              className="hidden items-center gap-6 text-sm font-medium text-[#64748B] lg:flex"
            >
              <Link
                to="/welcome"
                className="transition-colors hover:text-[#6D28D9]"
              >
                Home
              </Link>
              <Link
                to="/explore"
                className="transition-colors hover:text-[#6D28D9]"
              >
                Explore Courses
              </Link>
              <a
                href="/welcome#categories"
                className="transition-colors hover:text-[#6D28D9]"
              >
                Categories
              </a>
              <Link
                to="/about"
                className="transition-colors hover:text-[#6D28D9]"
              >
                About
              </Link>
              <Link
                to="/contact"
                className="transition-colors hover:text-[#6D28D9]"
              >
                Contact
              </Link>
            </nav>
          </div>

          <div className="hidden items-center gap-2.5 lg:flex">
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

        {mobileMenuOpen && (
          <div className="border-t border-[#E2E8F0] bg-white px-4 py-4 lg:hidden">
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
