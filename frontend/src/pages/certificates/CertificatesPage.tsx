import { useMemo, useState } from "react";
import {
  Award,
  Ban,
  CheckCircle2,
  Eye,
  FileBadge2,
  Plus,
  RefreshCw,
} from "lucide-react";

import { ConfirmDialog } from "@/components/shared/ConfirmDialog";
import { DataTableShell } from "@/components/shared/DataTableShell";
import { FilterToolbar } from "@/components/shared/FilterToolbar";
import { Modal } from "@/components/shared/Modal";
import { PageHeader } from "@/components/shared/PageHeader";
import { SlideOverDrawer } from "@/components/shared/SlideOverDrawer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { KpiCardGrid, type KpiMetricItem } from "@/components/ui/kpi-card";
import { Select } from "@/components/ui/select";
import { useAuth } from "@/context/useAuth";
import {
  issueDemoCertificate,
  updateDemoCertificateStatus,
  useDemoPlatformStore,
  type DemoUnifiedCertificate,
} from "@/data/demoPlatformStore";
import type { SampleCertificateStatus } from "@/data/sampleData/operations";
import { querySampleCertificateTemplates } from "@/data/sampleData/sampleDataService";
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
  const { user } = useAuth();
  const { courses: courseOptions, certificates: storeCertificates } =
    useDemoPlatformStore();
  const [viewMode, setViewMode] = useState<CertificateViewMode>("issued");
  const [searchInput, setSearchInput] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [statusFilter, setStatusFilter] =
    useState<CertificateStatusFilter>("all");
  const [page, setPage] = useState(1);
  const [selectedCert, setSelectedCert] =
    useState<DemoUnifiedCertificate | null>(null);
  const [revokeTarget, setRevokeTarget] =
    useState<DemoUnifiedCertificate | null>(null);
  const [issueModalOpen, setIssueModalOpen] = useState(false);
  const [issueLearnerName, setIssueLearnerName] = useState("HRX Demo Learner");
  const [issueLearnerEmail, setIssueLearnerEmail] = useState(
    "demo.learner@hrxlms.com"
  );
  const [issueCourseTitle, setIssueCourseTitle] = useState("");
  const [actionMessage, setActionMessage] = useState<string | null>(null);

  const filteredIssuedList = useMemo(() => {
    const q = searchInput.trim().toLowerCase();
    return storeCertificates.filter((cert) => {
      if (courseFilter !== "all" && cert.course_title !== courseFilter) {
        return false;
      }
      if (statusFilter !== "all" && cert.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return (
        cert.certificate_code.toLowerCase().includes(q) ||
        cert.learner_name.toLowerCase().includes(q) ||
        cert.learner_email.toLowerCase().includes(q) ||
        cert.course_title.toLowerCase().includes(q)
      );
    });
  }, [courseFilter, searchInput, statusFilter, storeCertificates]);

  const templatesData = querySampleCertificateTemplates({
    search: searchInput,
    page,
    pageSize: 8,
  });

  const issuedData = useMemo(() => {
    const start = (page - 1) * 8;
    const paged = filteredIssuedList.slice(start, start + 8);
    return {
      count: filteredIssuedList.length,
      results: paged,
      previous: page > 1 ? "prev" : null,
      next: start + 8 < filteredIssuedList.length ? "next" : null,
      summary: {
        totalIssued: storeCertificates.length,
        active: storeCertificates.filter((c) => c.status === "issued").length,
        revoked: storeCertificates.filter((c) => c.status === "revoked").length,
        templatesCount: templatesData.count,
      },
    };
  }, [filteredIssuedList, page, storeCertificates, templatesData.count]);

  const activeSelectedCert = useMemo(
    () =>
      selectedCert
        ? (storeCertificates.find((c) => c.id === selectedCert.id) ?? selectedCert)
        : null,
    [selectedCert, storeCertificates]
  );

  const handleIssueSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const chosenTitle =
      issueCourseTitle ||
      courseOptions[0]?.title ||
      "Complete Web Development Bootcamp";
    const matchedCourse = courseOptions.find((c) => c.title === chosenTitle);
    const created = issueDemoCertificate({
      learnerName: issueLearnerName.trim() || "HRX Demo Learner",
      learnerEmail: issueLearnerEmail.trim() || "demo.learner@hrxlms.com",
      courseTitle: chosenTitle,
      courseId: matchedCourse?.id ?? null,
      actorEmail: user?.email,
    });
    setActionMessage(
      `Issued credential ${created.certificate_code} for ${created.learner_name}.`
    );
    setIssueModalOpen(false);
    setViewMode("issued");
    setPage(1);
  };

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
              type="button"
              size="sm"
              onClick={() => {
                setIssueCourseTitle(courseOptions[0]?.title ?? "");
                setIssueModalOpen(true);
              }}
            >
              <Plus />
              <span>
                {viewMode === "issued" ? "Issue Certificate" : "Issue Certificate"}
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

      {actionMessage && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-lg border border-green-200 bg-green-50 px-4 py-2.5 text-xs font-medium text-[#16A34A]"
        >
          <span>{actionMessage}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-[11px] font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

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
        open={Boolean(activeSelectedCert)}
        onClose={() => setSelectedCert(null)}
        title={
          activeSelectedCert
            ? `Credential Preview · ${activeSelectedCert.certificate_code}`
            : "Credential Preview"
        }
        subtitle={
          activeSelectedCert
            ? `${activeSelectedCert.learner_name} · ${activeSelectedCert.course_title}`
            : undefined
        }
      >
        {activeSelectedCert && (
          <div className="space-y-4 text-sm">
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Recipient</p>
              <p className="mt-1 font-semibold text-[#171717]">
                {activeSelectedCert.learner_name}
              </p>
              <p className="mt-0.5 text-xs text-[#64748B]">
                {activeSelectedCert.learner_email}
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs text-[#64748B]">Issued Date</p>
                <p className="mt-1 font-medium tabular-nums text-[#171717]">
                  {formatShortDate(activeSelectedCert.issued_at)}
                </p>
              </div>
              <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3.5">
                <p className="text-xs text-[#64748B]">Status</p>
                <div className="mt-1">
                  <Badge
                    variant={CERT_STATUS_META[activeSelectedCert.status].variant}
                  >
                    {CERT_STATUS_META[activeSelectedCert.status].label}
                  </Badge>
                </div>
              </div>
            </div>
            <div className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4">
              <p className="text-xs text-[#64748B]">Expiry Date</p>
              <p className="mt-1 tabular-nums text-[#171717]">
                {activeSelectedCert.expires_at
                  ? formatShortDate(activeSelectedCert.expires_at)
                  : "No expiry"}
              </p>
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              {activeSelectedCert.status === "revoked" ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    updateDemoCertificateStatus(
                      activeSelectedCert.id,
                      "issued",
                      user?.email
                    );
                    setActionMessage(
                      `Restored credential ${activeSelectedCert.certificate_code}.`
                    );
                  }}
                >
                  Restore Credential
                </Button>
              ) : (
                <Button
                  type="button"
                  size="sm"
                  variant="destructive"
                  onClick={() => setRevokeTarget(activeSelectedCert)}
                >
                  Revoke Credential
                </Button>
              )}
            </div>
          </div>
        )}
      </SlideOverDrawer>

      <Modal
        open={issueModalOpen}
        onClose={() => setIssueModalOpen(false)}
        title="Issue Demo Certificate"
        subtitle="Generate a verifiable credential record in Demo Mode."
        footer={
          <>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setIssueModalOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" form="issue-cert-form" size="sm">
              Issue Certificate
            </Button>
          </>
        }
      >
        <form id="issue-cert-form" onSubmit={handleIssueSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="cert-learner-name" className="text-xs font-semibold text-[#171717]">
              Learner Name
            </label>
            <Input
              id="cert-learner-name"
              value={issueLearnerName}
              onChange={(e) => setIssueLearnerName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cert-learner-email" className="text-xs font-semibold text-[#171717]">
              Learner Email
            </label>
            <Input
              id="cert-learner-email"
              value={issueLearnerEmail}
              onChange={(e) => setIssueLearnerEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="cert-course" className="text-xs font-semibold text-[#171717]">
              Course
            </label>
            <Select
              id="cert-course"
              value={issueCourseTitle}
              onChange={(e) => setIssueCourseTitle(e.target.value)}
            >
              {courseOptions.map((c) => (
                <option key={c.id} value={c.title}>
                  {c.title}
                </option>
              ))}
            </Select>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(revokeTarget)}
        onClose={() => setRevokeTarget(null)}
        onConfirm={() => {
          if (revokeTarget) {
            updateDemoCertificateStatus(
              revokeTarget.id,
              "revoked",
              user?.email
            );
            setActionMessage(
              `Revoked credential ${revokeTarget.certificate_code} (${revokeTarget.learner_name}).`
            );
          }
          setRevokeTarget(null);
        }}
        title="Revoke Certificate"
        description={
          revokeTarget
            ? `Revoke credential ${revokeTarget.certificate_code} issued to ${revokeTarget.learner_name}?`
            : "Revoke certificate?"
        }
        confirmLabel="Revoke Credential"
        tone="destructive"
      />

      <DataTableShell
        title={
          viewMode === "issued"
            ? "Issued Credentials Registry"
            : "Certificate Templates"
        }
        description={`${activeData.count} ${
          activeData.count === 1 ? "record" : "records"
        } matching filters`}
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
        <table className="block w-full text-left text-sm lg:table">
          <thead className="hidden border-b border-[#E2E8F0] bg-[#F8FAFC] text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:table-header-group">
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
          <tbody className="block space-y-3 bg-[#F8FAFC]/60 p-3 lg:table-row-group lg:space-y-0 lg:divide-y lg:divide-[#E2E8F0] lg:bg-white lg:p-0">
            {activeData.results.length === 0 ? (
              <tr className="block rounded-xl border border-[#E2E8F0] bg-white lg:table-row lg:rounded-none lg:border-0">
                <td
                  colSpan={viewMode === "issued" ? 7 : 6}
                  className="block px-5 py-14 text-center lg:table-cell"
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
                    className="block rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition-colors hover:bg-[#F8FAFC] lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none"
                  >
                    <td className="flex items-center justify-between gap-2 pb-1.5 font-mono text-xs font-semibold text-[#171717] lg:table-cell lg:px-5 lg:py-3.5">
                      <span className="font-sans text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Code
                      </span>
                      <span>{cert.certificate_code}</span>
                    </td>
                    <td className="block py-1.5 lg:table-cell lg:px-4 lg:py-3.5">
                      <p className="font-semibold text-[#171717]">
                        {cert.learner_name}
                      </p>
                      <p className="text-xs text-[#64748B]">
                        {cert.learner_email}
                      </p>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 text-xs font-medium text-[#171717] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Course
                      </span>
                      <span className="truncate">{cert.course_title}</span>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 text-xs tabular-nums text-[#64748B] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Issued
                      </span>
                      <span>{formatShortDate(cert.issued_at)}</span>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 text-xs tabular-nums text-[#64748B] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Expiry
                      </span>
                      <span>
                        {cert.expires_at
                          ? formatShortDate(cert.expires_at)
                          : "No expiry"}
                      </span>
                    </td>
                    <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                      <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                        Status
                      </span>
                      <Badge variant={statusMeta.variant}>
                        {statusMeta.label}
                      </Badge>
                    </td>
                    <td className="block border-t border-[#E2E8F0] pt-2.5 text-right lg:table-cell lg:border-0 lg:px-5 lg:py-3.5">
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
                  className="block rounded-xl border border-[#E2E8F0] bg-white p-3.5 shadow-2xs transition-colors hover:bg-[#F8FAFC] lg:table-row lg:rounded-none lg:border-0 lg:p-0 lg:shadow-none"
                >
                  <td className="block pb-1.5 font-semibold text-[#171717] lg:table-cell lg:px-5 lg:py-3.5">
                    {tpl.name}
                  </td>
                  <td className="flex items-center justify-between gap-2 py-1 text-xs text-[#171717] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                    <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                      Course Scope
                    </span>
                    <span>{tpl.course_scope}</span>
                  </td>
                  <td className="flex items-center justify-between gap-2 py-1 text-xs text-[#64748B] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                    <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                      Signatory
                    </span>
                    <span>{tpl.signatory_name}</span>
                  </td>
                  <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                    <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                      Auto-Issue
                    </span>
                    <Badge variant={tpl.auto_issue ? "brand" : "outline"}>
                      {tpl.auto_issue ? "Enabled" : "Manual"}
                    </Badge>
                  </td>
                  <td className="flex items-center justify-between gap-2 py-1 lg:table-cell lg:px-4 lg:py-3.5">
                    <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                      Status
                    </span>
                    <Badge
                      variant={
                        tpl.status === "active" ? "success" : "secondary"
                      }
                    >
                      {tpl.status === "active" ? "Active" : "Inactive"}
                    </Badge>
                  </td>
                  <td className="flex items-center justify-between gap-2 py-1 text-xs tabular-nums text-[#64748B] lg:table-cell lg:px-4 lg:py-3.5 lg:text-sm">
                    <span className="text-[11px] font-semibold tracking-wider text-[#64748B] uppercase lg:hidden">
                      Updated
                    </span>
                    <span>{formatShortDate(tpl.updated_at)}</span>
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
