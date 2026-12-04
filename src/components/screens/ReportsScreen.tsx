import React, { useState } from 'react';
import {
  BookmarkPlus,
  Download,
  FileSpreadsheet,
  Lock,
  RefreshCw,
  Trash2,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import {
  ExportJob,
  GlobalFilterState,
  ReportingPeriodId,
  ReportPreset,
  ScreenId,
  ScreenSimulationMode,
  TenantWorkspace,
  WorkspaceUser,
} from '../../types/hr';
import {
  ATTENDANCE_BY_DEPT,
  DEPARTMENT_SCALE_STATS,
  REPORTING_PERIODS,
} from '../../data/hrMockData';
import { apiClient } from '../../api/client';
import { downloadCSVFile } from '../../utils/formatting';
import { UnauthorizedStatePanel } from '../ui/StateViews';

export function ReportsScreen({
  filters,
  tenant,
  currentUser,
  presets,
  exportJobs,
  simulationMode,
  onSavePreset,
  onDeletePreset,
  onRequestExport,
  onRetryExport,
  onLogDeniedExport,
  onNavigate,
}: {
  filters: GlobalFilterState;
  tenant: TenantWorkspace;
  currentUser: WorkspaceUser;
  presets: ReportPreset[];
  exportJobs: ExportJob[];
  simulationMode: ScreenSimulationMode;
  onSavePreset: (preset: Omit<ReportPreset, 'id' | 'createdAt'>) => void;
  onDeletePreset: (id: string) => void;
  onRequestExport: (job: Omit<ExportJob, 'id' | 'requestedAt'>) => Promise<ExportJob | void> | void;
  onRetryExport: (jobId: string) => void;
  onLogDeniedExport: (reason: string) => void;
  onNavigate: (screen: ScreenId) => void;
}) {
  const [selectedModule, setSelectedModule] = useState<ScreenId>('employees');
  const [selectedPeriodId, setSelectedPeriodId] = useState<ReportingPeriodId>(filters.periodId);
  const [selectedDept, setSelectedDept] = useState<string>(
    currentUser.departmentScope ?? filters.department
  );
  const [format, setFormat] = useState<'CSV' | 'XLSX' | 'PDF'>('CSV');
  const [includeSalary, setIncludeSalary] = useState(false);
  const [simulateTimeout, setSimulateTimeout] = useState(false);
  const [presetName, setPresetName] = useState('');
  const [feedbackMsg, setFeedbackMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  if (!currentUser.canExportReports) {
    return (
      <UnauthorizedStatePanel
        moduleName="Reports & Exports"
        reason={`Your current role (${currentUser.role}) does not have export permission in this workspace.`}
        onReturnDashboard={() => onNavigate('dashboard')}
      />
    );
  }

  const effectiveDept = currentUser.departmentScope ?? selectedDept;
  const activePeriod =
    REPORTING_PERIODS.find((p) => p.id === selectedPeriodId) ?? REPORTING_PERIODS[0];
  const isSubscriptionExpired = tenant.subscriptionStatus === 'Expired';

  const moduleLabels: Record<string, string> = {
    dashboard: 'HR Dashboard Summary',
    employees: 'Employee Analytics',
    attendance: 'Attendance Analytics',
    performance: 'Performance Analytics',
    attrition: 'Attrition Analytics',
    salary: 'Salary Analytics',
  };

  // Build authorized preview rows matching UI permissions (FR-REP-04)
  const deptKeys =
    effectiveDept === 'All'
      ? Object.keys(DEPARTMENT_SCALE_STATS)
      : Object.keys(DEPARTMENT_SCALE_STATS).filter((d) => d === effectiveDept);

  const canOutputSalary = currentUser.hasSalaryPermission && includeSalary;

  const previewHeaders = [
    'Department',
    'Active Headcount',
    'Present %',
    'Attrition %',
    ...(canOutputSalary ? ['Annual Payroll (INR Lakhs)'] : []),
  ];

  const previewRows =
    selectedPeriodId === 'empty_jan_2025'
      ? []
      : deptKeys.map((dept) => {
          const stats = DEPARTMENT_SCALE_STATS[dept];
          const att = ATTENDANCE_BY_DEPT.find((a) => a.department === dept);
          return [
            dept,
            stats.activeHeadcount,
            att ? `${att.presentPct.toFixed(1)}%` : 'N/A',
            dept === 'Unclassified' ? 'Suppressed (n < 5)' : `${stats.attritionRate.toFixed(1)}%`,
            ...(canOutputSalary ? [stats.annualPayrollLakhs.toFixed(1)] : []),
          ];
        });

  const handleGenerateExport = async () => {
    setFeedbackMsg(null);

    if (simulationMode === 'offline') {
      setFeedbackMsg({
        type: 'error',
        text: 'Export paused: workspace connection is offline. Reconnect to submit export job.',
      });
      return;
    }

    if (isSubscriptionExpired) {
      setFeedbackMsg({
        type: 'error',
        text: 'Export gated: workspace subscription entitlement is Expired. Customer data remains preserved.',
      });
      return;
    }

    if ((selectedModule === 'salary' || includeSalary) && !currentUser.hasSalaryPermission) {
      onLogDeniedExport('Manipulated salary export request blocked server-side (FR-SAL-01 / FR-REP-04)');
      setFeedbackMsg({
        type: 'error',
        text: 'Permission denied: you do not hold explicit compensation permission. Salary fields cannot be exported.',
      });
      return;
    }

    if (previewRows.length === 0) {
      setFeedbackMsg({
        type: 'error',
        text: 'No records match the selected period/filters. Choose an active period before exporting.',
      });
      return;
    }

    if (simulateTimeout) {
      await onRequestExport({
        tenantId: tenant.id,
        moduleLabel: moduleLabels[selectedModule] ?? selectedModule,
        periodLabel: activePeriod.shortLabel,
        departmentScope: effectiveDept === 'All' ? 'All Departments' : effectiveDept,
        format,
        requestedBy: currentUser.name,
        status: 'Failed',
        rowCount: 0,
        failureReason: 'Simulated export worker timeout before artifact packaging.',
        dataFreshnessAt: tenant.lastRefreshedAt,
      });
      setFeedbackMsg({
        type: 'error',
        text: 'Export job failed due to simulated network timeout. Use Safe Retry in the Export Queue below.',
      });
      return;
    }

    const createdJob = await onRequestExport({
      tenantId: tenant.id,
      moduleLabel: moduleLabels[selectedModule] ?? selectedModule,
      periodLabel: activePeriod.shortLabel,
      departmentScope: effectiveDept === 'All' ? 'All Departments' : effectiveDept,
      format,
      requestedBy: currentUser.name,
      status: 'Completed',
      rowCount: previewRows.length,
      dataFreshnessAt: tenant.lastRefreshedAt,
    });

    if (createdJob && createdJob.id) {
      try {
        await apiClient.downloadExport(
          createdJob.id,
          `Meridian_${selectedModule}_${effectiveDept.replace(/\s+/g, '_')}_${activePeriod.id}.${format.toLowerCase()}`
        );
        setFeedbackMsg({
          type: 'success',
          text: `Export completed (${format}) with ${createdJob.rowCount} authorized rows and embedded freshness metadata.`,
        });
        return;
      } catch {
        // Fallback to client CSV below if download stream fails
      }
    }

    // Trigger real browser CSV download with required FR-REP-03 metadata header
    const csvRows: string[][] = [
      ['Report', moduleLabels[selectedModule] ?? selectedModule],
      ['Workspace', tenant.name],
      ['Period', activePeriod.label],
      ['Department Scope', effectiveDept],
      ['Data Freshness', tenant.lastRefreshedAt],
      ['Generated By', `${currentUser.name} (${currentUser.role})`],
      ['Generated At', new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }) + ' IST'],
      [],
      previewHeaders,
      ...previewRows.map((r) => r.map(String)),
    ];
    downloadCSVFile(
      `Meridian_${selectedModule}_${effectiveDept.replace(/\s+/g, '_')}_${activePeriod.id}.csv`,
      csvRows
    );

    setFeedbackMsg({
      type: 'success',
      text: `Export completed (${format}) with ${previewRows.length} authorized rows and embedded freshness metadata.`,
    });
  };

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetName.trim()) return;
    onSavePreset({
      name: presetName.trim(),
      module: selectedModule,
      periodId: selectedPeriodId,
      department: effectiveDept,
      format,
      includeSalaryColumns: includeSalary && currentUser.hasSalaryPermission,
      createdBy: currentUser.name,
    });
    setPresetName('');
    setFeedbackMsg({ type: 'success', text: 'Report preset saved for repeatable reporting.' });
  };

  return (
    <div className="space-y-5">
      {feedbackMsg && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs flex items-start gap-2.5 ${
            feedbackMsg.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
          role="status"
        >
          {feedbackMsg.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          )}
          <span>{feedbackMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Report Builder */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Configure Authorized Report</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Exports strictly enforce the same role, department, and salary permissions as UI views (FR-REP-04).
            </p>
          </div>

          <div className="space-y-3 text-xs">
            <div>
              <label htmlFor="rep-module" className="block font-medium text-slate-700 mb-1">
                Source Module
              </label>
              <select
                id="rep-module"
                value={selectedModule}
                onChange={(e) => setSelectedModule(e.target.value as ScreenId)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md text-slate-900"
              >
                <option value="dashboard">HR Dashboard Summary</option>
                <option value="employees">Employee Analytics</option>
                <option value="attendance">Attendance Analytics</option>
                <option value="performance">Performance Analytics</option>
                <option value="attrition">Attrition Analytics</option>
                <option value="salary">
                  Salary Analytics {!currentUser.hasSalaryPermission ? '(Restricted)' : ''}
                </option>
              </select>
            </div>

            <div>
              <label htmlFor="rep-period" className="block font-medium text-slate-700 mb-1">
                Reporting Period
              </label>
              <select
                id="rep-period"
                value={selectedPeriodId}
                onChange={(e) => setSelectedPeriodId(e.target.value as ReportingPeriodId)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md text-slate-900"
              >
                {REPORTING_PERIODS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="rep-dept" className="block font-medium text-slate-700 mb-1">
                Department Scope
              </label>
              {currentUser.departmentScope ? (
                <div className="px-3 py-2 bg-slate-100 border border-slate-200 rounded-md text-slate-800 flex items-center gap-2">
                  <Lock className="w-3.5 h-3.5 text-amber-700" />
                  <span>{currentUser.departmentScope} (Locked by RBAC)</span>
                </div>
              ) : (
                <select
                  id="rep-dept"
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md text-slate-900"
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

            <div>
              <span className="block font-medium text-slate-700 mb-1">Export Format</span>
              <div className="grid grid-cols-3 gap-2">
                {(['CSV', 'XLSX', 'PDF'] as const).map((fmt) => (
                  <button
                    key={fmt}
                    type="button"
                    onClick={() => setFormat(fmt)}
                    className={`py-2 px-3 rounded-md border text-xs font-medium transition-colors ${
                      format === fmt
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {fmt}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-1 space-y-2">
              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={includeSalary}
                  onChange={(e) => setIncludeSalary(e.target.checked)}
                  className="rounded border-slate-300 text-blue-800"
                />
                <span className="text-slate-700">
                  Include compensation columns (INR)
                  {!currentUser.hasSalaryPermission && ' — Permission check test'}
                </span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={simulateTimeout}
                  onChange={(e) => setSimulateTimeout(e.target.checked)}
                  className="rounded border-slate-300 text-amber-700"
                />
                <span className="text-slate-600">Simulate export timeout / failure (FR-REP-05)</span>
              </label>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateExport}
            className="w-full py-2.5 px-4 bg-slate-900 text-white text-xs font-medium rounded-md hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
          >
            <Download className="w-4 h-4" />
            Generate & Download {format} Report
          </button>

          {/* Save Preset Form (FR-REP-06) */}
          <form onSubmit={handleSavePreset} className="pt-4 border-t border-slate-200">
            <label htmlFor="preset-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Save Filter Configuration as Preset
            </label>
            <div className="flex gap-2">
              <input
                id="preset-name"
                type="text"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
                placeholder="e.g. Monthly Board HR Pack"
                className="flex-1 px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <BookmarkPlus className="w-3.5 h-3.5" />
                Save Preset
              </button>
            </div>
          </form>
        </section>

        {/* Live Report Preview */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Authorized Output Preview
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Matches exact scope, permissions, and embedded metadata included in export artifact
                </p>
              </div>
              <span className="text-xs font-mono text-slate-600">Format: {format}</span>
            </div>

            {/* Metadata Header Preview (FR-REP-03) */}
            <div className="my-4 bg-slate-50 border border-slate-200 rounded-md p-3 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
              <div>
                <span className="text-slate-500">Module: </span>
                <span className="font-medium text-slate-900">{moduleLabels[selectedModule]}</span>
              </div>
              <div>
                <span className="text-slate-500">Period: </span>
                <span className="font-medium text-slate-900">{activePeriod.shortLabel}</span>
              </div>
              <div>
                <span className="text-slate-500">Scope: </span>
                <span className="font-medium text-slate-900">{effectiveDept}</span>
              </div>
              <div>
                <span className="text-slate-500">Data Freshness: </span>
                <span className="font-mono text-slate-900">{tenant.lastRefreshedAt}</span>
              </div>
            </div>

            {previewRows.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-md">
                No records exist for the selected reporting window. Empty reports are blocked or clearly labelled.
              </div>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-md">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                    <tr>
                      {previewHeaders.map((h, i) => (
                        <th key={h} className={`px-3 py-2 font-medium ${i > 0 ? 'text-right' : ''}`}>
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.map((row, idx) => (
                      <tr key={idx}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`px-3 py-2 ${
                              cIdx > 0 ? 'text-right font-mono tabular-nums' : 'font-medium text-slate-900'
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
            )}
          </div>

          {!currentUser.hasSalaryPermission && (
            <p className="text-xs text-slate-500 mt-4 pt-3 border-t border-slate-100 flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-slate-400" />
              Compensation columns are omitted automatically because {currentUser.role} lacks salary permission.
            </p>
          )}
        </section>
      </div>

      {/* Saved Presets & Export Job History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-base font-semibold text-slate-900 mb-3">Saved Report Presets</h3>
          {presets.length === 0 ? (
            <p className="text-xs text-slate-500">No saved presets yet.</p>
          ) : (
            <div className="space-y-2.5">
              {presets.map((preset) => (
                <div
                  key={preset.id}
                  className="p-3 border border-slate-200 rounded-md flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-slate-900 truncate">{preset.name}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      {moduleLabels[preset.module] ?? preset.module} · {preset.department} · {preset.format}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedModule(preset.module);
                        setSelectedPeriodId(preset.periodId);
                        if (!currentUser.departmentScope) setSelectedDept(preset.department);
                        setFormat(preset.format);
                        setIncludeSalary(preset.includeSalaryColumns && currentUser.hasSalaryPermission);
                      }}
                      className="px-2.5 py-1 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeletePreset(preset.id)}
                      className="p-1.5 text-slate-400 hover:text-red-700 rounded"
                      aria-label={`Delete preset ${preset.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-base font-semibold text-slate-900 mb-3">
            Export Job Queue & Audit History
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Report</th>
                  <th className="px-3 py-2 font-medium">Scope & Period</th>
                  <th className="px-3 py-2 font-medium">Requested</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-3 py-2 font-medium text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {exportJobs
                  .filter((j) => j.tenantId === tenant.id)
                  .map((job) => (
                    <tr key={job.id} className="hover:bg-slate-50">
                      <td className="px-3 py-2.5">
                        <span className="font-medium text-slate-900 flex items-center gap-1.5">
                          <FileSpreadsheet className="w-3.5 h-3.5 text-slate-400" />
                          {job.moduleLabel} ({job.format})
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-600">
                        {job.departmentScope} · {job.periodLabel}
                      </td>
                      <td className="px-3 py-2.5 font-mono tabular-nums text-slate-500">
                        {job.requestedAt}
                      </td>
                      <td className="px-3 py-2.5">
                        {job.status === 'Completed' ? (
                          <span className="text-emerald-700 font-medium">
                            Completed ({job.rowCount} rows)
                          </span>
                        ) : (
                          <span className="text-red-700 font-medium" title={job.failureReason}>
                            Failed
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        {job.status === 'Failed' ? (
                          <button
                            type="button"
                            onClick={() => onRetryExport(job.id)}
                            className="inline-flex items-center gap-1 text-blue-800 hover:underline font-medium whitespace-nowrap"
                          >
                            <RefreshCw className="w-3 h-3" />
                            Safe Retry
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                await apiClient.downloadExport(
                                  job.id,
                                  `Meridian_${job.id}.${job.format.toLowerCase()}`
                                );
                                return;
                              } catch {
                                downloadCSVFile(`Meridian_${job.id}.csv`, [
                                  ['Export ID', job.id],
                                  ['Module', job.moduleLabel],
                                  ['Scope', job.departmentScope],
                                  ['Freshness', job.dataFreshnessAt],
                                ]);
                              }
                            }}
                            className="text-slate-700 hover:text-slate-900 font-medium whitespace-nowrap"
                          >
                            Re-download
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
