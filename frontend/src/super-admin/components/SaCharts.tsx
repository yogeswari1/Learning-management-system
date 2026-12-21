import { useState } from "react";

export interface SaChartDatum {
  label: string;
  value: number;
  secondary?: number;
  color?: string;
}

export function SaBarChart({
  data,
  height = 200,
  barColor = "#4F46E5",
  valueSuffix = "",
  ariaLabel,
}: {
  data: SaChartDatum[];
  height?: number;
  barColor?: string;
  valueSuffix?: string;
  ariaLabel: string;
}) {
  const [hovered, setHovered] = useState<number | null>(null);
  const maxVal = Math.max(1, ...data.map((d) => d.value));

  return (
    <div className="w-full" role="img" aria-label={ariaLabel}>
      <div className="flex items-end gap-2 pt-6" style={{ height }}>
        {data.map((item, idx) => {
          const pct = Math.max(4, Math.round((item.value / maxVal) * 100));
          const isHov = hovered === idx;
          return (
            <div
              key={item.label}
              className="relative flex flex-1 flex-col items-center justify-end h-full"
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
            >
              {isHov && (
                <div className="absolute -top-2 z-10 rounded-md bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white shadow whitespace-nowrap">
                  {item.label}: {item.value.toLocaleString()}
                  {valueSuffix}
                </div>
              )}
              <div
                className="w-full max-w-[38px] rounded-t-md transition-all duration-200"
                style={{
                  height: `${pct}%`,
                  backgroundColor: item.color ?? barColor,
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

export function SaLineChart({
  data,
  height = 200,
  stroke = "#4F46E5",
  secondaryStroke = "#0D9488",
  ariaLabel,
  primaryLabel = "Primary",
  secondaryLabel = "Secondary",
}: {
  data: SaChartDatum[];
  height?: number;
  stroke?: string;
  secondaryStroke?: string;
  ariaLabel: string;
  primaryLabel?: string;
  secondaryLabel?: string;
}) {
  const width = 520;
  const padX = 24;
  const padY = 18;
  const hasSecondary = data.some((d) => typeof d.secondary === "number");
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(d.value, d.secondary ?? 0))
  );
  const stepX = data.length > 1 ? (width - padX * 2) / (data.length - 1) : 0;

  const toY = (v: number) => height - padY - (v / maxVal) * (height - padY * 2);
  const primaryPoints = data.map((d, i) => `${padX + i * stepX},${toY(d.value)}`).join(" ");
  const secondaryPoints = hasSecondary
    ? data.map((d, i) => `${padX + i * stepX},${toY(d.secondary ?? 0)}`).join(" ")
    : "";

  const areaPath =
    data.length > 1
      ? `M ${padX},${height - padY} L ${data
          .map((d, i) => `${padX + i * stepX},${toY(d.value)}`)
          .join(" L ")} L ${padX + (data.length - 1) * stepX},${height - padY} Z`
      : "";

  return (
    <div className="w-full" role="img" aria-label={ariaLabel}>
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
        <polyline
          fill="none"
          stroke={stroke}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={primaryPoints}
        />
        {hasSecondary && (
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
          <circle
            key={d.label}
            cx={padX + i * stepX}
            cy={toY(d.value)}
            r="3.5"
            fill="#ffffff"
            stroke={stroke}
            strokeWidth="2"
          />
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
}: {
  data: SaChartDatum[];
  ariaLabel: string;
}) {
  const palette = ["#4F46E5", "#0D9488", "#D97706", "#DC2626", "#7C3AED", "#0284C7"];
  const total = Math.max(1, data.reduce((acc, d) => acc + d.value, 0));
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
      <svg viewBox="0 0 42 42" className="size-36 shrink-0 -rotate-90">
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
      <div className="grid w-full gap-2">
        {data.map((d, idx) => {
          const color = d.color ?? palette[idx % palette.length];
          const pct = Math.round((d.value / total) * 100);
          return (
            <div key={d.label} className="flex items-center justify-between gap-2 text-xs">
              <span className="inline-flex items-center gap-2 text-slate-700 truncate">
                <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />
                <span className="truncate">{d.label}</span>
              </span>
              <span className="font-semibold text-slate-900 whitespace-nowrap">
                {d.value} ({pct}%)
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
