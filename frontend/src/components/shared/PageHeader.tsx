import type { ReactNode } from "react";

interface PageHeaderProps {
  eyebrow?: string;
  title: string;
  description: string;
  actions?: ReactNode;
}

/** Consistent top page title block shared across Super Admin and Learner pages. */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: PageHeaderProps) {
  return (
    <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
      <div className="space-y-1">
        {eyebrow && (
          <p className="text-[11px] font-bold tracking-[0.12em] text-[#6D28D9] uppercase">
            {eyebrow}
          </p>
        )}
        <h1 className="text-2xl font-extrabold tracking-tight text-[#171717] sm:text-[28px]">
          {title}
        </h1>
        <p className="text-sm text-[#64748B]">{description}</p>
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
      )}
    </div>
  );
}