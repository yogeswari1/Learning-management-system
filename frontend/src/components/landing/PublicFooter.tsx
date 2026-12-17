import { Link } from "react-router-dom";

import { BrandLogo } from "@/components/BrandLogo";

const CURRENT_YEAR = new Date().getFullYear();

/** Shared HRX LMS public footer with brand summary, categories, support, and legal links. */
export function PublicFooter() {
  return (
    <footer className="border-t border-[#E2E8F0] bg-white">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="space-y-3 md:col-span-4">
            <Link to="/welcome" className="inline-flex">
              <BrandLogo subtitle="Learning Marketplace" />
            </Link>
            <p className="max-w-sm text-sm leading-relaxed text-[#64748B]">
              HRX LMS connects structured skill tracks, hands-on assessments,
              and verifiable certifications across an enterprise-ready Super
              Admin and Learner dual-portal platform.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-4 md:col-span-8">
            <div className="space-y-3">
              <h3 className="text-xs font-bold tracking-wider text-[#171717] uppercase">
                Explore Courses
              </h3>
              <ul className="space-y-2 text-sm text-[#64748B]">
                <li>
                  <Link to="/explore" className="hover:text-[#6D28D9]">
                    All Courses
                  </Link>
                </li>
                <li>
                  <a href="/welcome#trending" className="hover:text-[#6D28D9]">
                    Trending Courses
                  </a>
                </li>
                <li>
                  <a href="/welcome#top-rated" className="hover:text-[#6D28D9]">
                    Top-Rated Courses
                  </a>
                </li>
                <li>
                  <a href="/welcome#newly-added" className="hover:text-[#6D28D9]">
                    Newly Added
                  </a>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold tracking-wider text-[#171717] uppercase">
                Course Categories
              </h3>
              <ul className="space-y-2 text-sm text-[#64748B]">
                <li>
                  <Link
                    to="/explore?category=Python%20Programming"
                    className="hover:text-[#6D28D9]"
                  >
                    Python Programming
                  </Link>
                </li>
                <li>
                  <Link
                    to="/explore?category=Full%20Stack%20Web%20Development"
                    className="hover:text-[#6D28D9]"
                  >
                    Full Stack Web Development
                  </Link>
                </li>
                <li>
                  <Link
                    to="/explore?category=Cloud%20Computing"
                    className="hover:text-[#6D28D9]"
                  >
                    Cloud Computing
                  </Link>
                </li>
                <li>
                  <Link
                    to="/explore?category=Artificial%20Intelligence"
                    className="hover:text-[#6D28D9]"
                  >
                    Artificial Intelligence
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold tracking-wider text-[#171717] uppercase">
                About HRX
              </h3>
              <ul className="space-y-2 text-sm text-[#64748B]">
                <li>
                  <Link to="/about" className="hover:text-[#6D28D9]">
                    About Us
                  </Link>
                </li>
                <li>
                  <Link to="/contact" className="hover:text-[#6D28D9]">
                    Contact Us
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-[#6D28D9]">
                    Portal Login
                  </Link>
                </li>
                <li>
                  <Link to="/learn/register" className="hover:text-[#6D28D9]">
                    Learner Registration
                  </Link>
                </li>
              </ul>
            </div>

            <div className="space-y-3">
              <h3 className="text-xs font-bold tracking-wider text-[#171717] uppercase">
                Legal &amp; Support
              </h3>
              <ul className="space-y-2 text-sm text-[#64748B]">
                <li>
                  <Link to="/privacy" className="hover:text-[#6D28D9]">
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link to="/terms" className="hover:text-[#6D28D9]">
                    Terms and Conditions
                  </Link>
                </li>
                <li className="pt-1 text-xs text-[#64748B]">
                  Support: Contact Organization Admin
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[#E2E8F0] pt-6 text-xs text-[#64748B] sm:flex-row sm:items-center">
          <p>&copy; {CURRENT_YEAR} HRX LMS. All rights reserved.</p>
          <p>Built exclusively with Super Admin &amp; Learner Portals</p>
        </div>
      </div>
    </footer>
  );
}
