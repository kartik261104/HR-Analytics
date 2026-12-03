import React, { useState } from 'react';
import { ShieldAlert, Info } from 'lucide-react';
import {
  GlobalFilterState,
  MetricGlossaryEntry,
  ScreenSimulationMode,
  TenantWorkspace,
  WorkspaceUser,
} from '../../types/hr';
import { PERFORMANCE_CYCLES, REPORTING_PERIODS } from '../../data/hrMockData';
import { formatNumberIN, formatPercent } from '../../utils/formatting';
import { GlobalFilterBar } from '../ui/GlobalFilterBar';
import { ChartCard, HorizontalBarList } from '../ui/Charts';
import {
  EmptyStatePanel,
  KpiSkeletonStrip,
  LoadingSkeletonBlock,
  PartialDataNotice,
} from '../ui/StateViews';

export function PerformanceAnalyticsScreen({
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
  const [selectedCycleId, setSelectedCycleId] = useState<string>(PERFORMANCE_CYCLES[0].id);

  const effectiveDept = currentUser.departmentScope ?? filters.department;
  const cycle = PERFORMANCE_CYCLES.find((c) => c.id === selectedCycleId) ?? PERFORMANCE_CYCLES[0];
  const perfMetric = glossary.find((g) => g.id === 'm_review_coverage') ?? glossary[0];

  if (simulationMode === 'loading') {
    return (
      <div>
        <GlobalFilterBar
          filters={filters}
          onChangeFilters={onChangeFilters}
          periods={REPORTING_PERIODS}
          tenant={tenant}
          currentUser={currentUser}
          showCompareToggle={false}
        />
        <KpiSkeletonStrip count={4} />
        <div className="mt-5">
          <LoadingSkeletonBlock rows={5} />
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
          showCompareToggle={false}
        />
        <EmptyStatePanel
          title="No approved performance reviews for this period"
          description="Select a completed or active review cycle to view review coverage and rating distributions."
          primaryActionLabel="Return to FY 2026–27 YTD"
          onPrimaryAction={() => onChangeFilters({ ...filters, periodId: 'fy26_ytd' })}
        />
      </div>
    );
  }

  const scopedDepts =
    effectiveDept === 'All'
      ? cycle.departmentCoverage
      : cycle.departmentCoverage.filter((d) => d.department === effectiveDept);

  const totalEligible = scopedDepts.reduce((s, d) => s + d.eligible, 0);
  const totalCompleted = scopedDepts.reduce((s, d) => s + d.completed, 0);
  const totalMissing = scopedDepts.reduce((s, d) => s + d.missing, 0);
  const coveragePct = totalEligible > 0 ? (totalCompleted / totalEligible) * 100 : 0;

  const deptShareRatio =
    cycle.completedReviews > 0 ? totalCompleted / cycle.completedReviews : 1;

  const scaledRatings = cycle.ratings.map((r) => ({
    ...r,
    count: Math.max(0, Math.round(r.count * deptShareRatio)),
  }));

  return (
    <div className="space-y-5">
      <GlobalFilterBar
        filters={filters}
        onChangeFilters={onChangeFilters}
        periods={REPORTING_PERIODS}
        tenant={tenant}
        currentUser={currentUser}
        showCompareToggle={false}
        extraControls={
          <div className="flex items-center gap-2">
            <label htmlFor="perf-cycle-select" className="text-xs font-medium text-slate-600">
              Review Cycle
            </label>
            <select
              id="perf-cycle-select"
              value={selectedCycleId}
              onChange={(e) => setSelectedCycleId(e.target.value)}
              className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5"
            >
              {PERFORMANCE_CYCLES.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.status})
                </option>
              ))}
            </select>
          </div>
        }
      />

      {totalMissing > 0 && (
        <PartialDataNotice
          title={`Review Cycle Coverage: ${formatPercent(coveragePct)} (${cycle.status})`}
          details={`${formatNumberIN(totalMissing)} eligible employees have pending or missing reviews. Missing reviews are tracked separately and are never counted as low performers (FR-PERF-02).`}
        />
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Eligible Employees</span>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
            {formatNumberIN(totalEligible)}
          </p>
          <p className="text-xs text-slate-500 mt-1">{cycle.period}</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Approved Reviews Completed</span>
          <p className="text-2xl font-semibold text-emerald-700 font-mono tabular-nums mt-1.5">
            {formatNumberIN(totalCompleted)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {formatPercent(coveragePct)} cycle completion
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Pending / Missing Reviews</span>
          <p className="text-2xl font-semibold text-amber-700 font-mono tabular-nums mt-1.5">
            {formatNumberIN(totalMissing)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Excluded from rating distribution</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Cycle Status</span>
          <p className="text-xl font-semibold text-slate-900 mt-2">{cycle.status}</p>
          <p className="text-xs text-slate-500 mt-1">Scale: 1–5 Calibration</p>
        </div>
      </div>

      {/* Rating Distribution & Department Coverage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6">
          <ChartCard
            title="Approved Rating Distribution"
            subtitle="Reconciles strictly to completed approved reviews"
            unit="Employees"
            periodLabel={cycle.period}
            onOpenMetricInfo={() => onOpenGlossaryMetric(perfMetric)}
            tableHeaders={['Rating Band', 'Completed Reviews', 'Share of Completed']}
            tableRows={scaledRatings.map((r) => [
              r.ratingLabel,
              r.count,
              totalCompleted > 0 ? `${((r.count / totalCompleted) * 100).toFixed(1)}%` : '0%',
            ])}
            footerNote="Unreviewed employees are excluded from the denominator and identified separately."
          >
            <HorizontalBarList
              barColorClass="bg-blue-800"
              items={scaledRatings.map((r) => ({
                label: r.ratingLabel,
                value: r.count,
                secondaryLabel:
                  totalCompleted > 0
                    ? `${((r.count / totalCompleted) * 100).toFixed(1)}%`
                    : '0%',
              }))}
            />
          </ChartCard>
        </div>

        <div className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-base font-semibold text-slate-900">Department Review Coverage</h3>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Completed vs. Missing reviews by department
          </p>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Department</th>
                  <th className="px-3 py-2 font-medium text-right">Eligible</th>
                  <th className="px-3 py-2 font-medium text-right">Completed</th>
                  <th className="px-3 py-2 font-medium text-right">Missing</th>
                  <th className="px-3 py-2 font-medium text-right">Coverage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedDepts.map((d) => {
                  const pct = d.eligible > 0 ? (d.completed / d.eligible) * 100 : 0;
                  return (
                    <tr key={d.department} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5 font-medium text-slate-900">{d.department}</td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                        {d.eligible}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-emerald-700 font-medium">
                        {d.completed}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-amber-700">
                        {d.missing}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-900">
                        {pct.toFixed(1)}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Rating Scale & Non-Automated Governance Card (FR-PERF-04 & FR-PERF-05) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="flex items-start gap-3">
          <Info className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Performance Scale Definition (FR-PERF-04)
            </h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{cycle.scaleDefinition}</p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-4 h-4 text-slate-700 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Decision Governance Guardrail (FR-PERF-05)
            </h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              This module provides descriptive review summaries only. No automated hiring, promotion, compensation, disciplinary, or termination recommendations are generated.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
