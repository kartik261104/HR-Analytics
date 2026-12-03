import React, { useState } from 'react';
import {
  GlobalFilterState,
  MetricGlossaryEntry,
  ScreenSimulationMode,
  TenantWorkspace,
  WorkspaceUser,
} from '../../types/hr';
import { ATTENDANCE_BY_DEPT, MONTHLY_TRENDS_2026, REPORTING_PERIODS } from '../../data/hrMockData';
import { formatPercent } from '../../utils/formatting';
import { GlobalFilterBar } from '../ui/GlobalFilterBar';
import { ChartCard, TrendLineChart } from '../ui/Charts';
import {
  EmptyStatePanel,
  KpiSkeletonStrip,
  LoadingSkeletonBlock,
  PartialDataNotice,
} from '../ui/StateViews';

export function AttendanceAnalyticsScreen({
  filters,
  onChangeFilters,
  tenant,
  currentUser,
  simulationMode,
  onOpenGlossaryMetric,
  glossary,
}: {
  filters: GlobalFilterState;
  onChangeFilters: (next: GlobalFilterState) => void;
  tenant: TenantWorkspace;
  currentUser: WorkspaceUser;
  simulationMode: ScreenSimulationMode;
  onOpenGlossaryMetric: (metric: MetricGlossaryEntry) => void;
  glossary: MetricGlossaryEntry[];
}) {
  const [focusCategory, setFocusCategory] = useState<'all' | 'present' | 'absence' | 'missing'>('all');

  const effectiveDept = currentUser.departmentScope ?? filters.department;
  const activePeriod = REPORTING_PERIODS.find((p) => p.id === filters.periodId) ?? REPORTING_PERIODS[0];
  const attMetric = glossary.find((g) => g.id === 'm_attendance_rate') ?? glossary[0];
  const missingMetric = glossary.find((g) => g.id === 'm_missing_attendance') ?? glossary[0];

  if (simulationMode === 'loading') {
    return (
      <div>
        <GlobalFilterBar
          filters={filters}
          onChangeFilters={onChangeFilters}
          periods={REPORTING_PERIODS}
          tenant={tenant}
          currentUser={currentUser}
        />
        <KpiSkeletonStrip count={4} />
        <div className="mt-5">
          <LoadingSkeletonBlock rows={6} />
        </div>
      </div>
    );
  }

  if (simulationMode === 'empty' || filters.periodId === 'empty_jan_2025') {
    return (
      <div>
        <GlobalFilterBar
          filters={filters}
          onChangeFilters={onChangeFilters}
          periods={REPORTING_PERIODS}
          tenant={tenant}
          currentUser={currentUser}
        />
        <EmptyStatePanel
          title="No attendance logs found for this reporting window"
          description="Biometric or attendance CSV feeds have not been published for the selected period."
          primaryActionLabel="Return to FY 2026–27 YTD"
          onPrimaryAction={() => onChangeFilters({ ...filters, periodId: 'fy26_ytd' })}
        />
      </div>
    );
  }

  const scopedRows =
    effectiveDept === 'All'
      ? ATTENDANCE_BY_DEPT
      : ATTENDANCE_BY_DEPT.filter((r) => r.department === effectiveDept);

  const totalHeadcount = scopedRows.reduce((s, r) => s + r.headcount, 0) || 1;
  const weightedPresent = scopedRows.reduce((s, r) => s + r.presentPct * r.headcount, 0) / totalHeadcount;
  const weightedLeave =
    scopedRows.reduce((s, r) => s + r.approvedLeavePct * r.headcount, 0) / totalHeadcount;
  const weightedAbsence =
    scopedRows.reduce((s, r) => s + r.recordedAbsencePct * r.headcount, 0) / totalHeadcount;
  const weightedMissing =
    scopedRows.reduce((s, r) => s + r.missingUnloggedPct * r.headcount, 0) / totalHeadcount;

  const trendSeries = MONTHLY_TRENDS_2026.map((pt) => ({
    label: pt.month,
    value: pt.attendanceRate,
    secondaryValue: Number((pt.attendanceRate - 1.1).toFixed(1)),
    isPartial: pt.isPartialHistory,
  }));

  return (
    <div className="space-y-5">
      <GlobalFilterBar
        filters={filters}
        onChangeFilters={onChangeFilters}
        periods={REPORTING_PERIODS}
        tenant={tenant}
        currentUser={currentUser}
      />

      <PartialDataNotice
        title="Missing vs. Recorded Absence Rule (FR-ATT-03)"
        details={`Blank or un-synced biometric logs (${formatPercent(weightedMissing)}) are tracked separately as Missing / Unlogged and are never counted as Recorded Absence (${formatPercent(weightedAbsence)}). Coverage period: ${activePeriod.dateRange}.`}
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Recorded Present</span>
          <p className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums mt-1.5">
            {formatPercent(weightedPresent)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Share of logged working days</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Approved Leave</span>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
            {formatPercent(weightedLeave)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Planned / sanctioned leave days</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Recorded Absence</span>
          <p className="text-2xl font-semibold text-red-700 font-mono tabular-nums mt-1.5">
            {formatPercent(weightedAbsence)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Explicitly marked unexcused/unplanned</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-600">Missing / Unlogged</span>
            <button
              type="button"
              onClick={() => onOpenGlossaryMetric(missingMetric)}
              className="text-xs text-blue-800 hover:underline"
            >
              Formula
            </button>
          </div>
          <p className="text-2xl font-semibold text-amber-700 font-mono tabular-nums mt-1.5">
            {formatPercent(weightedMissing)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Excluded from absence totals</p>
        </div>
      </div>

      {/* Trend Chart */}
      <ChartCard
        title="Monthly Attendance Rate Trend"
        subtitle="Present % across logged scheduled working days"
        unit="Percentage (%)"
        periodLabel={activePeriod.shortLabel}
        onOpenMetricInfo={() => onOpenGlossaryMetric(attMetric)}
        legend={[
          { label: 'Attendance Rate (%)', colorClass: 'bg-blue-800' },
          ...(filters.comparePriorPeriod
            ? [{ label: 'Prior Equivalent Period', colorClass: 'bg-slate-400', dashed: true }]
            : []),
          { label: 'Partial Coverage (>5% unlogged)', colorClass: 'bg-amber-300' },
        ]}
        tableHeaders={['Month', 'Present %', 'Missing / Unlogged %', 'Coverage Status']}
        tableRows={MONTHLY_TRENDS_2026.map((m) => [
          m.month,
          `${m.attendanceRate.toFixed(1)}%`,
          `${m.missingAttendancePct.toFixed(1)}%`,
          m.isPartialHistory ? 'Partial coverage' : 'Complete',
        ])}
        footerNote={`Last dataset refresh: ${tenant.lastRefreshedAt} · Source: Attendance_Biometric_Nov2026_Batch2.xlsx`}
      >
        <TrendLineChart
          data={trendSeries}
          unitSuffix="%"
          primaryLabel="Present Rate"
          secondaryLabel="Prior Period"
          showSecondary={filters.comparePriorPeriod}
        />
      </ChartCard>

      {/* Department Breakdown Table with Interactive Category Focus */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Department Attendance Breakdown
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Stacked distribution separating Present, Leave, Recorded Absence, and Missing Data
            </p>
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                ['all', 'All Categories'],
                ['present', 'Present Focus'],
                ['absence', 'Absence Focus'],
                ['missing', 'Missing Data'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setFocusCategory(key)}
                className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap shrink-0 ${
                  focusCategory === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5 font-medium">Department</th>
                <th className="px-3 py-2.5 font-medium text-right">Headcount</th>
                <th className="px-3 py-2.5 font-medium min-w-[200px]">Composition Bar</th>
                <th className="px-3 py-2.5 font-medium text-right">Present %</th>
                <th className="px-3 py-2.5 font-medium text-right">Leave %</th>
                <th className="px-3 py-2.5 font-medium text-right">Recorded Absence %</th>
                <th className="px-3 py-2.5 font-medium text-right">Missing / Unlogged %</th>
                {filters.comparePriorPeriod && (
                  <th className="px-3 py-2.5 font-medium text-right">vs Prior Present</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {scopedRows.map((row) => {
                const delta =
                  row.priorPresentPct !== null ? row.presentPct - row.priorPresentPct : null;
                return (
                  <tr key={row.department} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-medium text-slate-900">{row.department}</td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {row.headcount}
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="h-2.5 w-full bg-slate-100 rounded-xs overflow-hidden flex">
                        <div
                          className={`bg-emerald-600 transition-opacity ${
                            focusCategory !== 'all' && focusCategory !== 'present' ? 'opacity-25' : ''
                          }`}
                          style={{ width: `${row.presentPct}%` }}
                          title={`Present ${row.presentPct}%`}
                        />
                        <div
                          className={`bg-slate-400 transition-opacity ${
                            focusCategory !== 'all' ? 'opacity-25' : ''
                          }`}
                          style={{ width: `${row.approvedLeavePct}%` }}
                          title={`Approved Leave ${row.approvedLeavePct}%`}
                        />
                        <div
                          className={`bg-red-600 transition-opacity ${
                            focusCategory !== 'all' && focusCategory !== 'absence' ? 'opacity-25' : ''
                          }`}
                          style={{ width: `${row.recordedAbsencePct}%` }}
                          title={`Recorded Absence ${row.recordedAbsencePct}%`}
                        />
                        <div
                          className={`bg-amber-400 transition-opacity ${
                            focusCategory !== 'all' && focusCategory !== 'missing' ? 'opacity-25' : ''
                          }`}
                          style={{ width: `${row.missingUnloggedPct}%` }}
                          title={`Missing / Unlogged ${row.missingUnloggedPct}%`}
                        />
                      </div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700 font-medium">
                      {row.presentPct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {row.approvedLeavePct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-red-700">
                      {row.recordedAbsencePct.toFixed(1)}%
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-800">
                      {row.missingUnloggedPct.toFixed(1)}%
                    </td>
                    {filters.comparePriorPeriod && (
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {delta !== null ? `${delta >= 0 ? '+' : ''}${delta.toFixed(1)} pp` : '—'}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
