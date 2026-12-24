import { useEffect, useState } from "react";
import { Award, FileText } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { authenticatedFetch } from "@/lib/api";

interface TranscriptItem {
  id: string;
  course_id: string;
  title: string;
  category: string;
  level: string;
  progress_pct: number;
  status: string;
  enrolled_at: string;
  updated_at: string;
}

interface BadgeItem {
  id: string;
  name: string;
  earned: boolean;
}

export function EmployeeLearningTranscriptPage() {
  const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [points, setPoints] = useState(0);

  useEffect(() => {
    authenticatedFetch("/api/v1/organizations/employee/hub/")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d) {
          setTranscript(d.transcript || []);
          setBadges(d.gamification?.badges || []);
          setPoints(d.gamification?.points ?? 0);
        }
      });
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Learning Transcript & Achievements"
        description="Official record of your enterprise enrollments, completions, and earned badges."
        badge={`${points} Learning Points`}
      />

      {badges.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {badges.map((b) => (
            <Badge key={b.id} variant="brand" className="gap-1.5 px-3 py-1">
              <Award className="size-3.5" />
              {b.name}
            </Badge>
          ))}
        </div>
      )}

      <div className="overflow-hidden rounded-2xl border border-[#E2E8F0] bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-[#F1F5F9] px-5 py-3.5 dark:border-slate-800">
          <FileText className="size-4 text-[#6D28D9]" />
          <h2 className="text-sm font-bold text-[#171717] dark:text-white">
            Course History
          </h2>
        </div>
        <div className="divide-y divide-[#F1F5F9] dark:divide-slate-800">
          {transcript.map((item) => (
            <div
              key={item.id}
              className="flex flex-col justify-between gap-2 px-5 py-3.5 sm:flex-row sm:items-center"
            >
              <div>
                <p className="text-xs font-bold text-[#171717] dark:text-white">
                  {item.title}
                </p>
                <p className="text-[11px] text-[#64748B]">
                  {item.category} · {item.level} · Enrolled {item.enrolled_at}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold text-[#171717] dark:text-white">
                  {item.progress_pct}%
                </span>
                <Badge variant={item.status === "Completed" ? "success" : "brand"}>
                  {item.status}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
