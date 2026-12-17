import { useState } from "react";
import {
  Award,
  Ban,
  CheckCircle2,
  Eye,
  FileBadge2,
  Plus,
  RefreshCw,
} from "lucide-react";

import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar } from "@/components/shared/FilterToolbar";
import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import {
  SampleDataBadge,
  SampleDataNotice,
} from "@/components/ui/sample-data-badge";
import { Select } from "@/components/ui/select";
import type {
  SampleCertificateRecord,
  SampleCertificateStatus,
} from "@/data/sampleData/operations";
import {
  querySampleCertificates,
  querySampleCertificateTemplates,
  querySampleCourses,
} from "@/data/sampleData/sampleDataService";
import { formatCount, formatShortDate } from "@/lib/formatters";
import { cn } from "@/lib/utils";

type CertificateViewMode = "issued" | "templates";
type CertificateStatusFilter = "all" | SampleCertificateStatus;

const STATUS_TABS: readonly { value: CertificateStatusFilter; label: string }[] =
  [
    { value: "all", label: "All" },
    { value: "issued", label: "Issued" },
    { value: "revoked", label: "Revoked" },
    { value: "expired", label: "Expired" },
  ];

const CERT_STATUS_META: Record<
  SampleCertificateStatus,
  { label: string; variant: "success" | "error" | "warning" }
> = {
  issued: { label: "Issued", variant: "success" },
  revoked: { label: "Revoked", variant: "error" },
  expired: { label: "Expired", variant: "warning" },
};

