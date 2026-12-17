import type { ReactNode } from "react";
import { Search, X } from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export interface FilterTabOption<T extends string> {
  value: T;
  label: string;
}

interface FilterToolbarProps<T extends string> {
  searchValue: string;
  onSearchChange: (next: string) => void;
  searchPlaceholder: string;
  searchAriaLabel: string;
  clearAriaLabel?: string;
  tabs?: readonly FilterTabOption<T>[];
  activeTab?: T;
  onTabChange?: (next: T) => void;
  tabsAriaLabel?: string;
  extraControls?: ReactNode;
  topSlot?: ReactNode;
}

/** Unified search + select + segmented filter bar with symmetric card padding. */
export function FilterToolbar<T extends string>({
  searchValue,
  onSearchChange,
  searchPlaceholder,
  searchAriaLabel,
  clearAriaLabel = "Clear search",
  tabs,
  activeTab,
  onTabChange,
  tabsAriaLabel = "Status filter",
  extraControls,
  topSlot,
}: FilterToolbarProps<T>) {
  return (
    <Card className="py-0">
      <CardContent className="space-y-4 p-4">
        {topSlot}
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative w-full sm:max-w-xs">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-[#64748B]" />
              <Input
                type="search"
                aria-label={searchAriaLabel}
                placeholder={searchPlaceholder}
                value={searchValue}
                onChange={(e) => onSearchChange(e.target.value)}
                className="pr-9 pl-9"
              />
              {searchValue && (
                <button
                  type="button"
                  aria-label={clearAriaLabel}
                  onClick={() => onSearchChange("")}
                  className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-[#64748B] hover:text-[#171717]"
                >
                  <X className="size-3.5" />
                </button>
              )}
            </div>
            {extraControls}
          </div>

          {tabs && tabs.length > 0 && onTabChange && (
            <div
              role="group"
              aria-label={tabsAriaLabel}
              className="inline-flex w-fit flex-wrap items-center gap-1 rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] p-1"
            >
              {tabs.map((tab) => {
                const isActive = activeTab === tab.value;
                return (
                  <button
                    key={tab.value}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => onTabChange(tab.value)}
                    className={cn(
                      "rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                      isActive
                        ? "bg-[#6D28D9] text-white shadow-2xs"
                        : "text-[#64748B] hover:bg-white hover:text-[#171717]"
                    )}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
}