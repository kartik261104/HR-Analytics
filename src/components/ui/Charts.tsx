import React, { useState } from 'react';
import { HelpCircle, Table2, BarChart3 } from 'lucide-react';

export interface ChartCardProps {
  title: string;
  subtitle: string;
  unit: string;
  periodLabel: string;
  onOpenMetricInfo?: () => void;
  tableHeaders?: string[];
  tableRows?: (string | number)[][];
  legend?: { label: string; colorClass: string; dashed?: boolean }[];
  footerNote?: string;
  children: React.ReactNode;
}

export function ChartCard({
  title,
  subtitle,
  unit,
  periodLabel,
  onOpenMetricInfo,
  tableHeaders,
  tableRows,
  legend,
  footerNote,
  children,
}: ChartCardProps) {
  const [showTable, setShowTable] = useState(false);

  return (
    <section
      className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between"
      aria-label={title}
    >
      <div>
        <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-base font-semibold text-slate-900">{title}</h3>
              {onOpenMetricInfo && (
                <button
                  type="button"
                  onClick={onOpenMetricInfo}
                  className="text-slate-400 hover:text-blue-700 p-1 rounded focus-visible:outline-2 focus-visible:outline-blue-700"
                  aria-label={`View metric definition for ${title}`}
                  title="Metric definition & formula"
                >
                  <HelpCircle className="w-4 h-4" />
                </button>
              )}
            </div>
            <p className="text-xs text-slate-500 mt-1">
              <span>{subtitle}</span>
              <span aria-hidden="true"> · </span>
              <span>Unit: {unit}</span>
              <span aria-hidden="true"> · </span>
              <span className="tabular-nums">{periodLabel}</span>
            </p>
          </div>

          {tableHeaders && tableRows && (
            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-md shrink-0">
              <button
                type="button"
                onClick={() => setShowTable(false)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  !showTable
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                Chart
              </button>
              <button
                type="button"
                onClick={() => setShowTable(true)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  showTable
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                Table
              </button>
            </div>
          )}
        </div>

        {legend && legend.length > 0 && !showTable && (
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 mb-4">
            {legend.map((item) => (
              <div key={item.label} className="flex items-center gap-1.5">
                <span
                  className={`inline-block w-3 h-2.5 rounded-xs ${item.colorClass} ${
                    item.dashed ? 'border border-dashed border-slate-500' : ''
                  }`}
                />
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        )}

        {showTable && tableHeaders && tableRows ? (
          <div className="overflow-x-auto border border-slate-200 rounded-md">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <tr>
                  {tableHeaders.map((h, i) => (
                    <th key={h} className={`px-3 py-2 font-medium ${i > 0 ? 'text-right' : ''}`}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tableRows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50">
                    {row.map((cell, cIdx) => (
                      <td
                        key={cIdx}
                        className={`px-3 py-2 text-slate-800 ${
                          cIdx > 0 ? 'text-right font-mono tabular-nums' : 'font-medium'
                        }`}
                      >
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div>{children}</div>
        )}
      </div>

      {footerNote && (
        <p className="text-xs text-slate-500 mt-4 pt-3 border-t border-slate-100">{footerNote}</p>
      )}
    </section>
  );
}

export interface LineSeriesPoint {
  label: string;
  value: number;
  secondaryValue?: number;
  isPartial?: boolean;
}

export function TrendLineChart({
  data,
  unitSuffix = '',
  primaryColor = '#1e40af',
  secondaryColor = '#94a3b8',
  primaryLabel = 'Current',
  secondaryLabel = 'Prior',
  showSecondary = false,
  height = 220,
}: {
  data: LineSeriesPoint[];
  unitSuffix?: string;
  primaryColor?: string;
  secondaryColor?: string;
  primaryLabel?: string;
  secondaryLabel?: string;
  showSecondary?: boolean;
  height?: number;
}) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  if (!data.length) return null;

  const width = 640;
  const padLeft = 44;
  const padRight = 20;
  const padTop = 18;
  const padBottom = 30;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const allValues = data.flatMap((d) =>
    showSecondary && d.secondaryValue !== undefined ? [d.value, d.secondaryValue] : [d.value]
  );
  const rawMin = Math.min(...allValues);
  const rawMax = Math.max(...allValues);
  const padding = Math.max((rawMax - rawMin) * 0.2, 2);
  const minVal = Math.max(0, Math.floor(rawMin - padding));
  const maxVal = Math.ceil(rawMax + padding);
  const span = Math.max(maxVal - minVal, 1);

  const getX = (i: number) =>
    data.length === 1 ? padLeft + plotW / 2 : padLeft + (i / (data.length - 1)) * plotW;
  const getY = (val: number) => padTop + plotH - ((val - minVal) / span) * plotH;

  const primaryPoints = data.map((d, i) => `${getX(i)},${getY(d.value)}`).join(' ');
  const secondaryPoints = showSecondary
    ? data
        .filter((d) => d.secondaryValue !== undefined)
        .map((d, i) => `${getX(i)},${getY(d.secondaryValue!)}`)
        .join(' ')
    : '';

  const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => minVal + t * span);

  return (
    <div className="relative w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label={`Trend chart showing ${primaryLabel}`}
      >
        {yTicks.map((tick, idx) => {
          const y = getY(tick);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="#e2e8f0"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono tabular-nums"
              >
                {Number.isInteger(tick) ? tick : tick.toFixed(1)}
              </text>
            </g>
          );
        })}

        {/* Partial history shaded band */}
        {data.map((d, i) =>
          d.isPartial ? (
            <rect
              key={`partial-${i}`}
              x={getX(i) - 18}
              y={padTop}
              width={36}
              height={plotH}
              fill="#fef3c7"
              opacity={0.45}
            />
          ) : null
        )}

        {showSecondary && secondaryPoints && (
          <polyline
            fill="none"
            stroke={secondaryColor}
            strokeWidth="2"
            strokeDasharray="4 4"
            points={secondaryPoints}
          />
        )}

        <polyline
          fill="none"
          stroke={primaryColor}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={primaryPoints}
        />

        {data.map((d, i) => {
          const cx = getX(i);
          const cy = getY(d.value);
          const isHovered = hoverIdx === i;
          return (
            <g
              key={d.label}
              onMouseEnter={() => setHoverIdx(i)}
              onMouseLeave={() => setHoverIdx(null)}
              className="cursor-pointer"
            >
              <rect x={cx - 22} y={padTop} width={44} height={plotH + padBottom} fill="transparent" />
              {isHovered && (
                <line
                  x1={cx}
                  y1={padTop}
                  x2={cx}
                  y2={padTop + plotH}
                  stroke="#cbd5e1"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                />
              )}
              <circle
                cx={cx}
                cy={cy}
                r={isHovered ? 5 : 3.5}
                fill={d.isPartial ? '#d97706' : primaryColor}
                stroke="#ffffff"
                strokeWidth="1.5"
              />
              <text
                x={cx}
                y={height - 8}
                textAnchor="middle"
                className={`text-[10px] font-mono ${
                  isHovered ? 'fill-slate-900 font-semibold' : 'fill-slate-500'
                }`}
              >
                {d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hoverIdx !== null && data[hoverIdx] && (
        <div className="mt-2 px-3 py-2 bg-slate-900 text-white rounded-md text-xs flex flex-wrap items-center justify-between gap-3">
          <span className="font-medium">
            {data[hoverIdx].label}
            {data[hoverIdx].isPartial ? ' (Partial historical coverage)' : ''}
          </span>
          <div className="flex items-center gap-4 font-mono tabular-nums">
            <span>
              {primaryLabel}: {data[hoverIdx].value}
              {unitSuffix}
            </span>
            {showSecondary && data[hoverIdx].secondaryValue !== undefined && (
              <span className="text-slate-300">
                {secondaryLabel}: {data[hoverIdx].secondaryValue}
                {unitSuffix}
              </span>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export function HorizontalBarList({
  items,
  valueSuffix = '',
  barColorClass = 'bg-blue-800',
  onRowClick,
}: {
  items: {
    label: string;
    value: number;
    maxValue?: number;
    secondaryLabel?: string;
    suppressed?: boolean;
    suppressedLabel?: string;
  }[];
  valueSuffix?: string;
  barColorClass?: string;
  onRowClick?: (label: string) => void;
}) {
  const maxVal = Math.max(...items.map((i) => i.maxValue ?? i.value), 1);

  return (
    <div className="space-y-3">
      {items.map((item) => {
        const pct = item.suppressed ? 0 : Math.min(100, Math.round((item.value / maxVal) * 100));
        return (
          <div
            key={item.label}
            onClick={() => onRowClick?.(item.label)}
            className={`group ${onRowClick ? 'cursor-pointer' : ''}`}
          >
            <div className="flex items-baseline justify-between gap-2 text-xs mb-1">
              <span className="font-medium text-slate-800 group-hover:text-blue-800 transition-colors truncate">
                {item.label}
              </span>
              <span className="font-mono tabular-nums text-slate-700 shrink-0">
                {item.suppressed ? (
                  <span className="text-amber-700">{item.suppressedLabel ?? 'Suppressed (n < 5)'}</span>
                ) : (
                  <>
                    {item.value.toLocaleString('en-IN')}
                    {valueSuffix}
                    {item.secondaryLabel && (
                      <span className="text-slate-400 ml-2">({item.secondaryLabel})</span>
                    )}
                  </>
                )}
              </span>
            </div>
            <div className="h-2.5 w-full bg-slate-100 rounded-xs overflow-hidden">
              <div
                className={`h-full rounded-xs transition-all duration-300 ${
                  item.suppressed ? 'bg-amber-200' : barColorClass
                }`}
                style={{ width: `${item.suppressed ? 100 : pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
