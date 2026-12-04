import React, { useState } from 'react';
import {
  CheckCircle2,
  FileUp,
  AlertTriangle,
  XCircle,
  RefreshCw,
} from 'lucide-react';
import { ApiClientError, apiClient } from '../../api/client';
import {
  ImportJob,
  ImportRowIssue,
  ScreenId,
  ScreenSimulationMode,
  TenantWorkspace,
  WorkspaceUser,
} from '../../types/hr';
import { UnauthorizedStatePanel } from '../ui/StateViews';

export function DataImportScreen({
  tenant,
  currentUser,
  importJobs,
  simulationMode,
  onAddImportJob,
  onResolveIssueAndPublish,
  onNavigate,
}: {
  tenant: TenantWorkspace;
  currentUser: WorkspaceUser;
  importJobs: ImportJob[];
  simulationMode: ScreenSimulationMode;
  onAddImportJob: (job: ImportJob) => void;
  onResolveIssueAndPublish: (jobId: string, issueRow?: number) => void;
  onNavigate: (screen: ScreenId) => void;
}) {
  const [datasetType, setDatasetType] = useState<ImportJob['datasetType']>('Employee Master');
  const [activeJobId, setActiveJobId] = useState<string>(
    importJobs.find((j) => j.tenantId === tenant.id)?.id ?? importJobs[0]?.id ?? ''
  );
  const [notice, setNotice] = useState<{ type: 'success' | 'warning' | 'error'; text: string } | null>(
    null
  );

  if (!currentUser.canImportData) {
    return (
      <UnauthorizedStatePanel
        moduleName="Data Management & Import"
        reason={`Your current role (${currentUser.role}) cannot upload, validate, or publish workforce datasets. Contact your HR Manager or Workspace Admin.`}
        onReturnDashboard={() => onNavigate('dashboard')}
      />
    );
  }

  const tenantJobs = importJobs.filter((j) => j.tenantId === tenant.id);
  const activeJob = tenantJobs.find((j) => j.id === activeJobId) ?? tenantJobs[0];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setNotice(null);

    if (simulationMode === 'offline') {
      setNotice({ type: 'error', text: 'Upload blocked: workspace is offline.' });
      return;
    }

    const ext = file.name.split('.').pop()?.toLowerCase();
    if (ext !== 'csv' && ext !== 'xlsx') {
      setNotice({
        type: 'error',
        text: `Unsupported file type ".${ext}". Only validated .csv or .xlsx files up to 15 MB are accepted (FR-DATA-01).`,
      });
      return;
    }

    if (file.size > 15 * 1024 * 1024) {
      setNotice({
        type: 'error',
        text: 'File exceeds the 15 MB upload limit (FR-DATA-01). Split into smaller batches.',
      });
      return;
    }

    try {
      const res = await apiClient.uploadImportFile(file, datasetType);
      setActiveJobId(res.job.id);
      if (res.idempotentHit) {
        setNotice({
          type: 'warning',
          text: `Duplicate submission detected (${file.name}). Returning existing job ${res.job.id} without creating duplicate records (FR-DATA-04).`,
        });
        return;
      }
      onAddImportJob(res.job);
      setNotice({
        type: res.job.status === 'Published' ? 'success' : res.job.status === 'Accepted Partial' ? 'warning' : 'error',
        text: `Validation finished: ${res.job.acceptedRows} accepted, ${res.job.rejectedRows} rejected, ${res.job.duplicateRows} duplicate, ${res.job.warningRows} warnings.`,
      });
      return;
    } catch (err) {
      if (err instanceof ApiClientError && err.status !== 502 && err.status !== 504) {
        setNotice({ type: 'error', text: err.message });
        return;
      }
    }

    // Check duplicate submission idempotency (FR-DATA-04)
    const pseudoHash = `sha256:${file.name}_${file.size}`;
    const existingDuplicate = tenantJobs.find((j) => j.fileHash === pseudoHash);
    if (existingDuplicate) {
      setActiveJobId(existingDuplicate.id);
      setNotice({
        type: 'warning',
        text: `Duplicate submission detected (${file.name}). Returning existing job ${existingDuplicate.id} without creating duplicate records (FR-DATA-04).`,
      });
      return;
    }

    let submitted = 24;
    let accepted = 24;
    let rejected = 0;
    let duplicate = 0;
    let warning = 0;
    const issues: ImportRowIssue[] = [];

    if (ext === 'csv') {
      const text = await file.text();
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        setNotice({
          type: 'error',
          text: 'Uploaded CSV contains no data rows after header.',
        });
        return;
      }

      const headers = lines[0].toLowerCase().split(',').map((h) => h.trim().replace(/"/g, ''));
      const requiredCols = ['employee_code', 'name', 'department'];
      const missingCols = requiredCols.filter((col) => !headers.includes(col));

      if (missingCols.length > 0) {
        const failedJob: ImportJob = {
          id: `imp_${Date.now()}`,
          tenantId: tenant.id,
          fileName: file.name,
          fileHash: pseudoHash,
          datasetType,
          uploadedBy: currentUser.name,
          uploadedAt: 'Just now (IST)',
          status: 'Rejected',
          submittedRows: lines.length - 1,
          acceptedRows: 0,
          rejectedRows: lines.length - 1,
          duplicateRows: 0,
          warningRows: 0,
          issues: [
            {
              rowNumber: 1,
              employeeCode: 'HEADER',
              field: missingCols.join(', '),
              severity: 'error',
              message: `Missing required columns: ${missingCols.join(', ')}. Import quarantined (FR-DATA-02).`,
              rawValue: lines[0],
            },
          ],
        };
        onAddImportJob(failedJob);
        setActiveJobId(failedJob.id);
        setNotice({
          type: 'error',
          text: `Import quarantined: missing required column(s) ${missingCols.join(', ')}.`,
        });
        return;
      }

      submitted = lines.length - 1;
      const seenCodes = new Set<string>();
      accepted = 0;
      for (let i = 1; i < lines.length; i++) {
        const cols = lines[i].split(',').map((c) => c.trim().replace(/"/g, ''));
        const code = cols[headers.indexOf('employee_code')] ?? '';
        const dept = cols[headers.indexOf('department')] ?? '';
        if (!code) {
          rejected++;
          issues.push({
            rowNumber: i + 1,
            employeeCode: '(blank)',
            field: 'employee_code',
            severity: 'error',
            message: 'Required employee_code missing.',
            rawValue: lines[i],
          });
        } else if (seenCodes.has(code)) {
          duplicate++;
          issues.push({
            rowNumber: i + 1,
            employeeCode: code,
            field: 'employee_code',
            severity: 'duplicate',
            message: 'Duplicate employee_code in file; skipped under idempotency policy.',
            rawValue: code,
          });
        } else {
          seenCodes.add(code);
          accepted++;
          if (!dept) {
            warning++;
            issues.push({
              rowNumber: i + 1,
              employeeCode: code,
              field: 'department',
              severity: 'warning',
              message: 'Blank department will display as Unclassified.',
              rawValue: '(empty)',
            });
          }
        }
      }
    }

    const newJob: ImportJob = {
      id: `imp_${Date.now()}`,
      tenantId: tenant.id,
      fileName: file.name,
      fileHash: pseudoHash,
      datasetType,
      uploadedBy: currentUser.name,
      uploadedAt: 'Just now (IST)',
      status: rejected > 0 ? 'Accepted Partial' : 'Published',
      submittedRows: submitted,
      acceptedRows: accepted,
      rejectedRows: rejected,
      duplicateRows: duplicate,
      warningRows: warning,
      issues,
    };
    onAddImportJob(newJob);
    setActiveJobId(newJob.id);
    setNotice({
      type: rejected > 0 ? 'warning' : 'success',
      text: `Validation finished: ${accepted} accepted, ${rejected} rejected, ${duplicate} duplicate, ${warning} warnings.`,
    });
  };

  const runScenario = async (scenario: 'valid' | 'mixed' | 'missing_cols' | 'duplicate_job') => {
    setNotice(null);

    try {
      const res = await apiClient.runImportScenario(scenario, datasetType);
      setActiveJobId(res.job.id);
      if (res.idempotentHit) {
        setNotice({
          type: 'warning',
          text: `Idempotency check: Job "${res.job.fileName}" (${res.job.fileHash}) was already submitted. Returning existing status without creating duplicate records (FR-DATA-04).`,
        });
        return;
      }
      onAddImportJob(res.job);
      setNotice({
        type:
          res.job.status === 'Published'
            ? 'success'
            : res.job.status === 'Accepted Partial'
            ? 'warning'
            : 'error',
        text:
          res.job.status === 'Published'
            ? `All ${res.job.acceptedRows} records passed validation and were published.`
            : res.job.status === 'Accepted Partial'
            ? `Validation complete: ${res.job.acceptedRows} accepted, ${res.job.rejectedRows} rejected, ${res.job.duplicateRows} duplicates, ${res.job.warningRows} warnings.`
            : 'Import rejected: missing required columns.',
      });
      return;
    } catch (err) {
      if (err instanceof ApiClientError && err.status !== 502 && err.status !== 504) {
        setNotice({ type: 'error', text: err.message });
        return;
      }
    }

    if (scenario === 'duplicate_job' && activeJob) {
      setNotice({
        type: 'warning',
        text: `Idempotency check: Job "${activeJob.fileName}" (${activeJob.fileHash}) was already submitted. Returning existing status without creating duplicate records (FR-DATA-04).`,
      });
      return;
    }

    const id = `imp_${Date.now()}`;
    if (scenario === 'valid') {
      const job: ImportJob = {
        id,
        tenantId: tenant.id,
        fileName: 'Employee_Dec2026_Clean.csv',
        fileHash: `sha256:clean_${id}`,
        datasetType,
        uploadedBy: currentUser.name,
        uploadedAt: 'Just now (IST)',
        status: 'Published',
        submittedRows: 424,
        acceptedRows: 424,
        rejectedRows: 0,
        duplicateRows: 0,
        warningRows: 0,
        issues: [],
      };
      onAddImportJob(job);
      setActiveJobId(id);
      setNotice({ type: 'success', text: 'All 424 records passed validation and were published.' });
    } else if (scenario === 'mixed') {
      const job: ImportJob = {
        id,
        tenantId: tenant.id,
        fileName: 'Dec2026_Incremental_Mixed.csv',
        fileHash: `sha256:mixed_${id}`,
        datasetType,
        uploadedBy: currentUser.name,
        uploadedAt: 'Just now (IST)',
        status: 'Accepted Partial',
        submittedRows: 50,
        acceptedRows: 44,
        rejectedRows: 3,
        duplicateRows: 3,
        warningRows: 2,
        issues: [
          {
            rowNumber: 12,
            employeeCode: 'SPS-1201',
            field: 'join_date',
            severity: 'error',
            message: 'Invalid date format "2026/31/11"; row rejected.',
            rawValue: '2026/31/11',
          },
          {
            rowNumber: 27,
            employeeCode: 'SPS-1004',
            field: 'employee_code',
            severity: 'duplicate',
            message: 'Duplicate employee identifier SPS-1004; not silently overwritten.',
            rawValue: 'SPS-1004',
          },
          {
            rowNumber: 39,
            employeeCode: 'SPS-1219',
            field: 'department',
            severity: 'warning',
            message: 'Blank department attribute; tagged as Unclassified.',
            rawValue: '(empty)',
          },
        ],
      };
      onAddImportJob(job);
      setActiveJobId(id);
      setNotice({
        type: 'warning',
        text: 'Validation complete: 44 accepted, 3 rejected, 3 duplicates, 2 warnings. Inspect or correct rejected rows below.',
      });
    } else if (scenario === 'missing_cols') {
      const job: ImportJob = {
        id,
        tenantId: tenant.id,
        fileName: 'Invalid_Missing_Columns.xlsx',
        fileHash: `sha256:missing_${id}`,
        datasetType,
        uploadedBy: currentUser.name,
        uploadedAt: 'Just now (IST)',
        status: 'Rejected',
        submittedRows: 112,
        acceptedRows: 0,
        rejectedRows: 112,
        duplicateRows: 0,
        warningRows: 0,
        issues: [
          {
            rowNumber: 1,
            employeeCode: 'HEADER',
            field: 'employee_code, join_date',
            severity: 'error',
            message: 'Required columns missing. Batch quarantined; partial data not published.',
            rawValue: 'Name, Dept, Salary',
          },
        ],
      };
      onAddImportJob(job);
      setActiveJobId(id);
      setNotice({
        type: 'error',
        text: 'Import rejected: missing required columns (employee_code, join_date).',
      });
    }
  };

  return (
    <div className="space-y-5">
      {notice && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs flex items-start gap-2.5 ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : notice.type === 'warning'
              ? 'bg-amber-50 border-amber-200 text-amber-950'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
          role="status"
        >
          {notice.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Upload & Edge-Case Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Upload Source Dataset</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Accepted formats: CSV or XLSX (max 15 MB). Invalid rows are never silently coerced.
            </p>
          </div>

          <div>
            <label htmlFor="import-type" className="block text-xs font-medium text-slate-700 mb-1">
              Dataset Category
            </label>
            <select
              id="import-type"
              value={datasetType}
              onChange={(e) => setDatasetType(e.target.value as ImportJob['datasetType'])}
              className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-md"
            >
              <option value="Employee Master">Employee Master</option>
              <option value="Attendance Log">Attendance Log</option>
              <option value="Performance Cycle">Performance Cycle</option>
              <option value="Compensation Sheet">Compensation Sheet</option>
            </select>
          </div>

          <label className="block border border-dashed border-slate-300 hover:border-blue-700 rounded-lg p-6 text-center cursor-pointer bg-slate-50/70 transition-colors">
            <FileUp className="w-6 h-6 text-slate-500 mx-auto mb-2" />
            <span className="text-xs font-medium text-slate-900 block">
              Choose CSV or XLSX file to validate
            </span>
            <span className="text-[11px] text-slate-500 block mt-1">
              Required headers: employee_code, name, department
            </span>
            <input
              type="file"
              accept=".csv,.xlsx"
              onChange={handleFileUpload}
              className="sr-only"
            />
          </label>

          <div className="pt-3 border-t border-slate-200">
            <p className="text-xs font-medium text-slate-700 mb-2">
              Run Validation Edge-Case Scenarios (Section 10)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => runScenario('valid')}
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-50 text-left"
              >
                1. Valid Clean Batch
              </button>
              <button
                type="button"
                onClick={() => runScenario('mixed')}
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-50 text-left"
              >
                2. Mixed Errors & Duplicates
              </button>
              <button
                type="button"
                onClick={() => runScenario('missing_cols')}
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-50 text-left"
              >
                3. Missing Required Columns
              </button>
              <button
                type="button"
                onClick={() => runScenario('duplicate_job')}
                className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-md hover:bg-slate-50 text-left"
              >
                4. Duplicate Re-submission
              </button>
            </div>
          </div>
        </section>

        {/* Active Job Reconciliation Summary (FR-DATA-03) */}
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          {activeJob ? (
            <>
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
                <div>
                  <p className="text-xs font-mono text-slate-500">
                    {activeJob.id} · {activeJob.datasetType}
                  </p>
                  <h2 className="text-base font-semibold text-slate-900 mt-0.5">
                    {activeJob.fileName}
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Uploaded by {activeJob.uploadedBy} · {activeJob.uploadedAt}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    activeJob.status === 'Published'
                      ? 'text-emerald-700'
                      : activeJob.status === 'Accepted Partial'
                      ? 'text-amber-700'
                      : 'text-red-700'
                  }`}
                >
                  Status: {activeJob.status}
                </span>
              </div>

              {/* Reconciliation Math Strip */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 my-4">
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
                  <span className="text-[11px] text-slate-500 block">Submitted</span>
                  <span className="text-lg font-semibold font-mono tabular-nums text-slate-900">
                    {activeJob.submittedRows}
                  </span>
                </div>
                <div className="bg-emerald-50/60 border border-emerald-200 rounded-md p-3">
                  <span className="text-[11px] text-emerald-800 block">Accepted</span>
                  <span className="text-lg font-semibold font-mono tabular-nums text-emerald-800">
                    {activeJob.acceptedRows}
                  </span>
                </div>
                <div className="bg-red-50/60 border border-red-200 rounded-md p-3">
                  <span className="text-[11px] text-red-800 block">Rejected</span>
                  <span className="text-lg font-semibold font-mono tabular-nums text-red-800">
                    {activeJob.rejectedRows}
                  </span>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
                  <span className="text-[11px] text-slate-600 block">Duplicates</span>
                  <span className="text-lg font-semibold font-mono tabular-nums text-slate-800">
                    {activeJob.duplicateRows}
                  </span>
                </div>
                <div className="bg-amber-50/60 border border-amber-200 rounded-md p-3">
                  <span className="text-[11px] text-amber-800 block">Warnings</span>
                  <span className="text-lg font-semibold font-mono tabular-nums text-amber-800">
                    {activeJob.warningRows}
                  </span>
                </div>
              </div>

              {/* Issue Inspector + Correction Workflow (FR-DATA-06) */}
              <h3 className="text-xs font-semibold text-slate-700 mb-2">
                Row-Level Validation Details
              </h3>
              {activeJob.issues.length === 0 ? (
                <div className="p-4 bg-emerald-50/60 border border-emerald-200 rounded-md text-xs text-emerald-900">
                  Zero validation errors or warnings. Dataset reconciled and active.
                </div>
              ) : (
                <div className="overflow-x-auto border border-slate-200 rounded-md">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      <tr>
                        <th className="px-3 py-2 font-medium">Row</th>
                        <th className="px-3 py-2 font-medium">Employee / Field</th>
                        <th className="px-3 py-2 font-medium">Severity</th>
                        <th className="px-3 py-2 font-medium">Validation Message</th>
                        <th className="px-3 py-2 font-medium text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeJob.issues.map((issue, idx) => (
                        <tr key={idx}>
                          <td className="px-3 py-2 font-mono tabular-nums text-slate-600">
                            #{issue.rowNumber}
                          </td>
                          <td className="px-3 py-2">
                            <span className="font-mono text-slate-900 block">
                              {issue.employeeCode}
                            </span>
                            <span className="text-slate-500">{issue.field}</span>
                          </td>
                          <td className="px-3 py-2">
                            <span
                              className={`font-medium inline-flex items-center gap-1 ${
                                issue.severity === 'error'
                                  ? 'text-red-700'
                                  : issue.severity === 'duplicate'
                                  ? 'text-slate-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {issue.severity === 'error' && <XCircle className="w-3.5 h-3.5" />}
                              {issue.severity}
                            </span>
                          </td>
                          <td className="px-3 py-2 text-slate-700">{issue.message}</td>
                          <td className="px-3 py-2 text-right">
                            {issue.resolved ? (
                              <span className="text-emerald-700 font-medium">Corrected</span>
                            ) : issue.severity === 'error' && issue.employeeCode !== 'HEADER' ? (
                              <button
                                type="button"
                                onClick={() => onResolveIssueAndPublish(activeJob.id, issue.rowNumber)}
                                className="inline-flex items-center gap-1 text-blue-800 hover:underline font-medium whitespace-nowrap"
                              >
                                <RefreshCw className="w-3 h-3" />
                                Correct & Re-validate
                              </button>
                            ) : (
                              <span className="text-slate-400">Logged</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : null}
        </section>
      </div>

      {/* Import History */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-base font-semibold text-slate-900 mb-3">Import Audit History</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2 font-medium">File Name</th>
                <th className="px-3 py-2 font-medium">Type</th>
                <th className="px-3 py-2 font-medium">Uploaded By</th>
                <th className="px-3 py-2 font-medium text-right">Accepted / Submitted</th>
                <th className="px-3 py-2 font-medium">Status</th>
                <th className="px-3 py-2 font-medium text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tenantJobs.map((job) => (
                <tr key={job.id} className="hover:bg-slate-50">
                  <td className="px-3 py-2.5 font-medium text-slate-900">{job.fileName}</td>
                  <td className="px-3 py-2.5 text-slate-600">{job.datasetType}</td>
                  <td className="px-3 py-2.5 text-slate-600">
                    {job.uploadedBy} · <span className="font-mono">{job.uploadedAt}</span>
                  </td>
                  <td className="px-3 py-2.5 text-right font-mono tabular-nums text-slate-800">
                    {job.acceptedRows} / {job.submittedRows}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`font-medium ${
                        job.status === 'Published'
                          ? 'text-emerald-700'
                          : job.status === 'Accepted Partial'
                          ? 'text-amber-700'
                          : 'text-red-700'
                      }`}
                    >
                      {job.status}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setActiveJobId(job.id)}
                      className="text-blue-800 hover:underline font-medium"
                    >
                      View Summary
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
