import { useState } from "react";
import {
  Award,
  CheckCircle2,
  Download,
  Eye,
  Search,
  ShieldCheck,
} from "lucide-react";

import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/useAuth";
import { useLearnerDemo } from "@/context/useLearnerDemo";
import type { LearnerDemoCertificate } from "@/data/learnerDemoData";
import { formatShortDate } from "@/lib/formatters";

/** Learner Portal Certificates & Credential Verification Page. */
export function LearnerCertificatesPage() {
  const { user } = useAuth();
  const { certificates } = useLearnerDemo();
  const [previewCert, setPreviewCert] =
    useState<LearnerDemoCertificate | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyResult, setVerifyResult] = useState<
    { valid: boolean; message: string } | null
  >(null);

  const learnerName = user?.full_name?.trim() || user?.email || "HRX Learner";

  const handleDownloadSummary = (cert: LearnerDemoCertificate) => {
    const content = [
      "HRX LMS — DEMO COMPLETION CERTIFICATE SUMMARY",
      "==============================================",
      `Certificate ID: ${cert.certificateCode}`,
      `Recipient:      ${learnerName} (${user?.email ?? "—"})`,
      `Course Title:   ${cert.courseTitle}`,
      `Category:       ${cert.category}`,
      `Final Score:    ${cert.scorePct}%`,
      `Issued Date:    ${cert.issuedAt}`,
      `Status:         ${cert.status} (Frontend Demo Preview)`,
    ].join("\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${cert.certificateCode}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleVerifySubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const needle = verifyCode.trim().toLowerCase();
    if (!needle) {
      setVerifyResult(null);
      return;
    }
    const matched = certificates.find(
      (c) => c.certificateCode.toLowerCase() === needle
    );
    if (matched) {
      if (matched.status === "Revoked") {
        setVerifyResult({
          valid: false,
          message: `Credential ${matched.certificateCode} (${matched.courseTitle}) was revoked by Super Admin.`,
        });
      } else if (matched.status === "Expired") {
        setVerifyResult({
          valid: false,
          message: `Credential ${matched.certificateCode} (${matched.courseTitle}) has expired.`,
        });
      } else {
        setVerifyResult({
          valid: true,
          message: `Verified credential for ${learnerName} — "${matched.courseTitle}" (${matched.status}).`,
        });
      }
    } else {
      setVerifyResult({
        valid: false,
        message: `No earned demo certificate matched "${verifyCode.trim()}".`,
      });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Learner Portal · Credentials"
        title="Certificates"
        description="View earned credentials, download completion summaries, and verify certificate IDs."
      />

      {/* Quick Certificate Verification Bar */}
      <Card className="border-[#E2E8F0] bg-white py-0">
        <CardContent className="p-4">
          <form
            onSubmit={handleVerifySubmit}
            className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                type="text"
                aria-label="Verify certificate ID"
                value={verifyCode}
                onChange={(e) => setVerifyCode(e.target.value)}
                placeholder="Enter certificate ID to verify (e.g. HRX-CERT-2026-PY-8841)"
                className="h-9 pl-9 text-xs sm:text-sm"
              />
            </div>
            <Button type="submit" variant="outline" size="sm">
              <ShieldCheck className="size-4 text-[#6D28D9]" />
              <span>Verify Credential</span>
            </Button>
          </form>
          {verifyResult && (
            <p
              className={
                verifyResult.valid
                  ? "mt-2 text-xs font-medium text-[#16A34A]"
                  : "mt-2 text-xs font-medium text-[#DC2626]"
              }
            >
              {verifyResult.message}
            </p>
          )}
        </CardContent>
      </Card>

      <Modal
        open={Boolean(previewCert)}
        onClose={() => setPreviewCert(null)}
        title="Certificate Preview"
        subtitle="Frontend Demo Completion Credential"
        maxWidthClass="max-w-2xl"
      >
        {previewCert && (
          <div className="space-y-4">
            <div className="rounded-2xl border-2 border-[#DDD6FE] bg-gradient-to-br from-[#F5F3FF] via-white to-[#EEF2FF] p-8 text-center">
              <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-[#6D28D9] text-white">
                <Award className="size-6" />
              </div>
              <p className="text-[11px] font-bold tracking-[0.2em] text-[#6D28D9] uppercase">
                HRX LMS · Certificate of Completion (Demo)
              </p>
              <p className="mt-4 text-xs text-[#64748B]">
                This certifies that
              </p>
              <h3 className="mt-1 text-2xl font-extrabold text-[#171717]">
                {learnerName}
              </h3>
              <p className="mt-3 text-xs text-[#64748B]">
                successfully completed all required modules in
              </p>
              <p className="mt-1 text-lg font-bold text-[#6D28D9]">
                {previewCert.courseTitle}
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-6 border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B]">
                <span>Issued: {formatShortDate(previewCert.issuedAt)}</span>
                <span>Score: {previewCert.scorePct}%</span>
                <span className="font-mono font-semibold text-[#171717]">
                  {previewCert.certificateCode}
                </span>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleDownloadSummary(previewCert)}
              >
                <Download className="size-4" />
                <span>Download Summary</span>
              </Button>
              <Button
                type="button"
                size="sm"
                onClick={() => setPreviewCert(null)}
              >
                Close
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <div className="grid gap-5 md:grid-cols-2">
        {certificates.map((cert) => (
          <Card
            key={cert.id}
            className="border-[#E2E8F0] bg-white transition-all hover:border-[#DDD6FE] hover:shadow-md"
          >
            <CardContent className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <Badge variant="brand">{cert.category}</Badge>
                <Badge
                  variant={
                    cert.status === "Revoked"
                      ? "error"
                      : cert.status === "Expired"
                        ? "warning"
                        : "success"
                  }
                >
                  <ShieldCheck className="size-3.5" />
                  <span>{cert.status}</span>
                </Badge>
              </div>

              <div className="space-y-1">
                <h3 className="text-base font-bold text-[#171717]">
                  {cert.courseTitle}
                </h3>
                <p className="font-mono text-xs text-[#5B21B6]">
                  Credential ID: {cert.certificateCode}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4 text-xs text-[#64748B]">
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="size-3.5 text-[#16A34A]" />
                  Score: {cert.scorePct}%
                </span>
                <span>Issued: {formatShortDate(cert.issuedAt)}</span>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-[#E2E8F0] pt-3">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setPreviewCert(cert)}
                >
                  <Eye className="size-4" />
                  <span>View Certificate</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleDownloadSummary(cert)}
                >
                  <Download className="size-4" />
                  <span>Download</span>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
