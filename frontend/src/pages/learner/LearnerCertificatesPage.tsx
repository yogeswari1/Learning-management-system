
import { useEffect, useState } from "react";
import {
  Award,
  CheckCircle2,
  Download,
  Eye,
  Search,
  ShieldCheck,
  Share2,
} from "lucide-react";

import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/useAuth";
import {
  fetchMyCertificates,
  verifyPublicCertificate,
  type LearnerCourseCertificate,
} from "@/lib/subscriptions-api";
import { formatShortDate } from "@/lib/formatters";

/** Learner Portal Certificates & Credential Verification Page. */
export function LearnerCertificatesPage() {
  const { user } = useAuth();

  const [certificates, setCertificates] = useState<
    LearnerCourseCertificate[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [previewCert, setPreviewCert] =
    useState<LearnerCourseCertificate | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [verifyResult, setVerifyResult] = useState<
    { valid: boolean; message: string } | null
  >(null);

  const learnerName = user?.full_name?.trim() || user?.email || "HRX Learner";

  const [verifyLoading, setVerifyLoading] = useState(false);
  const [shareMessage, setShareMessage] = useState("");

  useEffect(() => {
    let active = true;

    async function loadCertificates() {
      try {
        setLoading(true);
        setError("");

        const response = await fetchMyCertificates();

        if (active) {
          setCertificates(response.results ?? []);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to load your certificates. Please try again."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadCertificates();

    return () => {
      active = false;
    };
  }, []);

  const escapeHtml = (value: string) =>
    value.replace(/[&<>"']/g, (character) => {
      const entities: Record<string, string> = {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      };
      return entities[character];
    });

  const handleDownloadCertificate = (
    cert: LearnerCourseCertificate
  ) => {
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      setError(
        "The certificate window was blocked. Please allow pop-ups and try again."
      );
      return;
    }

    const safeName = escapeHtml(cert.learner_name);
    const safeCourse = escapeHtml(cert.course_title);
    const safeCode = escapeHtml(cert.certificate_code);
    const issuedDate = escapeHtml(formatShortDate(cert.issued_at));

    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <title>${safeCode} - HRX LMS Certificate</title>
          <meta charset="UTF-8" />
          <style>
            * { box-sizing: border-box; }
            body {
              margin: 0;
              padding: 35px;
              font-family: Arial, sans-serif;
              color: #171717;
              background: #ffffff;
            }
            .certificate {
              min-height: 650px;
              border: 12px double #6d28d9;
              padding: 55px 45px;
              text-align: center;
              display: flex;
              flex-direction: column;
              justify-content: center;
              align-items: center;
            }
            .brand {
              color: #6d28d9;
              font-size: 15px;
              font-weight: bold;
              letter-spacing: 5px;
            }
            h1 {
              color: #5b21b6;
              font-size: 34px;
              margin: 25px 0;
            }
            .recipient {
              font-size: 32px;
              font-weight: bold;
              margin: 18px 0;
            }
            .course {
              color: #5b21b6;
              font-size: 25px;
              font-weight: bold;
              max-width: 800px;
              margin: 20px 0;
            }
            .details {
              margin-top: 55px;
              padding-top: 20px;
              border-top: 1px solid #ddd6fe;
              width: 100%;
              font-size: 13px;
              color: #64748b;
              line-height: 2;
            }
            @media print {
              body { padding: 0; }
              .certificate { min-height: 95vh; }
            }
          </style>
        </head>
        <body>
          <div class="certificate">
            <div class="brand">HRX LMS</div>
            <h1>Certificate of Completion</h1>
            <p>This certificate is proudly presented to</p>
            <div class="recipient">${safeName}</div>
            <p>for successfully completing the course</p>
            <div class="course">${safeCourse}</div>
            <p>We recognise your commitment to learning and achievement.</p>
            <div class="details">
              <div>Certificate ID: ${safeCode}</div>
              <div>Issue Date: ${issuedDate}</div>
              <div>Status: ISSUED</div>
            </div>
          </div>
          <script>
            window.onload = function () {
              window.print();
            };
          </script>
        </body>
      </html>
    `);

    printWindow.document.close();
  };

  const handleVerifySubmit = async (
  event: React.FormEvent<HTMLFormElement>
) => {
  event.preventDefault();

  const code = verifyCode.trim();

  if (!code) {
    setVerifyResult(null);
    return;
  }

  try {
    setVerifyLoading(true);
    setVerifyResult(null);

    const result = await verifyPublicCertificate(code);

    setVerifyResult({
      valid: result.is_valid,
      message: `${result.message} ${
        result.learner_name
      } — "${result.course_title}".`,
    });
  } catch (err) {
    setVerifyResult({
      valid: false,
      message:
        err instanceof Error
          ? err.message
          : "Unable to verify this certificate.",
    });
  } finally {
    setVerifyLoading(false);
  }
};

const handleShareCertificate = async (
  cert: LearnerCourseCertificate
) => {
  const verificationUrl = `${window.location.origin}/verify-certificate/${encodeURIComponent(
    cert.certificate_code
  )}`;

  try {
    await navigator.clipboard.writeText(verificationUrl);
    setShareMessage("Verification link copied successfully.");

    window.setTimeout(() => {
      setShareMessage("");
    }, 3000);
  } catch {
    setShareMessage(
      `Copy this verification link: ${verificationUrl}`
    );
  }
};

  return (
    <div className="space-y-5">
      {shareMessage && (
  <p className="text-sm font-medium text-[#16A34A]">
    {shareMessage}
  </p>
)}
      <PageHeader
        eyebrow="Learner Portal · Credentials"
        title="Certificates"
        description="View your earned certificates, print completion credentials and verify certificate IDs."
      />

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
                onChange={(event) => setVerifyCode(event.target.value)}
                placeholder="Enter your certificate ID"
                className="h-9 pl-9 text-xs sm:text-sm"
              />
            </div>

            <Button
  type="submit"
  variant="outline"
  size="sm"
  disabled={verifyLoading}
>
  <ShieldCheck className="size-4 text-[#6D28D9]" />
  <span>
    {verifyLoading ? "Verifying..." : "Verify Credential"}
  </span>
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
        subtitle="Official learner course completion certificate"
        maxWidthClass="max-w-2xl"
      >
        {previewCert && (
          <div className="space-y-4">
            <div className="rounded-2xl border-2 border-[#DDD6FE] bg-gradient-to-br from-[#F5F3FF] via-white to-[#EEF2FF] p-8 text-center">
              <div className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-[#6D28D9] text-white">
                <Award className="size-6" />
              </div>

              <p className="text-[11px] font-bold tracking-[0.2em] text-[#6D28D9] uppercase">
                HRX LMS · Certificate of Completion
              </p>

              <p className="mt-4 text-xs text-[#64748B]">
                This certifies that
              </p>

              <h3 className="mt-1 text-2xl font-extrabold text-[#171717]">
                {previewCert.learner_name || learnerName}
              </h3>

              <p className="mt-3 text-xs text-[#64748B]">
                has successfully completed the course
              </p>

              <p className="mt-1 text-lg font-bold text-[#6D28D9]">
                {previewCert.course_title}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-6 border-t border-[#E2E8F0] pt-4 text-xs text-[#64748B]">
                <span>
                  Issued: {formatShortDate(previewCert.issued_at)}
                </span>
                <span className="font-mono font-semibold text-[#171717]">
                  {previewCert.certificate_code}
                </span>
              </div>

              <div className="mt-4">
                <Badge variant="success">
                  <ShieldCheck className="size-3.5" />
                  <span>Issued</span>
                </Badge>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <Button
  type="button"
  variant="outline"
  size="sm"
  onClick={() => handleShareCertificate(previewCert)}
>
  <Share2 className="size-4" />
  <span>Share Certificate</span>
</Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleDownloadCertificate(previewCert)}
              >
                <Download className="size-4" />
                <span>Print / Save PDF</span>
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

      {loading ? (
        <Card className="border-[#E2E8F0] bg-white">
          <CardContent className="py-12 text-center">
            <p className="text-sm text-[#64748B]">
              Loading your certificates...
            </p>
          </CardContent>
        </Card>
      ) : error ? (
        <Card className="border-red-200 bg-white">
          <CardContent className="space-y-3 py-8 text-center">
            <p className="text-sm text-red-600">{error}</p>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => window.location.reload()}
            >
              Try Again
            </Button>
          </CardContent>
        </Card>
      ) : certificates.length === 0 ? (
        <Card className="border-[#E2E8F0] bg-white">
          <CardContent className="flex flex-col items-center py-12 text-center">
            <div className="mb-3 flex size-14 items-center justify-center rounded-full bg-[#F5F3FF]">
              <Award className="size-7 text-[#6D28D9]" />
            </div>
            <h3 className="text-base font-bold text-[#171717]">
              No certificates yet
            </h3>
            <p className="mt-2 max-w-md text-sm text-[#64748B]">
              Complete all required lectures in an enrolled course to earn
              your certificate. Your issued certificates will appear here.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-[#64748B]">
              You have{" "}
              <span className="font-semibold text-[#171717]">
                {certificates.length}
              </span>{" "}
              issued {certificates.length === 1 ? "certificate" : "certificates"}.
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {certificates.map((cert) => (
              <Card
                key={cert.id}
                className="border-[#E2E8F0] bg-white transition-all hover:border-[#DDD6FE] hover:shadow-md"
              >
                <CardContent className="space-y-4 p-6">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Badge variant="brand">Course Completion</Badge>
                    <Badge variant="success">
                      <ShieldCheck className="size-3.5" />
                      <span>Issued</span>
                    </Badge>
                  </div>

                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-[#171717]">
                      {cert.course_title}
                    </h3>
                    <p className="font-mono text-xs text-[#5B21B6]">
                      Certificate ID: {cert.certificate_code}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-xs text-[#64748B]">
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="size-3.5 text-[#16A34A]" />
                      Course completed
                    </span>
                    <span>
                      Issued: {formatShortDate(cert.issued_at)}
                    </span>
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
                      onClick={() => handleDownloadCertificate(cert)}
                    >
                      <Download className="size-4" />
                      <span>Print / Save PDF</span>
                    </Button>
                    <Button
  type="button"
  variant="outline"
  size="sm"
  onClick={() => handleDownloadCertificate(cert)}
>
  <Download className="size-4" />
  <span>Download</span>
</Button>

                  <Button
  type="button"
  variant="outline"
  size="sm"
  onClick={() => handleShareCertificate(cert)}
>
  <Share2 className="size-4" />
  <span>Share</span>
</Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}