import React, { useState } from 'react';
import { Lock, Search, UserCheck, X, AlertCircle } from 'lucide-react';
import {
  EmployeeRecord,
  EmploymentStatus,
  GlobalFilterState,
  MetricGlossaryEntry,
  ScreenSimulationMode,
  TenantWorkspace,
  WorkspaceUser,
} from '../../types/hr';
import { DEPARTMENT_SCALE_STATS, REPORTING_PERIODS } from '../../data/hrMockData';
import { formatINR, formatNumberIN } from '../../utils/formatting';
import { GlobalFilterBar } from '../ui/GlobalFilterBar';
import { ChartCard, HorizontalBarList } from '../ui/Charts';
import {
  EmptyStatePanel,
  KpiSkeletonStrip,
  LoadingSkeletonBlock,
  PartialDataNotice,
} from '../ui/StateViews';

export function EmployeeAnalyticsScreen({
  filters,
  onChangeFilters,
  tenant,
  currentUser,
  employees,
  simulationMode,
  onOpenGlossaryMetric,
  glossary,
}: {
  filters: GlobalFilterState;
  onChangeFilters: (next: GlobalFilterState) => void;
  tenant: TenantWorkspace;
  currentUser: WorkspaceUser;
  employees: EmployeeRecord[];
  simulationMode: ScreenSimulationMode;
  onOpenGlossaryMetric: (metric: MetricGlossaryEntry) => void;
  glossary: MetricGlossaryEntry[];
}) {
  const [statusFilter, setStatusFilter] = useState<'All' | EmploymentStatus>('All');
  const [locationFilter, setLocationFilter] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [includeUnclassified, setIncludeUnclassified] = useState(true);
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeRecord | null>(null);

  const effectiveDept = currentUser.departmentScope ?? filters.department;
  const activePeriod = REPORTING_PERIODS.find((p) => p.id === filters.periodId) ?? REPORTING_PERIODS[0];
  const headcountMetric = glossary.find((g) => g.id === 'm_headcount') ?? glossary[0];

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
          title="No employee records available for this period"
          description="Select an active reporting period or upload a validated employee master dataset."
          primaryActionLabel="Reset to FY 2026–27 YTD"
          onPrimaryAction={() => onChangeFilters({ ...filters, periodId: 'fy26_ytd' })}
        />
      </div>
    );
  }

  // Tenant-isolated + Department-scoped records
  const tenantEmployees = employees.filter((e) => e.tenantId === tenant.id);
  const scopedRecords = tenantEmployees.filter((e) => {
    if (effectiveDept !== 'All') {
      return e.department === effectiveDept;
    }
    if (!includeUnclassified && e.department === null) {
      return false;
    }
    return true;
  });

  const filteredDirectory = scopedRecords.filter((e) => {
    if (statusFilter !== 'All' && e.status !== statusFilter) return false;
    if (locationFilter !== 'All' && e.location !== locationFilter) return false;
    if (
      searchQuery.trim() &&
      !`${e.name} ${e.employeeCode} ${e.roleTitle} ${e.department ?? 'Unclassified'}`
        .toLowerCase()
        .includes(searchQuery.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const locations = Array.from(new Set(tenantEmployees.map((e) => e.location)));

  const deptKeys =
    effectiveDept === 'All'
      ? Object.keys(DEPARTMENT_SCALE_STATS).filter((d) => includeUnclassified || d !== 'Unclassified')
      : Object.keys(DEPARTMENT_SCALE_STATS).filter((d) => d === effectiveDept);

  const totalHeadcount = deptKeys.reduce((s, d) => s + DEPARTMENT_SCALE_STATS[d].activeHeadcount, 0);
  const fullTimeCount = deptKeys.reduce((s, d) => s + DEPARTMENT_SCALE_STATS[d].fullTime, 0);
  const contractCount = deptKeys.reduce((s, d) => s + DEPARTMENT_SCALE_STATS[d].contract, 0);
  const probationCount = deptKeys.reduce((s, d) => s + DEPARTMENT_SCALE_STATS[d].probation, 0);
  const unclassifiedCount = DEPARTMENT_SCALE_STATS.Unclassified.activeHeadcount;

  return (
    <div className="space-y-5">
      <GlobalFilterBar
        filters={filters}
        onChangeFilters={onChangeFilters}
        periods={REPORTING_PERIODS}
        tenant={tenant}
        currentUser={currentUser}
        extraControls={
          effectiveDept === 'All' && (
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={includeUnclassified}
                onChange={(e) => setIncludeUnclassified(e.target.checked)}
                className="rounded border-slate-300 text-blue-800 focus:ring-blue-700"
              />
              <span>Include Unclassified ({unclassifiedCount})</span>
            </label>
          )
        }
      />

      {/* FR-EMP-04: Disclose unclassified / missing attributes */}
      {effectiveDept === 'All' && (
        <PartialDataNotice
          title="Unclassified Attribute Disclosure (FR-EMP-04)"
          details={
            includeUnclassified
              ? `${unclassifiedCount} employee records have a blank department attribute in the source master file and are explicitly shown under "Unclassified".`
              : `${unclassifiedCount} unclassified employee records are currently excluded from department breakdowns.`
          }
        />
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Scoped Workforce</span>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
            {formatNumberIN(totalHeadcount)}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {effectiveDept === 'All' ? 'All organizational units' : effectiveDept}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Full-Time Employees</span>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
            {formatNumberIN(fullTimeCount)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {totalHeadcount > 0 ? ((fullTimeCount / totalHeadcount) * 100).toFixed(1) : 0}% of scoped total
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">Contract Staff</span>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
            {formatNumberIN(contractCount)}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {totalHeadcount > 0 ? ((contractCount / totalHeadcount) * 100).toFixed(1) : 0}% of scoped total
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <span className="text-xs font-medium text-slate-600">In Probation</span>
          <p className="text-2xl font-semibold text-slate-900 font-mono tabular-nums mt-1.5">
            {formatNumberIN(probationCount)}
          </p>
          <p className="text-xs text-slate-500 mt-1">Within initial 6-month confirmation window</p>
        </div>
      </div>

      {/* Composition Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <ChartCard
          title="Headcount by Department"
          subtitle="Reconciles to active employee master"
          unit="Employees"
          periodLabel={activePeriod.shortLabel}
          onOpenMetricInfo={() => onOpenGlossaryMetric(headcountMetric)}
          tableHeaders={['Department', 'Active', 'Full-time', 'Contract']}
          tableRows={deptKeys.map((d) => [
            d,
            DEPARTMENT_SCALE_STATS[d].activeHeadcount,
            DEPARTMENT_SCALE_STATS[d].fullTime,
            DEPARTMENT_SCALE_STATS[d].contract,
          ])}
        >
          <HorizontalBarList
            items={deptKeys.map((d) => ({
              label: d,
              value: DEPARTMENT_SCALE_STATS[d].activeHeadcount,
              secondaryLabel: `${DEPARTMENT_SCALE_STATS[d].avgTenureMonths}m avg tenure`,
            }))}
          />
        </ChartCard>

        <ChartCard
          title="Employment Status & Tenure Summary"
          subtitle="Active vs Probation vs Notice Period"
          unit="Employees"
          periodLabel={activePeriod.shortLabel}
          onOpenMetricInfo={() => onOpenGlossaryMetric(headcountMetric)}
          tableHeaders={['Status', 'Count']}
          tableRows={[
            ['Confirmed Full-time / Active', fullTimeCount - probationCount],
            ['Probation', probationCount],
            ['Contract', contractCount],
            [
              'Serving Notice Period',
              deptKeys.reduce((s, d) => s + DEPARTMENT_SCALE_STATS[d].onNotice, 0),
            ],
          ]}
        >
          <HorizontalBarList
            barColorClass="bg-teal-700"
            items={[
              {
                label: 'Confirmed Active',
                value: Math.max(0, fullTimeCount - probationCount),
              },
              {
                label: 'Probation',
                value: probationCount,
              },
              {
                label: 'Contract',
                value: contractCount,
              },
              {
                label: 'On Notice',
                value: deptKeys.reduce((s, d) => s + DEPARTMENT_SCALE_STATS[d].onNotice, 0),
              },
            ]}
          />
        </ChartCard>
      </div>

      {/* Employee-Level Detail Directory (Strictly gated by FR-EMP-03) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Employee Directory Sample</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {currentUser.canViewEmployeeDetails
                ? 'Showing permitted employee records within your authorized tenant and department scope.'
                : 'Restricted to aggregate summaries for your role.'}
            </p>
          </div>

          {currentUser.canViewEmployeeDetails && (
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search name, code, role..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md focus-visible:outline-2 focus-visible:outline-blue-700"
                />
              </div>

              <select
                aria-label="Filter by employment status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'All' | EmploymentStatus)}
                className="text-xs bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5"
              >
                <option value="All">All Statuses</option>
                <option value="Active">Active</option>
                <option value="Probation">Probation</option>
                <option value="On Notice">On Notice</option>
                <option value="Exited">Exited</option>
              </select>

              <select
                aria-label="Filter by Mumbai office location"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="text-xs bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5"
              >
                <option value="All">All Locations</option>
                {locations.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {!currentUser.canViewEmployeeDetails ? (
          <div className="bg-slate-50 border border-slate-200 rounded-md p-6 flex items-start gap-3">
            <Lock className="w-5 h-5 text-slate-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Individual employee details are hidden for {currentUser.role}
              </p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Per PRD FR-EMP-03 and executive least-privilege policy, roles without explicit employee-level permission view aggregate department compositions only.
              </p>
            </div>
          </div>
        ) : filteredDirectory.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">
            No employee records match your selected search or status filters.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-medium">Employee Code</th>
                  <th className="px-3 py-2.5 font-medium">Name & Role</th>
                  <th className="px-3 py-2.5 font-medium">Department</th>
                  <th className="px-3 py-2.5 font-medium">Location</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium text-right">Tenure</th>
                  <th className="px-3 py-2.5 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDirectory.map((emp) => (
                  <tr key={emp.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono tabular-nums text-slate-600">
                      {emp.employeeCode}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-medium text-slate-900 block">{emp.name}</span>
                      <span className="text-slate-500">{emp.roleTitle}</span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">
                      {emp.department ?? (
                        <span className="text-amber-800 inline-flex items-center gap-1">
                          <AlertCircle className="w-3 h-3" />
                          Unclassified
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{emp.location}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`font-medium ${
                          emp.status === 'Active'
                            ? 'text-emerald-700'
                            : emp.status === 'Probation'
                            ? 'text-blue-800'
                            : emp.status === 'On Notice'
                            ? 'text-amber-700'
                            : 'text-slate-500'
                        }`}
                      >
                        {emp.status} · {emp.employmentType}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-700">
                      {emp.tenureMonths}m
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedEmployee(emp)}
                        className="text-blue-800 hover:underline font-medium whitespace-nowrap"
                      >
                        Inspect
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Employee Detail Drawer (Salary hidden unless explicitly permitted!) */}
      {selectedEmployee && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md bg-white h-full border-l border-slate-200 p-6 overflow-y-auto">
            <div className="flex items-start justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <p className="text-xs font-mono text-slate-500">{selectedEmployee.employeeCode}</p>
                <h3 className="text-lg font-semibold text-slate-900 mt-0.5">
                  {selectedEmployee.name}
                </h3>
                <p className="text-xs text-slate-600">{selectedEmployee.roleTitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedEmployee(null)}
                className="p-2 text-slate-500 hover:text-slate-900 rounded-md"
                aria-label="Close employee profile"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="mt-5 space-y-3 text-xs">
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Department</span>
                <span className="font-medium text-slate-900">
                  {selectedEmployee.department ?? 'Unclassified'}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Status</span>
                <span className="font-medium text-slate-900">
                  {selectedEmployee.status} ({selectedEmployee.employmentType})
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Work Location</span>
                <span className="font-medium text-slate-900">{selectedEmployee.location}</span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Join Date & Tenure</span>
                <span className="font-mono tabular-nums text-slate-900">
                  {selectedEmployee.joinDate} ({selectedEmployee.tenureMonths} months)
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-slate-100">
                <span className="text-slate-500">Reporting Manager</span>
                <span className="font-medium text-slate-900">{selectedEmployee.managerName}</span>
              </div>

              <div className="pt-3">
                <span className="text-slate-500 block mb-1.5">Compensation Record</span>
                {currentUser.hasSalaryPermission && currentUser.salaryDetailLevel === 'detailed' ? (
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-3 space-y-1.5">
                    <div className="flex justify-between">
                      <span className="text-slate-600">Annual CTC</span>
                      <span className="font-mono tabular-nums font-semibold text-slate-900">
                        {formatINR(selectedEmployee.annualCtcInr)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-600">Monthly Gross</span>
                      <span className="font-mono tabular-nums text-slate-800">
                        {formatINR(selectedEmployee.monthlyGrossInr)}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-50 border border-slate-200 rounded-md p-3 flex items-center gap-2 text-slate-600">
                    <Lock className="w-3.5 h-3.5 shrink-0" />
                    <span>Individual compensation fields restricted for your current role.</span>
                  </div>
                )}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 flex items-center gap-2 text-xs text-slate-500">
              <UserCheck className="w-4 h-4 text-slate-400 shrink-0" />
              <span>Read-only analytics profile. Source updates occur via HRIS/Data Import.</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
