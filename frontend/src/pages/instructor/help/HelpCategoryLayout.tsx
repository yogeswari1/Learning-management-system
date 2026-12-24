import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft, ChevronDown, ChevronRight, LifeBuoy, Search } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";

export interface HelpArticle {
  title: string;
  summary: string;
  steps: string[];
}

export interface HelpFaq {
  question: string;
  answer: string;
}

export interface HelpCategoryPageProps {
  category: string;
  description: string;
  articles: HelpArticle[];
  faqs: HelpFaq[];
  relatedLinks: Array<{ label: string; to: string }>;
}

export function HelpCategoryLayout({
  category,
  description,
  articles,
  faqs,
  relatedLinks,
}: HelpCategoryPageProps) {
  const navigate = useNavigate();
  const [search, setSearch] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const q = search.trim().toLowerCase();
  const filteredArticles = articles.filter(
    (a) => !q || a.title.toLowerCase().includes(q) || a.summary.toLowerCase().includes(q)
  );
  const filteredFaqs = faqs.filter(
    (f) => !q || f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q)
  );

  return (
    <div className="mx-auto max-w-5xl space-y-6 pb-12">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-4">
        <div className="flex items-center gap-2 text-xs text-[#64748B]">
          <Link to="/instructor/resources/help" className="font-medium text-[#6D28D9] hover:underline">
            Help and Support
          </Link>
          <ChevronRight className="size-3.5" />
          <span className="font-semibold text-[#171717]">{category}</span>
        </div>
        <Button type="button" variant="outline" size="sm" onClick={() => navigate("/instructor/resources/help")}>
          <ArrowLeft className="mr-1.5 size-3.5" />
          Back to Help and Support
        </Button>
      </div>

      <section className="rounded-2xl bg-gradient-to-r from-[#2B244D] via-[#3B2173] to-[#6D28D9] p-7 text-white shadow-md">
        <Badge className="mb-2 bg-white/15 text-white">Help &amp; Support</Badge>
        <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl">{category}</h1>
        <p className="mt-1.5 max-w-2xl text-sm text-white/85">{description}</p>
        <div className="relative mt-4 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={`Search in ${category}...`}
            className="bg-white pl-9 text-[#171717]"
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,0.6fr)]">
        <div className="space-y-4">
          <h2 className="text-lg font-bold text-[#171717]">Guides &amp; Instructions</h2>
          {filteredArticles.map((article) => (
            <Card key={article.title} className="border-[#E8E4F3] shadow-sm">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">{article.title}</CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs text-[#475569]">
                <p>{article.summary}</p>
                <ol className="list-inside list-decimal space-y-1 text-[#334155]">
                  {article.steps.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </CardContent>
            </Card>
          ))}

          <h2 className="pt-2 text-lg font-bold text-[#171717]">Frequently Asked Questions</h2>
          <div className="space-y-2">
            {filteredFaqs.map((faq, idx) => (
              <Card key={faq.question} className="border-[#E8E4F3] shadow-none">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="flex w-full items-center justify-between p-4 text-left text-sm font-semibold text-[#171717]"
                >
                  <span>{faq.question}</span>
                  <ChevronDown className={`size-4 transition-transform ${openFaq === idx ? "rotate-180" : ""}`} />
                </button>
                {openFaq === idx && (
                  <CardContent className="border-t border-[#F1F5F9] pt-3 text-xs text-[#475569]">
                    {faq.answer}
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        </div>

        <div className="space-y-4">
          <Card className="border-[#E8E4F3] shadow-sm">
            <CardHeader>
              <CardTitle className="text-base">Useful HRX LMS Links</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2">
              {relatedLinks.map((link) => (
                <Link
                  key={link.to}
                  to={link.to}
                  className="flex items-center justify-between rounded-lg border border-[#F1F5F9] px-3 py-2 text-xs font-medium text-[#334155] hover:border-[#C4B5FD] hover:bg-[#F5F3FF] hover:text-[#6D28D9]"
                >
                  <span>{link.label}</span>
                  <ChevronRight className="size-3.5" />
                </Link>
              ))}
            </CardContent>
          </Card>

          <Card className="border-[#E8E4F3] bg-[#FAF9FC] shadow-sm">
            <CardContent className="space-y-3 p-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#171717]">
                <LifeBuoy className="size-4 text-[#6D28D9]" />
                <span>Need more help?</span>
              </div>
              <p className="text-xs text-[#64748B]">
                Reach out to HRX LMS Instructor Support for account-specific assistance.
              </p>
              <Button
                type="button"
                size="sm"
                className="w-full bg-[#6D28D9] text-white hover:bg-[#5B21B6]"
                onClick={() => navigate("/instructor/messages")}
              >
                Contact Support
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
