import { useEffect, type ButtonHTMLAttributes, type ReactNode } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Info,
  X,
  XCircle,
  type LucideIcon,
} from "lucide-react";

import { dismissSaToast, useSaToasts } from "@/super-admin/store/superAdminStore";
import type { SaRecordSource } from "@/super-admin/types";

export function saCn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

export type SaBadgeTone = "neutral" | "accent" | "success" | "warning" | "danger" | "info" | "violet";

export function SaBadge({
  children,
  tone = "neutral",
  className,
}: {
  children: ReactNode;
  tone?: SaBadgeTone;
  className?: string;
}) {
  const tones: Record<SaBadgeTone, string> = {
    neutral: "bg-slate-100 text-slate-700 border-slate-200",
    accent: "bg-indigo-50 text-indigo-700 border-indigo-200",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200",
    warning: "bg-amber-50 text-amber-800 border-amber-200",
    danger: "bg-red-50 text-red-700 border-red-200",
    info: "bg-sky-50 text-sky-700 border-sky-200",
    violet: "bg-violet-50 text-violet-700 border-violet-200",
  };
  return (
    <span
      className={saCn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap",
        tones[tone],
        className
      )}
    >
      {children}
    </span>
  );
}

export function SaSourceBadge({ source }: { source: SaRecordSource }) {
  if (source === "live_api") return <SaBadge tone="success">Live API</SaBadge>;
  if (source === "recorded_session") return <SaBadge tone="info">Session Action</SaBadge>;
  return <SaBadge tone="warning">Demo Data</SaBadge>;
}

export function SaStatusBadge({ status }: { status: string }) {
  const norm = status.toLowerCase();
  let tone: SaBadgeTone = "neutral";
  if (["active", "published", "approved", "completed", "resolved", "issued", "success", "validated"].includes(norm)) {
    tone = "success";
  } else if (["pending", "pending_approval", "under_review", "expiring", "trial", "in_progress", "scheduled", "waiting_for_response", "warning", "monitored"].includes(norm)) {
    tone = "warning";
  } else if (["rejected", "suspended", "expired", "revoked", "escalated", "reported", "failed", "critical", "blocked", "high"].includes(norm)) {
    tone = "danger";
  } else if (["open", "upcoming", "info"].includes(norm)) {
    tone = "info";
  } else if (["draft", "inactive", "closed", "archived", "unpublished"].includes(norm)) {
    tone = "neutral";
  }
  return <SaBadge tone={tone}>{status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}</SaBadge>;
}

export function SaButton({
  variant = "primary",
  size = "md",
  className,
  children,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "outline" | "danger" | "ghost";
  size?: "sm" | "md";
}) {
  const variants = {
    primary: "bg-indigo-600 text-white border border-indigo-600 hover:bg-indigo-700 disabled:opacity-50",
    secondary: "bg-slate-900 text-white border border-slate-900 hover:bg-slate-800 disabled:opacity-50",
    outline: "bg-white text-slate-700 border border-slate-300 hover:bg-slate-50 disabled:opacity-50",
    danger: "bg-red-600 text-white border border-red-600 hover:bg-red-700 disabled:opacity-50",
    ghost: "bg-transparent text-slate-600 border border-transparent hover:bg-slate-100 hover:text-slate-900",
  };
  const sizes = {
    sm: "px-2.5 py-1.5 text-xs rounded-lg gap-1.5",
    md: "px-3.5 py-2 text-xs font-semibold rounded-lg gap-1.5",
  };
  return (
    <button
      {...props}
      className={saCn(
        "inline-flex items-center justify-center font-semibold transition-colors cursor-pointer disabled:cursor-not-allowed whitespace-nowrap",
        variants[variant],
        sizes[size],
        className
      )}
    >
      {children}
    </button>
  );
}

export function SaPageHeader({
  eyebrow = "HRX SOFTWARE SOLUTION · Super Admin",
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wider text-indigo-600">
          {eyebrow}
        </p>
        <h1 className="mt-0.5 text-2xl font-bold tracking-tight text-slate-900">
          {title}
        </h1>
        <p className="mt-1 text-sm text-slate-500">{description}</p>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 sa-no-print">{actions}</div>}
    </div>
  );
}

export function SaNoticeBanner({
  tone = "info",
  title,
  children,
}: {
  tone?: "info" | "warning" | "success";
  title: string;
  children: ReactNode;
}) {
  const styles = {
    info: "border-indigo-200 bg-indigo-50/70 text-indigo-900",
    warning: "border-amber-200 bg-amber-50/80 text-amber-900",
    success: "border-emerald-200 bg-emerald-50/80 text-emerald-900",
  };
  const Icon = tone === "warning" ? AlertTriangle : tone === "success" ? CheckCircle2 : Info;
  return (
    <div className={saCn("flex items-start gap-2.5 rounded-xl border px-3.5 py-2.5 text-xs", styles[tone])}>
      <Icon className="mt-0.5 size-4 shrink-0" />
      <div className="leading-relaxed">
        <span className="font-bold">{title}: </span>
        <span>{children}</span>
      </div>
    </div>
  );
}

