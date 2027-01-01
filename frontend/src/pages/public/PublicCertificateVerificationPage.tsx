
import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  GraduationCap,
  LoaderCircle,
  ShieldAlert,
  ShieldCheck,
  XCircle,
} from "lucide-react";

import {
  verifyPublicCertificate,
  type PublicCertificateVerification,
} from "@/lib/subscriptions-api";
import { formatShortDate } from "@/lib/formatters";

export function PublicCertificateVerificationPage() {
  const { code } = useParams<{ code: string }>();

  const [certificate, setCertificate] =
    useState<PublicCertificateVerification | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function verify() {
      if (!code?.trim()) {
        setError("A certificate ID was not provided.");
        setLoading(false);
        return;
      }

      try {
        setLoading(true);
        setError("");
        setCertificate(null);

        const result = await verifyPublicCertificate(code);

        if (active) {
          setCertificate(result);
        }
      } catch (err) {
        if (active) {
          setError(
            err instanceof Error
              ? err.message
              : "Unable to verify this certificate."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void verify();

    return () => {
      active = false;
    };
  }, [code]);

  const isValid = certificate?.is_valid === true;

  return (
    <main className="min-h-screen bg-[#F8FAFC] px-4 py-10 sm:px-6 lg:py-16">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <Link
            to="/"
            className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-[#5B21B6]"
          >
            <span className="flex size-10 items-center justify-center rounded-xl bg-[#6D28D9] text-white">
              <GraduationCap className="size-6" />
            </span>
            HRX LMS
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#64748B] transition hover:text-[#6D28D9]"
          >
            <ArrowLeft className="size-4" />
            Back to Home
          </Link>
        </header>

        <section className="overflow-hidden rounded-3xl border border-[#E2E8F0] bg-white shadow-sm">
          <div className="border-b border-[#EDE9FE] bg-gradient-to-r from-[#F5F3FF] via-white to-[#EEF2FF] px-6 py-9 text-center sm:px-10">
            <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-[#6D28D9] text-white shadow-lg shadow-purple-200">
              <Award className="size-8" />
            </div>

            <p className="text-xs font-bold tracking-[0.2em] text-[#6D28D9] uppercase">
              HRX Learning Management System
            </p>

            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-[#171717] sm:text-3xl">
              Certificate Verification
            </h1>

            <p className="mx-auto mt-2 max-w-lg text-sm leading-6 text-[#64748B]">
              Verify the authenticity and current status of an HRX LMS
              course completion certificate.
            </p>
          </div>

          <div className="p-6 sm:p-10">
            {loading ? (
              <div className="flex flex-col items-center py-12 text-center">
                <LoaderCircle className="size-9 animate-spin text-[#6D28D9]" />
                <p className="mt-4 text-sm font-medium text-[#475569]">
                  Verifying certificate...
                </p>
                <p className="mt-1 text-xs text-[#94A3B8]">
                  Checking the official HRX certificate records.
                </p>
              </div>
            ) : error || !certificate ? (
              <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center">
                <div className="mx-auto flex size-14 items-center justify-center rounded-full bg-red-100 text-red-600">
                  <XCircle className="size-7" />
                </div>

                <h2 className="mt-4 text-xl font-bold text-red-800">
                  Certificate Not Found
                </h2>

                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-red-700">
                  {error || "This certificate could not be verified."}
                </p>

                <p className="mt-4 break-all font-mono text-xs text-red-800">
                  Certificate ID: {code || "Not provided"}
                </p>

                <p className="mt-4 text-xs text-red-700">
                  Please check the certificate ID and try again.
                </p>
              </div>
            ) : (
              <div className="space-y-7">
                <div
                  className={`rounded-2xl border p-5 ${
                    isValid
                      ? "border-green-200 bg-green-50"
                      : "border-red-200 bg-red-50"
                  }`}
                >
                  <div className="flex items-start gap-4">
                    <div
                      className={`flex size-12 shrink-0 items-center justify-center rounded-full ${
                        isValid
                          ? "bg-green-100 text-green-700"
                          : "bg-red-100 text-red-700"
                      }`}
                    >
                      {isValid ? (
                        <ShieldCheck className="size-7" />
                      ) : (
                        <ShieldAlert className="size-7" />
                      )}
                    </div>

                    <div>
                      <h2
                        className={`text-lg font-bold ${
                          isValid ? "text-green-800" : "text-red-800"
                        }`}
                      >
                        {isValid
                          ? "Certificate Successfully Verified"
                          : "Certificate Revoked"}
                      </h2>

                      <p
                        className={`mt-1 text-sm leading-6 ${
                          isValid ? "text-green-700" : "text-red-700"
                        }`}
                      >
                        {certificate.message}
                      </p>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-5 flex items-center gap-2">
                    <CheckCircle2 className="size-5 text-[#6D28D9]" />
                    <h2 className="text-base font-bold text-[#171717]">
                      Certificate Details
                    </h2>
                  </div>

                  <div className="divide-y divide-[#E2E8F0] rounded-xl border border-[#E2E8F0]">
                    <div className="p-4 sm:p-5">
                      <p className="text-xs font-medium text-[#64748B]">
                        Certificate Holder
                      </p>
                      <p className="mt-1 text-base font-bold text-[#171717]">
                        {certificate.learner_name}
                      </p>
                    </div>

                    <div className="p-4 sm:p-5">
                      <p className="text-xs font-medium text-[#64748B]">
                        Course Completed
                      </p>
                      <p className="mt-1 text-base font-bold leading-6 text-[#5B21B6]">
                        {certificate.course_title}
                      </p>
                    </div>

                    <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
                      <div>
                        <p className="text-xs font-medium text-[#64748B]">
                          Certificate ID
                        </p>
                        <p className="mt-1 break-all font-mono text-sm font-bold text-[#171717]">
                          {certificate.certificate_code}
                        </p>
                      </div>

                      <div>
                        <p className="text-xs font-medium text-[#64748B]">
                          Issue Date
                        </p>
                        <p className="mt-1 text-sm font-semibold text-[#171717]">
                          {formatShortDate(certificate.issued_at)}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
                      <div>
                        <p className="text-xs font-medium text-[#64748B]">
                          Verification Status
                        </p>
                        <p
                          className={`mt-1 text-sm font-bold ${
                            isValid ? "text-green-700" : "text-red-700"
                          }`}
                        >
                          {certificate.status.toUpperCase()}
                        </p>
                      </div>

                      {isValid ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-green-100 px-3 py-1.5 text-xs font-bold text-green-800">
                          <ShieldCheck className="size-4" />
                          Authentic
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-red-100 px-3 py-1.5 text-xs font-bold text-red-800">
                          <ShieldAlert className="size-4" />
                          Revoked
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <footer className="border-t border-[#E2E8F0] bg-[#FAFAFC] px-6 py-5 text-center">
            <p className="text-xs leading-5 text-[#64748B]">
              This verification result is retrieved from the official HRX
              LMS certificate database.
            </p>
            <p className="mt-2 text-xs font-semibold text-[#6D28D9]">
              HRX LMS · Learning and Achievement
            </p>
          </footer>
        </section>

        <p className="mt-6 text-center text-xs text-[#94A3B8]">
          Official certificate verification service
        </p>
      </div>
    </main>
  );
}
