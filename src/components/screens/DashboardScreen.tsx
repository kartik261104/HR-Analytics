import React, { useState } from 'react';
import {
  ArrowRight,
  HelpCircle,
  Lock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import {
  GlobalFilterState,
  MetricGlossaryEntry,
  ScreenId,
  ScreenSimulationMode,
  TenantWorkspace,
  WorkspaceUser,
} from '../../types/hr';
import {
  ATTENDANCE_BY_DEPT,
  DEPARTMENT_SCALE_STATS,
  MONTHLY_TRENDS_2026,
  PERFORMANCE_CYCLES,
  REPORTING_PERIODS,
} from '../../data/hrMockData';
import { formatINRShort, formatNumberIN, formatPercent } from '../../utils/formatting';
import { GlobalFilterBar } from '../ui/GlobalFilterBar';
import { ChartCard, HorizontalBarList, TrendLineChart } from '../ui/Charts';
import {
  EmptyStatePanel,
  ErrorStateWidget,
  KpiSkeletonStrip,
  LoadingSkeletonBlock,
  PartialDataNotice,
  StaleDataBanner,
} from '../ui/StateViews';

export function DashboardScreen({
  filters,
  onChangeFilters,
  tenant,
  currentUser,
  simulationMode,
  onDrillDown,
  onOpenGlossaryMetric,
  glossary,
  onNavigate,
}: {
  filters: GlobalFilterState;
  onChangeFilters: (next: GlobalFilterState) => void;
  tenant: TenantWorkspace;
  currentUser: WorkspaceUser;
  simulationMode: ScreenSimulationMode;
  onDrillDown: (screen: ScreenId, preservedDept?: string) => void;
  onOpenGlossaryMetric: (metric: MetricGlossaryEntry) => void;
  glossary: MetricGlossaryEntry[];
  onNavigate: (screen: ScreenId) => void;
}) {
  const [retriedAttritionWidget, setRetriedAttritionWidget] = useState(false);

  const activePeriod = REPORTING_PERIODS.find((p) => p.id === filters.periodId) ?? REPORTING_PERIODS[0];
  const effectiveDept = currentUser.departmentScope ?? filters.department;

  const findMetric = (id: string) => glossary.find((g) => g.id === id) ?? glossary[0];
  const incompleteSetupCount = tenant.setupSteps.filter((s) => s.required && !s.completed).length;

  // Loading state (FR-DASH-05)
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
        <KpiSkeletonStrip count={currentUser.hasSalaryPermission ? 5 : 4} />
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-5">
          <LoadingSkeletonBlock rows={5} />
          <LoadingSkeletonBlock rows={5} />
        </div>
      </div>
    );
  }

  // Empty state when pre-onboarding period selected or empty simulation active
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
          title={`No validated workforce data for ${activePeriod.label}`}
          description="No employee, attendance, or review datasets were published for this reporting window. Missing periods are never displayed as zero."
          primaryActionLabel="Switch to FY 2026–27 YTD"
          onPrimaryAction={() =>
            onChangeFilters({ ...filters, periodId: 'fy26_ytd' })
          }
          secondaryActionLabel={currentUser.canImportData ? 'Open Data Import' : undefined}
          onSecondaryAction={
            currentUser.canImportData ? () => onNavigate('import') : undefined
          }
        />
      </div>
    );
  }

  // Compute scoped metrics
  const deptKeys =
    effectiveDept === 'All'
      ? Object.keys(DEPARTMENT_SCALE_STATS)
      : Object.keys(DEPARTMENT_SCALE_STATS).filter((k) => k === effectiveDept);

  const totalHeadcount = deptKeys.reduce(
    (sum, k) => sum + (DEPARTMENT_SCALE_STATS[k]?.activeHeadcount ?? 0),
    0
  );
  const priorHeadcount = deptKeys.reduce(
    (sum, k) => sum + (DEPARTMENT_SCALE_STATS[k]?.priorHeadcount ?? 0),
    0
  );
  const headcountDeltaPct =
    priorHeadcount > 0 ? ((totalHeadcount - priorHeadcount) / priorHeadcount) * 100 : 0;

  const scopedAttendance =
    effectiveDept === 'All'
      ? ATTENDANCE_BY_DEPT
      : ATTENDANCE_BY_DEPT.filter((a) => a.department === effectiveDept);

  const avgAttendance =
    scopedAttendance.length > 0
      ? scopedAttendance.reduce((sum, a) => sum + a.presentPct * a.headcount, 0) /
        scopedAttendance.reduce((sum, a) => sum + a.headcount, 0)
      : 0;
  const avgMissingAttendance =
    scopedAttendance.length > 0
      ? scopedAttendance.reduce((sum, a) => sum + a.missingUnloggedPct * a.headcount, 0) /
        scopedAttendance.reduce((sum, a) => sum + a.headcount, 0)
      : 0;

  const latestCycle = PERFORMANCE_CYCLES[0];
  const cycleScopedDepts =
    effectiveDept === 'All'
      ? latestCycle.departmentCoverage
      : latestCycle.departmentCoverage.filter((d) => d.department === effectiveDept);
  const totalEligible = cycleScopedDepts.reduce((s, d) => s + d.eligible, 0);
  const totalCompleted = cycleScopedDepts.reduce((s, d) => s + d.completed, 0);
  const reviewCompletionPct = totalEligible > 0 ? (totalCompleted / totalEligible) * 100 : 0;

  const totalExits = deptKeys.reduce(
    (s, k) =>
      s +
      (DEPARTMENT_SCALE_STATS[k]?.voluntaryExits ?? 0) +
      (DEPARTMENT_SCALE_STATS[k]?.involuntaryExits ?? 0) +
      (DEPARTMENT_SCALE_STATS[k]?.unknownExits ?? 0),
    0
  );
  const annualizedAttritionPct =
    totalHeadcount > 0 ? ((totalExits / ((totalHeadcount + priorHeadcount) / 2)) * (12 / 8) * 100) : 0;

  const totalPayrollLakhs = deptKeys.reduce(
    (s, k) => s + (DEPARTMENT_SCALE_STATS[k]?.annualPayrollLakhs ?? 0),
    0
  );
  const priorPayrollLakhs = deptKeys.reduce(
    (s, k) => s + (DEPARTMENT_SCALE_STATS[k]?.priorPayrollLakhs ?? 0),
    0
  );

  // Scale trends proportionally if single department is filtered
  const scaleRatio = effectiveDept === 'All' ? 1 : totalHeadcount / 420;
  const headcountSeries = MONTHLY_TRENDS_2026.map((pt) => ({
    label: pt.month,
    value: Math.round(pt.headcount * scaleRatio),
    secondaryValue: Math.round(pt.headcount * scaleRatio * 0.94),
    isPartial: pt.isPartialHistory,
  }));

  const showAttritionError = simulationMode === 'partial-error' && !retriedAttritionWidget;

  return (
    <div className="space-y-5">
      <GlobalFilterBar
        filters={filters}
        onChangeFilters={onChangeFilters}
        periods={REPORTING_PERIODS}
        tenant={tenant}
        currentUser={currentUser}
      />

      {simulationMode === 'stale' && (
        <StaleDataBanner
          lastRefreshedAt={tenant.lastRefreshedAt}
          onGoToImport={currentUser.canImportData ? () => onNavigate('import') : undefined}
        />
      )}

      {incompleteSetupCount > 0 && (
        <div className="bg-blue-50 border border-blue-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-blue-950">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-blue-700 shrink-0" />
            <span>
              <strong>Workspace setup incomplete:</strong> {incompleteSetupCount} required onboarding step(s) remain before all datasets are marked current.
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('setup')}
            className="px-3 py-1 bg-white border border-blue-300 rounded font-medium text-blue-900 hover:bg-blue-100/50 whitespace-nowrap"
          >
            Continue Setup
          </button>
        </div>
      )}

      {activePeriod.hasPartialHistory && activePeriod.historyCaveat && (
        <PartialDataNotice
          title="Partial Historical Coverage"
          details={activePeriod.historyCaveat}
        />
      )}

      {/* Primary KPI Strip */}
      <div
        className={`grid grid-cols-1 sm:grid-cols-2 ${
          currentUser.hasSalaryPermission ? 'xl:grid-cols-5' : 'xl:grid-cols-4'
        } gap-4`}
      >
        {/* KPI 1: Headcount */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">Active Headcount</span>
              <button
                type="button"
                onClick={() => onOpenGlossaryMetric(findMetric('m_headcount'))}
                className="text-slate-400 hover:text-blue-700 p-0.5"
                aria-label="Definition for Active Headcount"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
              {formatNumberIN(totalHeadcount)}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {filters.comparePriorPeriod && activePeriod.comparablePriorLabel
                ? `${headcountDeltaPct >= 0 ? '+' : ''}${headcountDeltaPct.toFixed(1)}% vs prior (${formatNumberIN(priorHeadcount)})`
                : `${effectiveDept === 'All' ? 'Includes 4 unclassified records' : effectiveDept}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onDrillDown('employees', effectiveDept)}
            className="mt-4 pt-3 border-t border-slate-100 w-full flex items-center justify-between text-xs font-medium text-blue-800 hover:text-blue-950"
          >
            <span>Open Employee Analytics</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* KPI 2: Attendance */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">Attendance Rate</span>
              <button
                type="button"
                onClick={() => onOpenGlossaryMetric(findMetric('m_attendance_rate'))}
                className="text-slate-400 hover:text-blue-700 p-0.5"
                aria-label="Definition for Attendance Rate"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
              {formatPercent(avgAttendance)}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              Missing/unlogged: {formatPercent(avgMissingAttendance)} (excluded from absence)
            </p>
          </div>
          <button
            type="button"
            onClick={() => onDrillDown('attendance', effectiveDept)}
            className="mt-4 pt-3 border-t border-slate-100 w-full flex items-center justify-between text-xs font-medium text-blue-800 hover:text-blue-950"
          >
            <span>Open Attendance Analytics</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* KPI 3: Performance Coverage */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">Review Completion</span>
              <button
                type="button"
                onClick={() => onOpenGlossaryMetric(findMetric('m_review_coverage'))}
                className="text-slate-400 hover:text-blue-700 p-0.5"
                aria-label="Definition for Review Completion"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
              {formatPercent(reviewCompletionPct)}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {formatNumberIN(totalCompleted)} of {formatNumberIN(totalEligible)} eligible reviewed
            </p>
          </div>
          <button
            type="button"
            onClick={() => onDrillDown('performance', effectiveDept)}
            className="mt-4 pt-3 border-t border-slate-100 w-full flex items-center justify-between text-xs font-medium text-blue-800 hover:text-blue-950"
          >
            <span>Open Performance Analytics</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* KPI 4: Annualized Attrition */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-600">Annualized Attrition</span>
              <button
                type="button"
                onClick={() => onOpenGlossaryMetric(findMetric('m_attrition_rate'))}
                className="text-slate-400 hover:text-blue-700 p-0.5"
                aria-label="Definition for Annualized Attrition"
              >
                <HelpCircle className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
              {totalHeadcount < 5 ? 'Suppressed' : formatPercent(annualizedAttritionPct)}
            </p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">
              {formatNumberIN(totalExits)} total exits · descriptive trend only
            </p>
          </div>
          <button
            type="button"
            onClick={() => onDrillDown('attrition', effectiveDept)}
            className="mt-4 pt-3 border-t border-slate-100 w-full flex items-center justify-between text-xs font-medium text-blue-800 hover:text-blue-950"
          >
            <span>Open Attrition Analytics</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* KPI 5: Authorized Payroll Cost (Strictly Permission-Gated FR-SAL-01) */}
        {currentUser.hasSalaryPermission && (
          <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-slate-600">Annualized Payroll (INR)</span>
                <button
                  type="button"
                  onClick={() => onOpenGlossaryMetric(findMetric('m_total_payroll'))}
                  className="text-slate-400 hover:text-blue-700 p-0.5"
                  aria-label="Definition for Authorized Payroll Cost"
                >
                  <HelpCircle className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-2">
                {formatINRShort(totalPayrollLakhs * 100000)}
              </p>
              <p className="text-xs text-slate-500 mt-1 tabular-nums">
                {filters.comparePriorPeriod
                  ? `Prior: ${formatINRShort(priorPayrollLakhs * 100000)}`
                  : `Basis: Annual CTC · ${currentUser.salaryDetailLevel} view`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDrillDown('salary', effectiveDept)}
              className="mt-4 pt-3 border-t border-slate-100 w-full flex items-center justify-between text-xs font-medium text-blue-800 hover:text-blue-950"
            >
              <span>Open Salary Analytics</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </div>

      {/* Main Chart Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7">
          <ChartCard
            title="Workforce Headcount Trend"
            subtitle={effectiveDept === 'All' ? 'Organization-wide active workforce' : `${effectiveDept} active workforce`}
            unit="Employees"
            periodLabel={activePeriod.shortLabel}
            onOpenMetricInfo={() => onOpenGlossaryMetric(findMetric('m_headcount'))}
            legend={[
              { label: 'Active Headcount', colorClass: 'bg-blue-800' },
              ...(filters.comparePriorPeriod
                ? [{ label: 'Prior Equivalent Period', colorClass: 'bg-slate-400', dashed: true }]
                : []),
              { label: 'Partial Log Coverage (Apr–May)', colorClass: 'bg-amber-300' },
            ]}
            tableHeaders={['Month', 'Headcount', 'Hires', 'Exits']}
            tableRows={MONTHLY_TRENDS_2026.map((m) => [
              m.month,
              Math.round(m.headcount * scaleRatio),
              Math.round(m.hires * scaleRatio),
              Math.round(m.exits * scaleRatio),
            ])}
            footerNote="Click any KPI card above to drill down into the underlying analytics module with active filters preserved."
          >
            <TrendLineChart
              data={headcountSeries}
              primaryLabel="Headcount"
              secondaryLabel="Prior Period"
              showSecondary={filters.comparePriorPeriod}
            />
          </ChartCard>
        </div>

        <div className="lg:col-span-5">
          {showAttritionError ? (
            <ErrorStateWidget
              title="Attrition Breakdown Service Unavailable"
              message="The exit-events aggregation endpoint timed out for this widget. Click retry to fetch the latest validated summary."
              onRetry={() => setRetriedAttritionWidget(true)}
            />
          ) : (
            <ChartCard
              title="Headcount by Department"
              subtitle="Approved organizational breakdown"
              unit="Employees"
              periodLabel={activePeriod.shortLabel}
              onOpenMetricInfo={() => onOpenGlossaryMetric(findMetric('m_headcount'))}
              tableHeaders={['Department', 'Active', 'On Notice', 'Probation']}
              tableRows={deptKeys.map((dept) => [
                dept,
                DEPARTMENT_SCALE_STATS[dept].activeHeadcount,
                DEPARTMENT_SCALE_STATS[dept].onNotice,
                DEPARTMENT_SCALE_STATS[dept].probation,
              ])}
              footerNote="Unclassified records (4) are explicitly surfaced rather than silently dropped."
            >
              <HorizontalBarList
                items={deptKeys.map((dept) => ({
                  label: dept,
                  value: DEPARTMENT_SCALE_STATS[dept].activeHeadcount,
                  secondaryLabel: `${DEPARTMENT_SCALE_STATS[dept].probation} prob.`,
                }))}
                onRowClick={(dept) => {
                  if (dept !== 'Unclassified' && currentUser.departmentScope === null) {
                    onDrillDown('employees', dept);
                  }
                }}
              />
            </ChartCard>
          )}
        </div>
      </div>

      {/* Bottom Governance & Role Scope Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between gap-3 mb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900">
                Department Attendance & Data Coverage
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Missing/unlogged punches are separated from recorded absences per FR-ATT-03
              </p>
            </div>
            <button
              type="button"
              onClick={() => onDrillDown('attendance', effectiveDept)}
              className="text-xs font-medium text-blue-800 hover:underline whitespace-nowrap"
            >
              Full Attendance →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 text-slate-500">
                <tr>
                  <th className="py-2 pr-3 font-medium">Department</th>
                  <th className="py-2 px-3 font-medium text-right">Present</th>
                  <th className="py-2 px-3 font-medium text-right">Leave</th>
                  <th className="py-2 px-3 font-medium text-right">Recorded Absence</th>
                  <th className="py-2 pl-3 font-medium text-right">Missing / Unlogged</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {scopedAttendance.map((row) => (
                  <tr key={row.department} className="hover:bg-slate-50">
                    <td className="py-2.5 pr-3 font-medium text-slate-900">{row.department}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700 font-medium">
                      {row.presentPct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {row.approvedLeavePct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-red-700">
                      {row.recordedAbsencePct.toFixed(1)}%
                    </td>
                    <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-amber-700">
                      {row.missingUnloggedPct.toFixed(1)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <h3 className="text-base font-semibold text-slate-900 mb-1">
              Active Session Access & Data Readiness
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Least-privilege permissions currently enforced for {currentUser.name}
            </p>
            <div className="space-y-3 text-xs">
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Department Scope</span>
                <span className="font-medium text-slate-900">
                  {currentUser.departmentScope ?? 'All Departments (Org-wide)'}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Employee-Level Directory</span>
                <span className="font-medium text-slate-900 inline-flex items-center gap-1">
                  {currentUser.canViewEmployeeDetails ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      Permitted
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-slate-500" />
                      Aggregate Only
                    </>
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between py-2 border-b border-slate-100">
                <span className="text-slate-600">Salary Analytics Access</span>
                <span className="font-medium text-slate-900 inline-flex items-center gap-1">
                  {currentUser.hasSalaryPermission ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      Granted ({currentUser.salaryDetailLevel})
                    </>
                  ) : (
                    <>
                      <Lock className="w-3.5 h-3.5 text-slate-500" />
                      Restricted
                    </>
                  )}
                </span>
              </div>
              <div className="flex items-center justify-between py-2">
                <span className="text-slate-600">Dataset Freshness</span>
                <span className="font-mono tabular-nums text-slate-900">{tenant.lastRefreshedAt}</span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => onNavigate('reports')}
              className="px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors"
            >
              Generate Authorized Report
            </button>
            <button
              type="button"
              onClick={() => onNavigate('glossary')}
              className="px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-md hover:bg-slate-50 transition-colors"
            >
              Metric Glossary
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
