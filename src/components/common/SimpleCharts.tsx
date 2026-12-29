import React from 'react';

export interface BarChartDatum {
  label: string;
  value: number;
  color: string;
}

export const CategoryBarChart: React.FC<{ data: BarChartDatum[]; emptyText?: string }> = ({
  data,
  emptyText = 'No records available yet.',
}) => {
  const total = data.reduce((sum, d) => sum + d.value, 0);
  const maxVal = Math.max(1, ...data.map((d) => d.value));

  if (data.length === 0 || total === 0) {
    return <p className="text-sm text-slate-500 py-6 text-center">{emptyText}</p>;
  }

  return (
    <div className="w-full min-w-0 space-y-3.5 overflow-hidden">
      {data.map((d) => {
        const pct = total > 0 ? Math.round((d.value / total) * 100) : 0;
        const widthPct = Math.max(4, Math.round((d.value / maxVal) * 100));
        return (
          <div key={d.label} className="w-full min-w-0 space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-portalText min-w-0">
              <span className="capitalize truncate min-w-0" title={d.label}>
                {d.label}
              </span>
              <span className="tabular-nums text-slate-600 shrink-0 whitespace-nowrap">
                <strong className="text-navy">{d.value}</strong> ({pct}%)
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{ width: `${widthPct}%`, backgroundColor: d.color }}
                title={`${d.label}: ${d.value} (${pct}%)`}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
};

export const StatusDonutChart: React.FC<{
  segments: BarChartDatum[];
  centerLabel: string;
  centerValue: string | number;
  layout?: 'vertical' | 'horizontal';
}> = ({ segments, centerLabel, centerValue, layout = 'vertical' }) => {
  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const radius = 50;
  const strokeWidth = 18;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div
      className={`w-full min-w-0 flex items-center gap-4 overflow-hidden ${
        layout === 'horizontal' ? 'flex-col sm:flex-row sm:gap-6' : 'flex-col'
      }`}
    >
      <div className="relative h-32 w-32 sm:h-36 sm:w-36 shrink-0 max-w-full">
        <svg
          viewBox="0 0 140 140"
          className="block h-full w-full -rotate-90"
          role="img"
          aria-label={`${centerLabel}: ${centerValue}`}
        >
          <circle
            cx="70"
            cy="70"
            r={radius}
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={strokeWidth}
          />
          {total > 0 &&
            segments
              .filter((s) => s.value > 0)
              .map((s) => {
                const dash = (s.value / total) * circumference;
                const currentOffset = offset;
                offset += dash;
                const pct = Math.round((s.value / total) * 100);
                return (
                  <circle
                    key={s.label}
                    cx="70"
                    cy="70"
                    r={radius}
                    fill="none"
                    stroke={s.color}
                    strokeWidth={strokeWidth}
                    strokeDasharray={`${dash} ${circumference - dash}`}
                    strokeDashoffset={-currentOffset}
                  >
                    <title>{`${s.label}: ${s.value} (${pct}%)`}</title>
                  </circle>
                );
              })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3 pointer-events-none">
          <span className="text-2xl font-extrabold text-navy tabular-nums leading-none">
            {centerValue}
          </span>
          <span className="text-[10px] font-semibold uppercase tracking-wide text-slate-500 mt-1 max-w-full truncate">
            {centerLabel}
          </span>
        </div>
      </div>

      <ul className="w-full min-w-0 space-y-2 text-xs">
        {segments.map((s) => {
          const pct = total > 0 ? Math.round((s.value / total) * 100) : 0;
          return (
            <li
              key={s.label}
              className="flex items-center justify-between gap-2 min-w-0 rounded px-1.5 py-0.5 hover:bg-slate-50"
              title={`${s.label}: ${s.value} (${pct}%)`}
            >
              <span className="flex items-center gap-2 font-medium text-slate-700 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: s.color }}
                  aria-hidden="true"
                />
                <span className="truncate">{s.label}</span>
              </span>
              <span className="tabular-nums font-bold text-navy shrink-0 whitespace-nowrap">
                {s.value} <span className="font-normal text-slate-500">({pct}%)</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export interface TrendPoint {
  label: string;
  disputes: number;
  refusals: number;
}

export const DisputeRefusalTrendChart: React.FC<{ points: TrendPoint[] }> = ({ points }) => {
  const maxY = Math.max(2, ...points.flatMap((p) => [p.disputes, p.refusals]));
  const w = 440;
  const h = 176;
  const padLeft = 38;
  const padRight = 32;
  const padTop = 18;
  const padBottom = 30;
  const innerW = w - padLeft - padRight;
  const innerH = h - padTop - padBottom;

  const toX = (idx: number) =>
    points.length <= 1 ? padLeft + innerW / 2 : padLeft + (idx / (points.length - 1)) * innerW;
  const toY = (val: number) => padTop + innerH - (val / maxY) * innerH;

  const formatShortLabel = (label: string) =>
    label.length > 10 ? `${label.slice(0, 9)}…` : label;

  const disputePath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toY(p.disputes)}`)
    .join(' ');
  const refusalPath = points
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i)} ${toY(p.refusals)}`)
    .join(' ');

  return (
    <div className="w-full min-w-0 space-y-2.5 overflow-hidden">
      <div className="w-full max-w-full overflow-hidden">
        <svg
          viewBox={`0 0 ${w} ${h}`}
          className="block w-full max-w-full h-auto"
          preserveAspectRatio="xMidYMid meet"
          role="img"
          aria-label="Fare dispute and service refusal trends"
        >
          {[0, 0.5, 1].map((frac) => {
            const y = padTop + innerH * frac;
            const labelVal = Math.round(maxY * (1 - frac));
            return (
              <g key={frac}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={w - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray="3 3"
                />
                <text x={padLeft - 8} y={y + 3.5} textAnchor="end" fontSize="10" fill="#64748B">
                  {labelVal}
                </text>
              </g>
            );
          })}

          <path d={disputePath} fill="none" stroke="#F28C28" strokeWidth="2.8" strokeLinejoin="round" />
          <path d={refusalPath} fill="none" stroke="#183153" strokeWidth="2.8" strokeLinejoin="round" />

          {points.map((p, i) => {
            const anchor = i === 0 && points.length > 1 ? 'start' : i === points.length - 1 && points.length > 1 ? 'end' : 'middle';
            const labelX =
              anchor === 'start' ? padLeft : anchor === 'end' ? w - padRight : toX(i);
            return (
              <g key={`${p.label}-${i}`}>
                <circle cx={toX(i)} cy={toY(p.disputes)} r="4" fill="#F28C28" stroke="#FFFFFF" strokeWidth="1.5">
                  <title>{`${p.label} — Fare disputes: ${p.disputes}`}</title>
                </circle>
                <circle cx={toX(i)} cy={toY(p.refusals)} r="4" fill="#183153" stroke="#FFFFFF" strokeWidth="1.5">
                  <title>{`${p.label} — Refusals: ${p.refusals}`}</title>
                </circle>
                <text x={labelX} y={h - 8} textAnchor={anchor} fontSize="10" fill="#475569">
                  {formatShortLabel(p.label)}
                  <title>{p.label}</title>
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5 text-xs font-medium text-slate-600">
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="h-2.5 w-2.5 rounded-full bg-saffron shrink-0" /> Fare Disputes (Overcharging)
        </span>
        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
          <span className="h-2.5 w-2.5 rounded-full bg-navy shrink-0" /> Service Refusal Reports
        </span>
      </div>
    </div>
  );
};
