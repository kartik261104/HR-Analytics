import React, { useState } from 'react';
import { AlertTriangle, Lock, ShieldCheck } from 'lucide-react';
import {
  EmployeeRecord,
  GlobalFilterState,
  MetricGlossaryEntry,
  ScreenId,
  ScreenSimulationMode,
  TenantWorkspace,
  WorkspaceUser,
} from '../../types/hr';
import {
  DEPARTMENT_SCALE_STATS,
  MONTHLY_TRENDS_2026,
  REPORTING_PERIODS,
} from '../../data/hrMockData';
import { formatINR, formatINRShort } from '../../utils/formatting';
import { GlobalFilterBar } from '../ui/GlobalFilterBar';
import { ChartCard, HorizontalBarList, TrendLineChart } from '../ui/Charts';
import {
  EmptyStatePanel,
  KpiSkeletonStrip,
  LoadingSkeletonBlock,
  UnauthorizedStatePanel,
} from '../ui/StateViews';

export function SalaryAnalyticsScreen({
  filters,
  onChangeFilters,
  tenant,
  currentUser,
  employees,
  simulationMode,
  onOpenGlossaryMetric,
  glossary,
  onNavigate,
}: {
  filters: GlobalFilterState;
  onChangeFilters: (next: GlobalFilterState) => void;
  tenant: TenantWorkspace;
  currentUser: WorkspaceUser;
  employees: EmployeeRecord[];
  simulationMode: ScreenSimulationMode;
  onOpenGlossaryMetric: (metric: MetricGlossaryEntry) => void;
  glossary: MetricGlossaryEntry[];
  onNavigate: (screen: ScreenId) => void;
}) {
  const [payBasis, setPayBasis] = useState<'Annual CTC' | 'Monthly Gross'>('Annual CTC');
  const [simulateMixedCurrency, setSimulateMixedCurrency] = useState(false);

  // FR-SAL-01: Strictly enforce explicit compensation permission before rendering any data
  if (!currentUser.hasSalaryPermission || currentUser.salaryDetailLevel === 'none') {
    return (
      <UnauthorizedStatePanel
        moduleName="Salary Analytics"
        reason={`Your current role (${currentUser.role}) does not hold explicit compensation-data permission. Per PRD FR-SAL-01, salary widgets, distributions, individual records, and exports are withheld server-side.`}
        onReturnDashboard={() => onNavigate('dashboard')}
      />
    );
  }

  const effectiveDept = currentUser.departmentScope ?? filters.department;
  const activePeriod = REPORTING_PERIODS.find((p) => p.id === filters.periodId) ?? REPORTING_PERIODS[0];
  const salaryMetric = glossary.find((g) => g.id === 'm_total_payroll') ?? glossary[0];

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
          title="No validated compensation records for this period"
          description="Approved payroll summaries are unavailable for the selected window."
          primaryActionLabel="Switch to FY 2026–27 YTD"
          onPrimaryAction={() => onChangeFilters({ ...filters, periodId: 'fy26_ytd' })}
        />
      </div>
    );
  }

  const deptKeys =
    effectiveDept === 'All'
      ? Object.keys(DEPARTMENT_SCALE_STATS).filter((d) => d !== 'Unclassified')
      : Object.keys(DEPARTMENT_SCALE_STATS).filter((d) => d === effectiveDept);

  const multiplier = payBasis === 'Annual CTC' ? 1 : 1 / 12;
  const totalPayrollLakhs = deptKeys.reduce(
    (s, d) => s + DEPARTMENT_SCALE_STATS[d].annualPayrollLakhs * multiplier,
    0
  );
  const priorPayrollLakhs = deptKeys.reduce(
    (s, d) => s + DEPARTMENT_SCALE_STATS[d].priorPayrollLakhs * multiplier,
    0
  );
  const totalHeadcount = deptKeys.reduce((s, d) => s + DEPARTMENT_SCALE_STATS[d].activeHeadcount, 0) || 1;
  const avgCompensationInr = (totalPayrollLakhs * 100000) / totalHeadcount;

  const tenantEmployees = employees.filter(
    (e) =>
      e.tenantId === tenant.id &&
      (effectiveDept === 'All' || e.department === effectiveDept)
  );

  const trendSeries = MONTHLY_TRENDS_2026.map((pt) => ({
    label: pt.month,
    value: Number((pt.payrollCostLakhs * (payBasis === 'Annual CTC' ? 12 : 1)).toFixed(1)),
    secondaryValue: Number(
      (pt.payrollCostLakhs * 0.94 * (payBasis === 'Annual CTC' ? 12 : 1)).toFixed(1)
    ),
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
          <div className="flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <label htmlFor="pay-basis-select" className="text-xs font-medium text-slate-600">
                Pay Basis
              </label>
              <select
                id="pay-basis-select"
                value={payBasis}
                onChange={(e) => setPayBasis(e.target.value as 'Annual CTC' | 'Monthly Gross')}
                className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5"
              >
                <option value="Annual CTC">INR · Annual CTC</option>
                <option value="Monthly Gross">INR · Monthly Gross</option>
              </select>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={simulateMixedCurrency}
                onChange={(e) => setSimulateMixedCurrency(e.target.checked)}
                className="rounded border-slate-300 text-blue-800 focus:ring-blue-700"
              />
              <span>Test Mixed Currency Guard</span>
            </label>
          </div>
        }
      />

      {/* FR-SAL-03: Currency, Pay Basis & Components Governance Banner */}
      <div className="bg-white border border-slate-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex items-center gap-2 text-slate-700">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" />
          <span>
            <strong>Currency:</strong> INR (Indian Rupee) · <strong>Pay Basis:</strong> {payBasis} ·{' '}
            <strong>Included Components:</strong> Basic + HRA + Special Allowance + Target Variable
          </span>
        </div>
        <span className="text-slate-500 font-medium">
          View Mode: {currentUser.salaryDetailLevel === 'aggregate' ? 'Aggregate Only (FR-SAL-04)' : 'Detailed Authorized'}
        </span>
      </div>

      {/* FR-SAL-03: Block combined totals when mixed currency or incompatible basis exists */}
      {simulateMixedCurrency ? (
        <div
          className="bg-red-50 border border-red-200 rounded-lg p-6 flex items-start gap-3"
          role="alert"
        >
          <AlertTriangle className="w-5 h-5 text-red-700 shrink-0 mt-0.5" />
          <div>
            <h3 className="text-sm font-semibold text-red-950">
              Combined Payroll Totals Blocked — Incompatible Currency / Pay Basis (FR-SAL-03)
            </h3>
            <p className="text-xs text-red-900 mt-1 leading-relaxed">
              The selected slice contains mixed currencies (INR and USD) or unaligned pay bases (Annual CTC and Monthly Gross) without an approved FX conversion rule. Per data integrity policy, incompatible monetary values are never summed into misleading totals.
            </p>
            <button
              type="button"
              onClick={() => setSimulateMixedCurrency(false)}
              className="mt-3 px-3 py-1.5 text-xs font-medium bg-white border border-red-300 text-red-900 rounded-md hover:bg-red-100/50"
            >
              Filter to Aligned INR ({payBasis}) Records Only
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <span className="text-xs font-medium text-slate-600">
                Total Authorized {payBasis}
              </span>
              <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
                {formatINRShort(totalPayrollLakhs * 100000)}
              </p>
              <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
                {filters.comparePriorPeriod
                  ? `Prior: ${formatINRShort(priorPayrollLakhs * 100000)}`
                  : 'Aligned INR records'}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <span className="text-xs font-medium text-slate-600">Mean {payBasis}</span>
              <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
                {formatINRShort(avgCompensationInr)}
              </p>
              <p className="text-xs text-slate-500 mt-1">Across {totalHeadcount} scoped employees</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <span className="text-xs font-medium text-slate-600">Currency & Basis</span>
              <p className="text-xl font-semibold text-slate-900 mt-2">INR · {payBasis}</p>
              <p className="text-xs text-slate-500 mt-1">No mixed currency summation</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-4">
              <span className="text-xs font-medium text-slate-600">Access Granularity</span>
              <p className="text-xl font-semibold text-slate-900 mt-2 capitalize">
                {currentUser.salaryDetailLevel}
              </p>
              <p className="text-xs text-slate-500 mt-1">
                {currentUser.salaryDetailLevel === 'aggregate'
                  ? 'Individual records locked'
                  : 'Individual drill-down permitted'}
              </p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7">
              <ChartCard
                title={`Comparable ${payBasis} Trend (INR)`}
                subtitle="Historical trend only where currency and pay basis align"
                unit="INR Lakhs"
                periodLabel={activePeriod.shortLabel}
                onOpenMetricInfo={() => onOpenGlossaryMetric(salaryMetric)}
                legend={[
                  { label: `${payBasis} (INR Lakhs)`, colorClass: 'bg-blue-800' },
                  ...(filters.comparePriorPeriod
                    ? [{ label: 'Prior Equivalent Period', colorClass: 'bg-slate-400', dashed: true }]
                    : []),
                ]}
                tableHeaders={['Month', `${payBasis} (INR Lakhs)`]}
                tableRows={trendSeries.map((pt) => [pt.label, pt.value.toFixed(1)])}
              >
                <TrendLineChart
                  data={trendSeries}
                  unitSuffix=" L"
                  primaryLabel={payBasis}
                  secondaryLabel="Prior Period"
                  showSecondary={filters.comparePriorPeriod}
                />
              </ChartCard>
            </div>

            <div className="lg:col-span-5">
              <ChartCard
                title={`Department Payroll Cost (${payBasis})`}
                subtitle="INR Lakhs · Authorized aggregates"
                unit="INR Lakhs"
                periodLabel={activePeriod.shortLabel}
                onOpenMetricInfo={() => onOpenGlossaryMetric(salaryMetric)}
                tableHeaders={['Department', `${payBasis} (INR Lakhs)`, 'Median CTC (INR Lakhs)']}
                tableRows={deptKeys.map((d) => [
                  d,
                  (DEPARTMENT_SCALE_STATS[d].annualPayrollLakhs * multiplier).toFixed(1),
                  (DEPARTMENT_SCALE_STATS[d].medianCtcLakhs * multiplier).toFixed(1),
                ])}
              >
                <HorizontalBarList
                  barColorClass="bg-teal-700"
                  valueSuffix=" L"
                  items={deptKeys.map((d) => ({
                    label: d,
                    value: Number(
                      (DEPARTMENT_SCALE_STATS[d].annualPayrollLakhs * multiplier).toFixed(1)
                    ),
                    secondaryLabel: `Median ${(
                      DEPARTMENT_SCALE_STATS[d].medianCtcLakhs * multiplier
                    ).toFixed(1)}L`,
                  }))}
                />
              </ChartCard>
            </div>
          </div>

          {/* Individual Salary Detail Section (FR-SAL-04 Aggregate-Only vs Detailed) */}
          <section className="bg-white border border-slate-200 rounded-lg p-5">
            <h2 className="text-base font-semibold text-slate-900">
              Individual Compensation Records
            </h2>
            {currentUser.salaryDetailLevel === 'aggregate' ? (
              <div className="mt-3 bg-slate-50 border border-slate-200 rounded-md p-5 flex items-start gap-3">
                <Lock className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Aggregate-Only Compensation Policy Active (FR-SAL-04)
                  </p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Your role ({currentUser.role}) is authorized to view department and company payroll aggregates only. Drill-down to named employee compensation records is disabled.
                  </p>
                </div>
              </div>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2.5 font-medium">Code</th>
                      <th className="px-3 py-2.5 font-medium">Employee</th>
                      <th className="px-3 py-2.5 font-medium">Department</th>
                      <th className="px-3 py-2.5 font-medium">Currency & Basis</th>
                      <th className="px-3 py-2.5 font-medium text-right">Annual CTC</th>
                      <th className="px-3 py-2.5 font-medium text-right">Monthly Gross</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {tenantEmployees.map((emp) => (
                      <tr key={emp.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2.5 font-mono tabular-nums text-slate-600">
                          {emp.employeeCode}
                        </td>
                        <td className="px-3 py-2.5 font-medium text-slate-900">{emp.name}</td>
                        <td className="px-3 py-2.5 text-slate-700">
                          {emp.department ?? 'Unclassified'}
                        </td>
                        <td className="px-3 py-2.5 text-slate-600">
                          {emp.currency} · {emp.payBasis}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">
                          {formatINR(emp.annualCtcInr)}
                        </td>
                        <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                          {formatINR(emp.monthlyGrossInr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
