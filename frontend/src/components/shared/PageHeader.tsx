import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description: string;
  badge?: string;
  actions?: ReactNode;
}

/** Compact, clean page header shared across Super Admin and Learner horizontal portal views. */
export function PageHeader({
  eyebrow,
  title,
  description,
  badge,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col justify-between gap-3 border-b border-[#E2E8F0] pb-4 sm:flex-row sm:items-center">
      <div className="min-w-0 space-y-0.5">
        {eyebrow && (
          <p className="text-[11px] font-semibold tracking-wider text-[#6D28D9] uppercase">
            {eyebrow}
          </p>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight text-[#171717] sm:text-[22px]">
            {title}
          </h1>
          {badge && (
            <span className="rounded-full bg-[#F5F3FF] px-2.5 py-0.5 text-xs font-semibold text-[#6D28D9]">
              {badge}
            </span>
          )}
        </div>
        <p className="max-w-2xl text-[13px] text-[#64748B]">{description}</p>
      </div>

      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </div>
  );
}
