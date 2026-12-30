import { useState } from "react";

import { formatInr, formatNumberIn } from "@/super-admin/utils/currency";

export interface SaChartDatum {
  label: string;
  value: number;
  secondary?: number;
  color?: string;
}

export interface SaStackedBarSeries {
  key: string;
  label: string;
  color: string;
}

export interface SaStackedBarDatum {
  label: string;
  values: Record<string, number>;
}

function formatChartValue(v: number, prefix = "", suffix = ""): string {
  if (prefix === "₹") {
    return `${formatInr(v)}${suffix}`;
  }
  return `${prefix}${formatNumberIn(v)}${suffix}`;
}

export function SaBarChart({
  data,
  height = 200,
  barColor = "#4F46E5",
  valuePrefix = "",
  valueSuffix = "",
  ariaLabel,
  emptyText = "No data available for the selected period.",
}: {
  data: SaChartDatum[];
  height?: number;
  barColor?: string;
  valuePrefix?: string;
  valueSuffix?: string;
  ariaLabel: string;
  emptyText?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const total = data.reduce((acc, d) => acc + d.value, 0);

  if (data.length === 0 || total === 0) {
    return (
      <div
        role="img"
        aria-label={ariaLabel}
        className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-xs text-slate-500"
        style={{ height }}
      >
        {emptyText}
      </div>
    );
  }

  const maxVal = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="w-full" role="img" aria-label={ariaLabel}>
      <div className="flex items-end gap-2 pt-7" style={{ height }}>
        {data.map((item, idx) => {
          const pct = item.value > 0 ? Math.max(5, Math.round((item.value / maxVal) * 100)) : 2;
          const isHov = hovered === idx;
          return (
            <div
              key={item.label}
              className="relative flex h-full flex-1 flex-col items-center justify-end"
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
            >
              {isHov && (
                <div className="absolute -top-2 z-10 whitespace-nowrap rounded-md bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white shadow">
                  {item.label}: {formatChartValue(item.value, valuePrefix, valueSuffix)}
                </div>
              )}
              <div
                className="w-full max-w-[40px] rounded-t-md transition-all duration-200"
                style={{
                  height: `${pct}%`,
                  backgroundColor: item.value > 0 ? (item.color ?? barColor) : "#e2e8f0",
                  opacity: hovered === null || isHov ? 1 : 0.65,
                }}
              />
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-2 border-t border-slate-100 pt-2">
        {data.map((item) => (
          <span
            key={item.label}
            className="flex-1 truncate text-center text-[10px] font-medium text-slate-500"
          >
            {item.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function SaStackedBarChart({
  data,
  series,
  height = 220,
  valuePrefix = "₹",
  valueSuffix = "",
  ariaLabel,
  emptyText = "No revenue records found for the selected filters.",
}: {
  data: SaStackedBarDatum[];
  series: SaStackedBarSeries[];
  height?: number;
  valuePrefix?: string;
  valueSuffix?: string;
  ariaLabel: string;
  emptyText?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const totals = data.map((d) =>
    series.reduce((sum, s) => sum + (d.values[s.key] ?? 0), 0)
  );
  const grandTotal = totals.reduce((a, b) => a + b, 0);

  if (data.length === 0 || grandTotal === 0) {
    return (
      <div
        role="img"
        aria-label={ariaLabel}
        className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-xs text-slate-500"
        style={{ height }}
      >
        {emptyText}
      </div>
    );
  }

  const maxTotal = Math.max(1, ...totals);

  return (
    <div className="w-full" role="img" aria-label={ariaLabel}>
      <div className="flex items-end gap-3 pt-8" style={{ height }}>
        {data.map((item, idx) => {
          const barTotal = totals[idx];
          const barHeightPct = barTotal > 0 ? Math.max(6, (barTotal / maxTotal) * 100) : 2;
          const isHov = hovered === idx;
          return (
            <div
              key={item.label}
              className="relative flex h-full flex-1 flex-col items-center justify-end"
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
            >
              {isHov && (
                <div className="absolute -top-6 z-20 min-w-[155px] rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-2 text-[10px] text-white shadow-xl">
                  <p className="mb-1 font-bold text-slate-200">{item.label}</p>
                  {series.map((s) => (
                    <div key={s.key} className="flex items-center justify-between gap-3">
                      <span className="inline-flex items-center gap-1.5 text-slate-300">
                        <span
                          className="size-1.5 rounded-full"
                          style={{ backgroundColor: s.color }}
                        />
                        {s.label}
                      </span>
                      <span className="font-semibold">
                        {formatChartValue(item.values[s.key] ?? 0, valuePrefix, valueSuffix)}
                      </span>
                    </div>
                  ))}
                  <div className="mt-1 flex items-center justify-between border-t border-slate-700 pt-1 font-bold">
                    <span>Total</span>
                    <span>{formatChartValue(barTotal, valuePrefix, valueSuffix)}</span>
                  </div>
                </div>
              )}
              <div
                className="flex w-full max-w-[48px] flex-col-reverse overflow-hidden rounded-t-lg transition-opacity duration-150"
                style={{
                  height: `${barHeightPct}%`,
                  opacity: hovered === null || isHov ? 1 : 0.6,
                }}
              >
                {barTotal === 0 ? (
                  <div className="h-full w-full bg-slate-200" />
                ) : (
                  series.map((s) => {
                    const val = item.values[s.key] ?? 0;
                    if (val <= 0) return null;
                    const segPct = (val / barTotal) * 100;
                    return (
                      <div
                        key={s.key}
                        style={{ height: `${segPct}%`, backgroundColor: s.color }}
                      />
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 flex gap-3 border-t border-slate-100 pt-2">
        {data.map((item) => (
          <span
            key={item.label}
            className="flex-1 truncate text-center text-[10px] font-medium text-slate-500"
          >
            {item.label}
          </span>
        ))}
      </div>
      <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-600">
        {series.map((s) => (
          <span key={s.key} className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2.5 rounded-sm" style={{ backgroundColor: s.color }} />
            {s.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function SaLineChart({
  data,
  height = 200,
  stroke = "#4F46E5",
  secondaryStroke = "#0D9488",
  ariaLabel,
  primaryLabel = "Primary",
  secondaryLabel = "Secondary",
  valuePrefix = "",
  valueSuffix = "",
  emptyText = "No trend records available for the selected period.",
}: {
  data: SaChartDatum[];
  height?: number;
  stroke?: string;
  secondaryStroke?: string;
  ariaLabel: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  valuePrefix?: string;
  valueSuffix?: string;
  emptyText?: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const width = 520;
  const padX = 28;
  const padY = 20;
  const hasSecondary = data.some((d) => typeof d.secondary === "number");
  const hasAnyValue = data.some((d) => d.value > 0 || (d.secondary ?? 0) > 0);

  if (data.length === 0 || !hasAnyValue) {
    return (
      <div
        role="img"
        aria-label={ariaLabel}
        className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-xs text-slate-500"
        style={{ height }}
      >
        {emptyText}
      </div>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.secondary ?? 0))
  );
  const stepX = data.length > 1 ? (width - padX * 2) / (data.length - 1) : 0;

  const toX = (i: number) => (data.length > 1 ? padX + i * stepX : width / 2);
  const toY = (v: number) => height - padY - (v / maxVal) * (height - padY * 2);
  const primaryPoints = data.map((d, i) => `${toX(i)},${toY(d.value)}`).join(" ");
  const secondaryPoints = hasSecondary
    ? data.map((d, i) => `${toX(i)},${toY(d.secondary ?? 0)}`).join(" ")
    : "";

  const areaPath =
    data.length > 1
      ? `M ${toX(0)},${height - padY} L ${data
        .map((d, i) => `${toX(i)},${toY(d.value)}`)
        .join(" L ")} L ${toX(data.length - 1)},${height - padY} Z`
      : "";

  return (
    <div className="relative w-full" role="img" aria-label={ariaLabel}>
      {hovered !== null && data[hovered] && (
        <div className="mb-1 flex flex-wrap items-center gap-3 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[10px] text-white">
          <span className="font-bold text-slate-200">{data[hovered].label}</span>
          <span>
            {primaryLabel}: <strong>{formatChartValue(data[hovered].value, valuePrefix, valueSuffix)}</strong>
          </span>
          {hasSecondary && (
            <span>
              {secondaryLabel}:{" "}
              <strong>{formatChartValue(data[hovered].secondary ?? 0, valuePrefix, valueSuffix)}</strong>
            </span>
          )}
        </div>
      )}
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full overflow-visible">
        {[0.25, 0.5, 0.75, 1].map((g) => (
          <line
            key={g}
            x1={padX}
            y1={height - padY - g * (height - padY * 2)}
            x2={width - padX}
            y2={height - padY - g * (height - padY * 2)}
            stroke="#e2e8f0"
            strokeDasharray="4 4"
          />
        ))}
        {areaPath && <path d={areaPath} fill={stroke} fillOpacity="0.08" />}
        {data.length > 1 && (
          <polyline
            fill="none"
            stroke={stroke}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={primaryPoints}
          />
        )}
        {hasSecondary && data.length > 1 && (
          <polyline
            fill="none"
            stroke={secondaryStroke}
            strokeWidth="2"
            strokeDasharray="5 4"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={secondaryPoints}
          />
        )}
        {data.map((d, i) => (
          <g
            key={d.label}
            className="cursor-pointer"
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
          >
            <circle cx={toX(i)} cy={toY(d.value)} r="10" fill="transparent" />
            <circle
              cx={toX(i)}
              cy={toY(d.value)}
              r={hovered === i ? "5" : "3.5"}
              fill="#ffffff"
              stroke={stroke}
              strokeWidth="2"
            />
            {hasSecondary && (
              <circle
                cx={toX(i)}
                cy={toY(d.secondary ?? 0)}
                r={hovered === i ? "4.5" : "3"}
                fill="#ffffff"
                stroke={secondaryStroke}
                strokeWidth="2"
              />
            )}
          </g>
        ))}
      </svg>
      <div className="mt-1 flex justify-between px-2">
        {data.map((d) => (
          <span key={d.label} className="text-[10px] font-medium text-slate-500">
            {d.label}
          </span>
        ))}
      </div>
      {hasSecondary && (
        <div className="mt-2 flex items-center gap-4 text-[11px] text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2 rounded-full" style={{ backgroundColor: stroke }} />
            {primaryLabel}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="inline-block size-2 rounded-full" style={{ backgroundColor: secondaryStroke }} />
            {secondaryLabel}
          </span>
        </div>
      )}
    </div>
  );
}

export function SaDonutChart({
  data,
  ariaLabel,
  valuePrefix = "",
  valueSuffix = "",
  centerLabel,
  centerValue,
  emptyText = "No distribution records for this filter.",
}: {
  data: SaChartDatum[];
  ariaLabel: string;
  valuePrefix?: string;
  valueSuffix?: string;
  centerLabel?: string;
  centerValue?: string;
  emptyText?: string;
}) {
  const palette = ["#4F46E5", "#0D9488", "#D97706", "#DC2626", "#7C3AED", "#0284C7"];
  const rawTotal = data.reduce((acc, d) => acc + d.value, 0);

  if (data.length === 0 || rawTotal === 0) {
    return (
      <div
        role="img"
        aria-label={ariaLabel}
        className="flex h-36 items-center justify-center rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-4 text-center text-xs text-slate-500"
      >
        {emptyText}
      </div>
    );
  }

  const total = Math.max(1, rawTotal);
  const segments = data.map((d, idx) => {
    const pct = (d.value / total) * 100;
    const prior = data
      .slice(0, idx)
      .reduce((acc, item) => acc + (item.value / total) * 100, 0);
    return {
      ...d,
      pct,
      dashOffset: 100 - prior,
      color: d.color ?? palette[idx % palette.length],
    };
  });

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row" role="img" aria-label={ariaLabel}>
      <div className="relative size-36 shrink-0">
        <svg viewBox="0 0 42 42" className="size-full -rotate-90">
          <circle cx="21" cy="21" r="15.9155" fill="transparent" stroke="#f1f5f9" strokeWidth="6" />
          {segments.map((seg) => (
            <circle
              key={seg.label}
              cx="21"
              cy="21"
              r="15.9155"
              fill="transparent"
              stroke={seg.color}
              strokeWidth="6"
              strokeDasharray={`${seg.pct} ${100 - seg.pct}`}
              strokeDashoffset={seg.dashOffset}
            />
          ))}
        </svg>
        {(centerLabel || centerValue) && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            {centerValue && (
              <span className="text-xs font-extrabold text-slate-900">{centerValue}</span>
            )}
            {centerLabel && (
              <span className="text-[9px] font-semibold uppercase tracking-wide text-slate-500">
                {centerLabel}
              </span>
            )}
          </div>
        )}
      </div>
      <div className="grid w-full gap-2">
        {data.map((d, idx) => {
          const color = d.color ?? palette[idx % palette.length];
          const pct = Math.round((d.value / total) * 100);
          return (
            <div key={d.label} className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex min-w-0 items-center gap-2 text-slate-700">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <span className="truncate">{d.label}</span>
              </span>
              <span className="whitespace-nowrap font-semibold text-slate-900">
                {formatChartValue(d.value, valuePrefix, valueSuffix)} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
