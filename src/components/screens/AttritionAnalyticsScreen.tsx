import React, { useState } from 'react';
import { Info, ShieldCheck } from 'lucide-react';
import {
  GlobalFilterState,
  MetricGlossaryEntry,
  ScreenSimulationMode,
  TenantWorkspace,
  WorkspaceUser,
} from '../../types/hr';
import {
  DEPARTMENT_SCALE_STATS,
  MONTHLY_TRENDS_2026,
  REPORTING_PERIODS,
} from '../../data/hrMockData';
import { formatNumberIN, formatPercent } from '../../utils/formatting';
import { GlobalFilterBar } from '../ui/GlobalFilterBar';
import { ChartCard, HorizontalBarList, TrendLineChart } from '../ui/Charts';
import {
  EmptyStatePanel,
  KpiSkeletonStrip,
  LoadingSkeletonBlock,
  PartialDataNotice,
} from '../ui/StateViews';

export function AttritionAnalyticsScreen({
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
  const [testSmallGroupSuppression, setTestSmallGroupSuppression] = useState(false);

  const effectiveDept = currentUser.departmentScope ?? filters.department;
  const activePeriod = REPORTING_PERIODS.find((p) => p.id === filters.periodId) ?? REPORTING_PERIODS[0];
  const attritionMetric = glossary.find((g) => g.id === 'm_attrition_rate') ?? glossary[0];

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
        />
        <EmptyStatePanel
          title="No exit events recorded for this period"
          description="Select an active reporting period with validated employment event history."
          primaryActionLabel="Return to FY 2026–27 YTD"
          onPrimaryAction={() => onChangeFilters({ ...filters, periodId: 'fy26_ytd' })}
        />
      </div>
    );
  }

  const deptKeys =
    effectiveDept === 'All'
      ? Object.keys(DEPARTMENT_SCALE_STATS).filter((d) => d !== 'Unclassified')
      : Object.keys(DEPARTMENT_SCALE_STATS).filter((d) => d === effectiveDept);

  const totalHeadcount = deptKeys.reduce((s, d) => s + DEPARTMENT_SCALE_STATS[d].activeHeadcount, 0);
  const priorHeadcount = deptKeys.reduce((s, d) => s + DEPARTMENT_SCALE_STATS[d].priorHeadcount, 0);
  const voluntaryExits = deptKeys.reduce((s, d) => s + DEPARTMENT_SCALE_STATS[d].voluntaryExits, 0);
  const involuntaryExits = deptKeys.reduce((s, d) => s + DEPARTMENT_SCALE_STATS[d].involuntaryExits, 0);
  const unknownExits = deptKeys.reduce((s, d) => s + DEPARTMENT_SCALE_STATS[d].unknownExits, 0);
  const totalExits = voluntaryExits + involuntaryExits + unknownExits;

  const avgHeadcount = (totalHeadcount + priorHeadcount) / 2 || 1;
  const annualizedAttrition = (totalExits / avgHeadcount) * (12 / 8) * 100;

  const monthlySeries = MONTHLY_TRENDS_2026.map((m) => ({
    label: m.month,
    value: m.attritionRate,
    secondaryValue: Number((m.attritionRate + 0.18).toFixed(2)),
    isPartial: m.isPartialHistory,
  }));

  return (
    <div className="space-y-5">
      <GlobalFilterBar
        filters={filters}
        onChangeFilters={onChangeFilters}
        periods={REPORTING_PERIODS}
        tenant={tenant}
        currentUser={currentUser}
        extraControls={
          <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={testSmallGroupSuppression}
              onChange={(e) => setTestSmallGroupSuppression(e.target.checked)}
              className="rounded border-slate-300 text-blue-800 focus:ring-blue-700"
            />
            <span>Simulate Small Group (n &lt; 5)</span>
          </label>
        }
      />

      {activePeriod.hasPartialHistory && (
        <PartialDataNotice
          title="Historical Coverage & Attribution Notice (FR-ATTR-04)"
          details="Apr–May 2026 employment events include partial historical exit reason tagging. Unknown exit reasons remain explicitly labelled as Unknown and are never inferred."
        />
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Annualized Attrition Rate</span>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
            {testSmallGroupSuppression ? 'Suppressed (n < 5)' : formatPercent(annualizedAttrition)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Formula: (Exits / Avg Headcount) × (12 / Months)
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Voluntary Exits</span>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
            {testSmallGroupSuppression ? 'Suppressed' : formatNumberIN(voluntaryExits)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {totalExits > 0 ? ((voluntaryExits / totalExits) * 100).toFixed(1) : 0}% of total exits
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Involuntary Exits</span>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
            {testSmallGroupSuppression ? 'Suppressed' : formatNumberIN(involuntaryExits)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {totalExits > 0 ? ((involuntaryExits / totalExits) * 100).toFixed(1) : 0}% of total exits
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Unknown / Unrecorded Reason</span>
          <p className="text-2xl font-semibold text-amber-700 font-mono tabular-nums mt-1.5">
            {testSmallGroupSuppression ? 'Suppressed' : formatNumberIN(unknownExits)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Explicitly preserved as unknown (FR-ATTR-03)</p>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <ChartCard
            title="Monthly Exit Rate Trend"
            subtitle="Descriptive monthly exit rate across eligible workforce"
            unit="Monthly Exit Rate (%)"
            periodLabel={activePeriod.shortLabel}
            onOpenMetricInfo={() => onOpenGlossaryMetric(attritionMetric)}
            legend={[
              { label: 'Monthly Exit Rate (%)', colorClass: 'bg-blue-800' },
              ...(filters.comparePriorPeriod
                ? [{ label: 'Prior Equivalent Period', colorClass: 'bg-slate-400', dashed: true }]
                : []),
              { label: 'Partial Exit Tagging (Apr–May)', colorClass: 'bg-amber-300' },
            ]}
            tableHeaders={['Month', 'Total Exits', 'Voluntary', 'Involuntary', 'Unknown', 'Rate %']}
            tableRows={MONTHLY_TRENDS_2026.map((m) => [
              m.month,
              m.exits,
              m.voluntaryExits,
              m.involuntaryExits,
              m.unknownExits,
              `${m.attritionRate.toFixed(2)}%`,
            ])}
          >
            <TrendLineChart
              data={monthlySeries}
              unitSuffix="%"
              primaryLabel="Exit Rate"
              secondaryLabel="Prior Period"
              showSecondary={filters.comparePriorPeriod}
            />
          </ChartCard>
        </div>

        <div className="lg:col-span-5">
          <ChartCard
            title="Annualized Attrition by Department"
            subtitle="Small-group suppression active for n < 5"
            unit="Annualized %"
            periodLabel={activePeriod.shortLabel}
            onOpenMetricInfo={() => onOpenGlossaryMetric(attritionMetric)}
            tableHeaders={['Department', 'Voluntary', 'Involuntary', 'Unknown', 'Rate']}
            tableRows={[
              ...deptKeys.map((d) => [
                d,
                DEPARTMENT_SCALE_STATS[d].voluntaryExits,
                DEPARTMENT_SCALE_STATS[d].involuntaryExits,
                DEPARTMENT_SCALE_STATS[d].unknownExits,
                `${DEPARTMENT_SCALE_STATS[d].attritionRate.toFixed(1)}%`,
              ]),
              ['Unclassified (n = 4)', '—', '—', '—', 'Suppressed (n < 5)'],
            ]}
          >
            <HorizontalBarList
              barColorClass="bg-slate-800"
              valueSuffix="%"
              items={[
                ...deptKeys.map((d) => ({
                  label: d,
                  value: DEPARTMENT_SCALE_STATS[d].attritionRate,
                  suppressed: testSmallGroupSuppression,
                  suppressedLabel: 'Suppressed (n < 5 privacy policy)',
                  secondaryLabel: `${
                    DEPARTMENT_SCALE_STATS[d].voluntaryExits +
                    DEPARTMENT_SCALE_STATS[d].involuntaryExits +
                    DEPARTMENT_SCALE_STATS[d].unknownExits
                  } exits`,
                })),
                {
                  label: 'Unclassified Group',
                  value: 0,
                  suppressed: true,
                  suppressedLabel: 'Suppressed (n = 4 < 5)',
                },
              ]}
            />
          </ChartCard>
        </div>
      </div>

      {/* Non-Causal Interpretation Notice (FR-ATTR-05) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="flex items-start gap-3">
          <Info className="w-4 h-4 text-blue-800 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Descriptive Correlation Only (FR-ATTR-05)
            </h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Department and period comparisons observe historical exit volume and trend variance. They do not assert causal drivers without validated exit-interview evidence.
            </p>
          </div>
        </div>
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Small-Group Confidentiality Suppression (FR-ATTR-02)
            </h3>
            <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
              Segments containing fewer than 5 employees automatically suppress exit counts and percentages to prevent indirect identification of individuals.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