export function CertificatesPage() {
  const [viewMode, setViewMode] = useState<CertificateViewMode>("issued");
  const [searchInput, setSearchInput] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [statusFilter, setStatusFilter] =
    useState<CertificateStatusFilter>("all");
  const [page, setPage] = useState(1);
  const [selectedCert, setSelectedCert] =
    useState<SampleCertificateRecord | null>(null);

  const courseOptions = querySampleCourses({ page: 1, pageSize: 100 }).results;
  const issuedData = querySampleCertificates({
    search: searchInput,
    courseTitle: courseFilter,
    status: statusFilter,
    page,
    pageSize: 8,
  });
  const templatesData = querySampleCertificateTemplates({
    search: searchInput,
    page,
    pageSize: 8,
  });

  const activeData = viewMode === "issued" ? issuedData : templatesData;
  const totalPages = Math.max(1, Math.ceil(activeData.count / 8));
  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    courseFilter !== "all" ||
    statusFilter !== "all";

  const certificateKpis: KpiMetricItem[] = [
    {
      id: "total-issued",
      label: "Total Issued",
      value: formatCount(issuedData.summary.totalIssued) ?? "--",
      caption: "Learner credentials",
      icon: Award,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "active-credentials",
      label: "Active Credentials",
      value: formatCount(issuedData.summary.active) ?? "--",
      caption: "Valid & verifiable",
      icon: CheckCircle2,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "revoked-credentials",
      label: "Revoked",
      value: formatCount(issuedData.summary.revoked) ?? "--",
      caption: "Invalidated records",
      icon: Ban,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
    {
      id: "certificate-templates",
      label: "Active Templates",
      value: formatCount(issuedData.summary.templatesCount) ?? "--",
      caption: "Configured layouts",
      icon: FileBadge2,
      badgeText: "Sample Data",
      badgeVariant: "warning",
      isAvailable: true,
    },
  ];

  const handleClearFilters = () => {
    setSearchInput("");
    setCourseFilter("all");
    setStatusFilter("all");
    setPage(1);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="HRX LMS · Credential Governance"
        title="Certificates"
        description="Manage credential templates, automated issuance rules, verification codes, and revocation audits."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setPage(1)}>
              <RefreshCw className="text-[#6D28D9]" />
              <span>Refresh</span>
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled
              title="Backend certificates API pending"
            >
              <Plus />
              <span>
                {viewMode === "issued" ? "Issue Certificate" : "New Template"}
              </span>
            </Button>
          </>
        }
      />

      <KpiCardGrid
        items={certificateKpis}
        ariaLabel="Certificates summary metrics"
        showInlineBadges={false}
      />

      <SampleDataNotice
        endpoint="/api/v1/certificates/"
        summaryText="Displaying sample certificate IDs, credential statuses, and templates in frontend memory only — never written to Django or PostgreSQL."
      />

      <FilterToolbar
        topSlot={
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] pb-3">
            <div
              role="tablist"
              aria-label="Certificate workspace view"
              className="flex flex-wrap items-center gap-4"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "issued"}
                onClick={() => {
                  setViewMode("issued");
                  setPage(1);
                }}
                className={cn(
                  "border-b-2 pb-2 text-xs font-semibold transition-colors",
                  viewMode === "issued"
                    ? "border-[#6D28D9] text-[#6D28D9]"
                    : "border-transparent text-[#64748B] hover:text-[#171717]"
                )}
              >
                Issued Certificates
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === "templates"}
                onClick={() => {
                  setViewMode("templates");
                  setPage(1);
                }}
                className={cn(
                  "border-b-2 pb-2 text-xs font-semibold transition-colors",
                  viewMode === "templates"
                    ? "border-[#6D28D9] text-[#6D28D9]"
                    : "border-transparent text-[#64748B] hover:text-[#171717]"
                )}
              >
                Credential Templates
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="success">Issued</Badge>
              <Badge variant="error">Revoked</Badge>
              <Badge variant="warning">Expired</Badge>
            </div>
          </div>
        }
        searchValue={searchInput}
        onSearchChange={(val) => {
          setSearchInput(val);
          setPage(1);
        }}
        searchPlaceholder={
          viewMode === "issued"
            ? "Search code, learner, or course..."
            : "Search template name or signatory..."
        }
        searchAriaLabel="Search certificates"
        clearAriaLabel="Clear certificate search"
        tabs={viewMode === "issued" ? STATUS_TABS : undefined}
        activeTab={statusFilter}
        onTabChange={
          viewMode === "issued"
            ? (next) => {
                setStatusFilter(next);
                setPage(1);
              }
            : undefined
        }
        tabsAriaLabel="Certificate status filter"
        extraControls={
          viewMode === "issued" ? (
            <div className="w-full sm:w-56">
              <Select
                aria-label="Filter certificates by course"
                value={courseFilter}
                onChange={(e) => {
                  setCourseFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All Courses</option>
                {courseOptions.map((course) => (
                  <option key={course.id} value={course.title}>
                    {course.title}
                  </option>
                ))}
              </Select>
            </div>
          ) : undefined
        }
      />

      <SlideOverDrawer
        open={Boolean(selectedCert)}
        onClose={() => setSelectedCert(null)}
        title={
          selectedCert
            ? `Credential Preview · ${selectedCert.certificate_code}`
            : "Credential Preview"
        }
        subtitle={
          selectedCert
            ? `${selectedCert.learner_name} · ${selectedCert.course_title}`
            : undefined
        }
        headerBadge={<SampleDataBadge />}
      >
        {selectedCert && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Recipient</p>
              <p className="mt-1 font-semibold text-[#171717]">
                {selectedCert.learner_name}
              </p>
              <p className="mt-0.5 text-xs text-[#64748B]">
                {selectedCert.learner_email}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs text-[#64748B]">Issued Date</p>
                <p className="mt-1 font-medium tabular-nums text-[#171717]">
                  {formatShortDate(selectedCert.issued_at)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs text-[#64748B]">Status</p>
                <div className="mt-1">
                  <Badge variant={CERT_STATUS_META[selectedCert.status].variant}>
                    {CERT_STATUS_META[selectedCert.status].label}
                  </Badge>
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Expiry Date</p>
              <p className="mt-1 tabular-nums text-[#171717]">
                {selectedCert.expires_at
                  ? formatShortDate(selectedCert.expires_at)
                  : "No expiry"}
              </p>
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <DataTableShell
        title={
          viewMode === "issued"
            ? "Issued Credentials Registry"
            : "Certificate Templates"
        }
        description={`${activeData.count} ${
          activeData.count === 1 ? "record" : "records"
        } matching filters`}
        headerBadge={<SampleDataBadge />}
        page={page}
        totalPages={totalPages}
        totalCount={activeData.count}
        itemLabelSingular="record"
        itemLabelPlural="records"
        hasPrevious={Boolean(activeData.previous) && page > 1}
        hasNext={Boolean(activeData.next)}
        onPreviousPage={() => setPage((p) => Math.max(1, p - 1))}
        onNextPage={() => setPage((p) => p + 1)}
      >
        <table className="w-full min-w-[800px] text-left text-sm">
          <thead className="border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase">
            {viewMode === "issued" ? (
              <tr>
                <th className="px-5 py-3">Certificate Code</th>
                <th className="px-4 py-3">Learner</th>
                <th className="px-4 py-3">Course</th>
                <th className="px-4 py-3">Issued</th>
                <th className="px-4 py-3">Expiry</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            ) : (
              <tr>
                <th className="px-5 py-3">Template Name</th>
                <th className="px-4 py-3">Course Scope</th>
                <th className="px-4 py-3">Signatory</th>
                <th className="px-4 py-3">Auto-Issue</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Updated</th>
              </tr>
            )}
          </thead>
          <tbody className="divide-y divide-[#E2E8F0] bg-white">
            {activeData.results.length === 0 ? (
              <tr>
                <td
                  colSpan={viewMode === "issued" ? 7 : 6}
                  className="px-5 py-14 text-center"
                >
                  <div className="mx-auto flex max-w-md flex-col items-center space-y-2.5">
                    <div className="flex size-11 items-center justify-center rounded-xl border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]">
                      <Award className="size-5" />
                    </div>
                    <h2 className="text-sm font-semibold text-[#171717]">
                      No sample certificate records match your filters
                    </h2>
                    {hasActiveFilters && (
                      <Button
                        variant="outline"
                        size="xs"
                        onClick={handleClearFilters}
                      >
                        Clear Filters
                      </Button>
                    )}
                  </div>
                </td>
              </tr>
            ) : viewMode === "issued" ? (
              issuedData.results.map((cert) => {
                const statusMeta = CERT_STATUS_META[cert.status];
                return (
                  <tr
                    key={cert.id}
                    className="transition-colors hover:bg-[#F8FAFC]"
                  >
                    <td className="px-5 py-3.5 font-mono text-xs font-semibold text-[#171717]">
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
                    <td className="px-4 py-3.5 font-medium text-[#171717]">
                      {cert.course_title}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-[#64748B]">
                      {formatShortDate(cert.issued_at)}
                    </td>
                    <td className="px-4 py-3.5 tabular-nums text-[#64748B]">
                      {cert.expires_at
                        ? formatShortDate(cert.expires_at)
                        : "No expiry"}
                    </td>
                    <td className="px-4 py-3.5">
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="xs"
                        onClick={() => setSelectedCert(cert)}
                      >
                        <Eye className="text-[#6D28D9]" />
                        <span>Verify</span>
                      </Button>
                    </td>
                  </tr>
                );
              })
            ) : (
              templatesData.results.map((tpl) => (
                <tr
                  key={tpl.id}
                  className="transition-colors hover:bg-[#F8FAFC]"
                >
                  <td className="px-5 py-3.5 font-semibold text-[#171717]">
                    {tpl.name}
                  </td>
                  <td className="px-4 py-3.5 text-[#171717]">
                    {tpl.course_scope}
                  </td>
                  <td className="px-4 py-3.5 text-[#64748B]">
                    {tpl.signatory_name}
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge variant={tpl.auto_issue ? "brand" : "outline"}>
                      {tpl.auto_issue ? "Enabled" : "Manual"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5">
                    <Badge
                      variant={
                        tpl.status === "active" ? "success" : "secondary"
                      }
                    >
                      {tpl.status === "active" ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                  <td className="px-4 py-3.5 tabular-nums text-[#64748B]">
                    {formatShortDate(tpl.updated_at)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </DataTableShell>
    </div>
  );
}
