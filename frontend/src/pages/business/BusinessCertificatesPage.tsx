import { useEffect, useState } from "react";
import { Award, CalendarCheck2 } from "lucide-react";

import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PanelSkeleton } from "@/components/ui/skeleton";
import {
  fetchBusinessCertificates,
  type BusinessCertificateRecord,
} from "@/lib/business-api";
import { formatShortDate } from "@/lib/formatters";

export function BusinessCertificatesPage() {
  const [items, setItems] = useState<BusinessCertificateRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchBusinessCertificates()
      .then((res) => {
        if (active) {
          setItems(res);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "Failed to load certificates.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return <PanelSkeleton cards={3} label="Loading organization certificates..." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX Business · Credentials"
        title="Business Completion Certificates"
        description="Verified completion credentials earned across your organization's published courses."
      />

      {error && (
        <Card className="border-red-200 bg-red-50 p-4 text-xs text-red-700">
          {error}
        </Card>
      )}

      {items.length === 0 ? (
        <Card className="border-[#E2E8F0] bg-white p-8 text-center text-xs text-[#64748B]">
          No completed course certificates yet.
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((cert) => (
            <Card key={cert.id} className="border-[#E2E8F0] bg-white">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <Badge variant="brand">{cert.category}</Badge>
                  <Award className="size-5 text-[#6D28D9]" />
                </div>
                <CardTitle className="mt-2 text-base">{cert.course_title}</CardTitle>
                <CardDescription className="text-xs">
                  Awarded to <strong>{cert.learner_name}</strong> ({cert.learner_email})
                </CardDescription>
              </CardHeader>
              <CardContent className="flex items-center justify-between border-t border-[#E2E8F0] pt-3 text-xs text-[#64748B]">
                <span>{cert.organization_name}</span>
                <span className="inline-flex items-center gap-1">
                  <CalendarCheck2 className="size-3.5 text-[#16A34A]" />
                  {formatShortDate(cert.completed_at)}
                </span>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
