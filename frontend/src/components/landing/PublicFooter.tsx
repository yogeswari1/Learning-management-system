import { Link } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";

const CURRENT_YEAR = new Date().getFullYear();

/** Shared HRX LMS dark editorial footer preserving brand summary, categories, support, and legal links. */
export function PublicFooter() {
  return (
    <footer className="border-t border-white/10 bg-[#171717] text-white">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-3 md:col-span-4">
            <Link to="/welcome" className="inline-flex">
              <BrandLogo tone="dark" subtitle="Learning Marketplace" />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-slate-300">
              HRX LMS connects structured skill tracks, hands-on assessments,
              and verifiable certifications across an enterprise-ready Super
              Admin and Learner dual-portal platform.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 md:col-span-8">
            <div className="space-y-3">
              <h3 className="font-editorial text-sm font-semibold text-white">
                Explore Courses
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-400">
                <li>
                  <Link
                    to="/explore"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    All Courses
                  </Link>
                </li>
                <li>
                  <a
                    href="/welcome#trending"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    Trending Courses
                  </a>
                </li>
                <li>
                  <a
                    href="/welcome#top-rated"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    Top-Rated Courses
                  </a>
                </li>
                <li>
                  <a
                    href="/welcome#newly-added"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    Newly Added
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="font-editorial text-sm font-semibold text-white">
                Course Categories
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-400">
                <li>
                  <Link
                    to="/explore?category=Python%20Programming"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    Python Programming
                  </Link>
                </li>
                <li>
                  <Link
                    to="/explore?category=Full%20Stack%20Web%20Development"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    Full Stack Web Development
                  </Link>
                </li>
                <li>
                  <Link
                    to="/explore?category=Cloud%20Computing"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    Cloud Computing
                  </Link>
                </li>
                <li>
                  <Link
                    to="/explore?category=Artificial%20Intelligence"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    Artificial Intelligence
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="font-editorial text-sm font-semibold text-white">
                About HRX
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-400">
                <li>
                  <Link
                    to="/about"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    About Us
                  </Link>
                </li>
                <li>
                  <Link
                    to="/contact"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    Contact Us
                  </Link>
                </li>
                <li>
                  <Link
                    to="/login"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    Portal Login
                  </Link>
                </li>
                <li>
                  <Link
                    to="/learn/register"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    Learner Registration
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="font-editorial text-sm font-semibold text-white">
                Legal &amp; Support
              </h3>
              <ul className="space-y-2.5 text-sm text-slate-400">
                <li>
                  <Link
                    to="/privacy"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link
                    to="/terms"
                    className="transition-colors hover:text-[#C4B5FD]"
                  >
                    Terms and Conditions
                  </Link>
                </li>
                <li className="pt-1 text-xs text-slate-400">
                  Support: Contact Organization Admin
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>&copy; {CURRENT_YEAR} HRX LMS. All rights reserved.</p>
          <p>Built exclusively with Super Admin &amp; Learner Portals</p>
        </div>
      </div>
    </footer>
  );
}
