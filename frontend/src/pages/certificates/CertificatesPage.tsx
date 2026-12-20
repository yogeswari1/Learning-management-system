import { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  Award,
  Ban,
  CheckCircle2,
  Eye,
  FileBadge2,
  RefreshCw,
} from "lucide-react";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar } from "@/components/shared/FilterToolbar";
import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { TableSkeleton } from "@/components/ui/skeleton";
import { querySampleCertificateTemplates } from "@/data/sampleData/sampleDataService";
import {
  fetchAdminCertificates,
  revokeAdminCertificate,
  type AdminCertificateRecord,
} from "@/lib/admin-evaluations-api";
import { formatCount, formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";

type CertificateViewMode = "issued" | "templates";
type CertificateStatusFilter = "all" | "issued" | "revoked";

const STATUS_TABS: readonly { value: CertificateStatusFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "issued", label: "Issued" },
  { value: "revoked", label: "Revoked" },
];

const PAGE_SIZE = 8;

export function CertificatesPage() {
  const [viewMode, setViewMode] = useState<CertificateViewMode>("issued");
  const [searchInput, setSearchInput] = useState("");
  const [statusFilter, setStatusFilter] =
    useState<CertificateStatusFilter>("all");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [certificates, setCertificates] = useState<AdminCertificateRecord[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [summary, setSummary] = useState({ total: 0, issued: 0, revoked: 0 });
  const [selectedCert, setSelectedCert] =
    useState<AdminCertificateRecord | null>(null);
  const [revokeTarget, setRevokeTarget] =
    useState<AdminCertificateRecord | null>(null);

  const templates = querySampleCertificateTemplates({}).results;

  const loadCertificates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminCertificates({
        search: searchInput,
        status: statusFilter,
        page,
        pageSize: PAGE_SIZE,
      });
      setCertificates(res.results ?? []);
      setTotalCount(res.count ?? 0);
      setSummary(res.summary ?? { total: 0, issued: 0, revoked: 0 });
    } catch (err) {
      setCertificates([]);
      setTotalCount(0);
      setError(
        err instanceof Error ? err.message : "Failed to load certificates."
      );
    } finally {
      setLoading(false);
    }
  }, [searchInput, statusFilter, page]);

  useEffect(() => {
    void loadCertificates();
  }, [loadCertificates]);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  const kpis: KpiMetricItem[] = [
    {
      id: "total-certs",
      label: "Total Certificates",
      value: loading ? "—" : (formatCount(summary.total) ?? "0"),
      caption: "From completed enrollments",
      icon: Award,
      isAvailable: !error,
      loading,
      tone: "brand",
    },
    {
      id: "issued-certs",
      label: "Issued & Verified",
      value: loading ? "—" : (formatCount(summary.issued) ?? "0"),
      caption: "Active credentials",
      icon: CheckCircle2,
      isAvailable: !error,
      loading,
      tone: "success",
    },
    {
      id: "revoked-certs",
      label: "Revoked",
      value: loading ? "—" : (formatCount(summary.revoked) ?? "0"),
      caption: "Invalidated credentials",
      icon: Ban,
      isAvailable: !error,
      loading,
      tone: "error",
    },
  ];

  const handleRevoke = async () => {
    if (!revokeTarget) return;
    try {
      await revokeAdminCertificate(revokeTarget.id);
      setRevokeTarget(null);
      await loadCertificates();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to revoke certificate."
      );
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Credentials"
        title="Certificates"
        description="Verify issued learner completion credentials backed by PostgreSQL enrollments and preview certificate layouts."
        actions={
          <div className="flex items-center gap-2">
            <div className="inline-flex rounded-lg border border-[#E2E8F0] bg-white p-0.5">
              <button
                type="button"
                onClick={() => setViewMode("issued")}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-semibold",
                  viewMode === "issued"
                    ? "bg-[#6D28D9] text-white"
                    : "text-[#64748B]"
                )}
              >
                Issued Credentials
              </button>
              <button
                type="button"
                onClick={() => setViewMode("templates")}
                className={cn(
                  "rounded-md px-3 py-1 text-xs font-semibold",
                  viewMode === "templates"
                    ? "bg-[#6D28D9] text-white"
                    : "text-[#64748B]"
                )}
              >
                Preview Templates
              </button>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={() => void loadCertificates()}
              disabled={loading}
            >
              <RefreshCw
                className={loading ? "animate-spin text-[#6D28D9]" : "text-[#6D28D9]"}
              />
              <span>Refresh</span>
            </Button>
          </div>
        }
      />

      {error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="size-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={() => void loadCertificates()}
          >
            Retry
          </Button>
        </div>
      )}

      <KpiCardGrid items={kpis} columns={3} ariaLabel="Certificates summary" />

      {viewMode === "templates" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {templates.map((tpl) => (
            <div
              key={tpl.id}
              className="rounded-xl border border-[#E2E8F0] bg-white p-5 shadow-2xs"
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileBadge2 className="size-5 text-[#6D28D9]" />
                  <h3 className="text-sm font-bold text-[#171717]">
                    {tpl.name}
                  </h3>
                </div>
                <Badge variant="outline">Preview Only</Badge>
              </div>
              <p className="mt-2 text-xs text-[#64748B]">
                Preview-only credential layout template ({tpl.id}).
              </p>
            </div>
          ))}
        </div>
      ) : (
        <>
          <FilterToolbar
            searchValue={searchInput}
            onSearchChange={(val) => {
              setSearchInput(val);
              setPage(1);
            }}
            searchPlaceholder="Search certificate code, learner, or course..."
            searchAriaLabel="Search certificates"
            clearAriaLabel="Clear certificate search"
            tabs={STATUS_TABS}
            activeTab={statusFilter}
            onTabChange={(next) => {
              setStatusFilter(next);
              setPage(1);
            }}
            tabsAriaLabel="Certificate status filter"
          />

          <SlideOverDrawer
            open={Boolean(selectedCert)}
            onClose={() => setSelectedCert(null)}
            title={
              selectedCert
                ? `Certificate · ${selectedCert.certificate_code}`
                : "Certificate Detail"
            }
            subtitle={
              selectedCert
                ? `${selectedCert.learner_name} (${selectedCert.learner_email})`
                : undefined
            }
          >
            {selectedCert && (
              <div className="space-y-4 text-sm">
                <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
                  <p className="text-xs text-[#64748B]">Course</p>
                  <p className="mt-1 font-semibold text-[#171717]">
                    {selectedCert.course_title}
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <p className="text-xs text-[#64748B]">Status</p>
                    <Badge
                      variant={
                        selectedCert.status === "issued" ? "success" : "error"
                      }
                      className="mt-1 capitalize"
                    >
                      {selectedCert.status}
                    </Badge>
                  </div>
                  <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3">
                    <p className="text-xs text-[#64748B]">Verification</p>
                    <p className="mt-1 font-semibold text-[#171717]">
                      {selectedCert.verified ? "Verified (PostgreSQL)" : "Revoked"}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </SlideOverDrawer>

          <ConfirmDialog
            open={Boolean(revokeTarget)}
            title="Revoke Certificate"
            description={`Revoke certificate ${revokeTarget?.certificate_code} for ${revokeTarget?.learner_name}?`}
            confirmLabel="Revoke"
            onClose={() => setRevokeTarget(null)}
            onConfirm={() => void handleRevoke()}
          />

          <DataTableShell
            title="Issued Certificates"
            description={`${totalCount} certificates`}
            page={page}
            totalPages={totalPages}
            totalCount={totalCount}
            itemLabelSingular="certificate"
            itemLabelPlural="certificates"
            hasPrevious={page > 1}
            hasNext={page < totalPages}
            onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
            onNextPage={() => setPage((p) => Math.min(totalPages, p + 1))}
          >
            {loading ? (
              <div className="p-4">
                <TableSkeleton rows={5} />
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
                  <tr>
                    <th className="px-5 py-3">Certificate Code</th>
                    <th className="px-4 py-3">Learner</th>
                    <th className="px-4 py-3">Course</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Issued</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0] bg-white">
                  {certificates.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-5 py-12 text-center text-xs text-[#64748B]"
                      >
                        No certificates found.
                      </td>
                    </tr>
                  ) : (
                    certificates.map((cert) => (
                      <tr key={cert.id} className="hover:bg-[#F8FAFC]">
                        <td className="px-5 py-3.5 font-mono text-xs font-semibold">
                          {cert.certificate_code}
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-[#171717]">
                            {cert.learner_name}
                          </p>
                          <p className="text-xs text-[#64748B]">
                            {cert.learner_email}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#64748B]">
                          {cert.course_title}
                        </td>
                        <td className="px-4 py-3.5">
                          <Badge
                            variant={
                              cert.status === "issued" ? "success" : "error"
                            }
                            className="capitalize"
                          >
                            {cert.status}
                          </Badge>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-[#64748B]">
                          {formatShortDate(cert.issued_at)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              onClick={() => setSelectedCert(cert)}
                            >
                              <Eye className="text-[#6D28D9]" />
                              <span>Verify</span>
                            </Button>
                            {cert.status === "issued" && (
                              <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                onClick={() => setRevokeTarget(cert)}
                              >
                                <Ban className="size-3.5 text-red-600" />
                                <span>Revoke</span>
                              </Button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            )}
          </DataTableShell>
        </>
      )}
    </div>
  );
}
