import React from 'react';
import { Calendar, Filter, Lock, Clock, GitCompare } from 'lucide-react';
import {
  GlobalFilterState,
  ReportingPeriodId,
  ReportingPeriodOption,
  TenantWorkspace,
  WorkspaceUser,
} from '../../types/hr';

export function GlobalFilterBar({
  filters,
  onChangeFilters,
  periods,
  tenant,
  currentUser,
  showCompareToggle = true,
  extraControls,
}: {
  filters: GlobalFilterState;
  onChangeFilters: (next: GlobalFilterState) => void;
  periods: ReportingPeriodOption[];
  tenant: TenantWorkspace;
  currentUser: WorkspaceUser;
  showCompareToggle?: boolean;
  extraControls?: React.ReactNode;
}) {
  const isDeptLocked = currentUser.departmentScope !== null;
  const activePeriod = periods.find((p) => p.id === filters.periodId) ?? periods[0];

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-3.5 mb-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          {/* Reporting Period Selector */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="global-period-select"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              <Calendar className="w-3.5 h-3.5 text-slate-500" />
              Period
            </label>
            <select
              id="global-period-select"
              value={filters.periodId}
              onChange={(e) =>
                onChangeFilters({
                  ...filters,
                  periodId: e.target.value as ReportingPeriodId,
                })
              }
              className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5 focus-visible:outline-2 focus-visible:outline-blue-700"
            >
              {periods.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          {/* Department Scope Selector */}
          <div className="flex items-center gap-2">
            <label
              htmlFor="global-dept-select"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600 whitespace-nowrap"
            >
              {isDeptLocked ? (
                <Lock className="w-3.5 h-3.5 text-amber-700" />
              ) : (
                <Filter className="w-3.5 h-3.5 text-slate-500" />
              )}
              Department
            </label>
            {isDeptLocked ? (
              <span
                className="text-xs font-medium text-slate-900 bg-slate-100 border border-slate-200 rounded-md px-2.5 py-1.5 whitespace-nowrap"
                title="Scoped to your assigned department per RBAC policy"
              >
                {currentUser.departmentScope} (Scoped)
              </span>
            ) : (
              <select
                id="global-dept-select"
                value={filters.department}
                onChange={(e) =>
                  onChangeFilters({
                    ...filters,
                    department: e.target.value,
                  })
                }
                className="text-xs font-medium text-slate-900 bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5 focus-visible:outline-2 focus-visible:outline-blue-700"
              >
                <option value="All">All Departments</option>
                {tenant.departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}
          </div>

          {/* Prior Period Comparison Toggle (FR-DASH-06) */}
          {showCompareToggle && (
            <button
              type="button"
              onClick={() =>
                onChangeFilters({
                  ...filters,
                  comparePriorPeriod: !filters.comparePriorPeriod,
                })
              }
              disabled={!activePeriod.comparablePriorLabel}
              aria-pressed={filters.comparePriorPeriod}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                !activePeriod.comparablePriorLabel
                  ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed'
                  : filters.comparePriorPeriod
                  ? 'bg-blue-50 text-blue-900 border-blue-300'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              <GitCompare className="w-3.5 h-3.5" />
              {activePeriod.comparablePriorLabel
                ? `Compare: ${activePeriod.comparablePriorLabel}`
                : 'Prior comparison unavailable'}
            </button>
          )}

          {extraControls}
        </div>

        {/* Data Freshness & Source Context (FR-DATA-05) */}
        <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
          <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
          <span>Refreshed: {tenant.lastRefreshedAt}</span>
          <span aria-hidden="true">·</span>
          <span className="truncate max-w-[180px]" title={tenant.sourceLabel}>
            {tenant.sourceLabel}
          </span>
        </div>
      </div>
    </div>
  );
}