export function SaKpiCard({
  label,
  value,
  sublabel,
  icon: Icon,
  tone = "accent",
  badge,
  onClick,
}: {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: LucideIcon;
  tone?: "accent" | "success" | "warning" | "danger" | "violet" | "info";
  badge?: ReactNode;
  onClick?: () => void;
}) {
  const iconBg = {
    accent: "bg-indigo-50 text-indigo-600",
    success: "bg-emerald-50 text-emerald-600",
    warning: "bg-amber-50 text-amber-600",
    danger: "bg-red-50 text-red-600",
    violet: "bg-violet-50 text-violet-600",
    info: "bg-sky-50 text-sky-600",
  };
  const inner = (
    <>
      <div className="flex items-start justify-between gap-2">
        <span className="text-xs font-semibold text-slate-500">{label}</span>
        <span className={saCn("flex size-8 shrink-0 items-center justify-center rounded-lg", iconBg[tone])}>
          <Icon className="size-4" />
        </span>
      </div>
      <div className="mt-2 flex items-baseline justify-between gap-2">
        <span className="text-2xl font-bold tracking-tight text-slate-900">{value}</span>
        {badge}
      </div>
      {sublabel && <p className="mt-1 text-[11px] text-slate-500">{sublabel}</p>}
    </>
  );
  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="sa-surface sa-surface-hover w-full p-4 text-left cursor-pointer"
      >
        {inner}
      </button>
    );
  }
  return <div className="sa-surface p-4">{inner}</div>;
}

export function SaModal({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  maxWidth = "max-w-xl",
}: {
  open: boolean;
  title: string;
  description?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  maxWidth?: string;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/45 p-4 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={saCn("flex max-h-[90vh] w-full flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl", maxWidth)}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-slate-900">{title}</h2>
            {description && <p className="mt-0.5 text-xs text-slate-500">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function SaDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
  footer,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/35 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="flex h-full w-full max-w-lg flex-col border-l border-slate-200 bg-white shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="min-w-0">
            <h2 className="truncate text-base font-bold text-slate-900">{title}</h2>
            {subtitle && <p className="mt-0.5 truncate text-xs text-slate-500">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer && (
          <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}

export function SaConfirmDialog({
  open,
  title,
  message,
  confirmLabel = "Confirm",
  tone = "primary",
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  tone?: "primary" | "danger";
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <SaModal
      open={open}
      title={title}
      onClose={onCancel}
      maxWidth="max-w-md"
      footer={
        <>
          <SaButton variant="outline" onClick={onCancel}>
            Cancel
          </SaButton>
          <SaButton variant={tone === "danger" ? "danger" : "primary"} onClick={onConfirm}>
            {confirmLabel}
          </SaButton>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-slate-600">{message}</p>
    </SaModal>
  );
}

export function SaEmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="sa-surface flex flex-col items-center justify-center px-6 py-12 text-center">
      <div className="flex size-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600">
        <Icon className="size-6" />
      </div>
      <h3 className="mt-3 text-sm font-bold text-slate-900">{title}</h3>
      <p className="mt-1 max-w-sm text-xs text-slate-500">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function SaPagination({
  page,
  totalPages,
  totalItems,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  totalItems: number;
  onPageChange: (next: number) => void;
}) {
  if (totalItems === 0) return null;
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-xs text-slate-500">
      <span>
        Showing page <strong className="text-slate-900">{page}</strong> of{" "}
        <strong className="text-slate-900">{totalPages}</strong> ({totalItems} records)
      </span>
      <div className="flex items-center gap-1.5">
        <SaButton
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft className="size-3.5" />
          Prev
        </SaButton>
        <SaButton
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          Next
          <ChevronRight className="size-3.5" />
        </SaButton>
      </div>
    </div>
  );
}

export function SaToastContainer() {
  const items = useSaToasts();
  if (items.length === 0) return null;
  return (
    <div className="fixed right-4 bottom-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2 sa-no-print">
      {items.map((toast) => {
        const icon =
          toast.type === "success" ? (
            <CheckCircle2 className="size-4 shrink-0 text-emerald-600" />
          ) : toast.type === "error" ? (
            <XCircle className="size-4 shrink-0 text-red-600" />
          ) : toast.type === "warning" ? (
            <AlertTriangle className="size-4 shrink-0 text-amber-600" />
          ) : (
            <Info className="size-4 shrink-0 text-indigo-600" />
          );
        return (
          <div
            key={toast.id}
            role="status"
            className="flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white p-3 shadow-lg"
          >
            <div className="mt-0.5">{icon}</div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900">{toast.title}</p>
              {toast.message && <p className="mt-0.5 text-[11px] text-slate-500">{toast.message}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismissSaToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              <X className="size-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
