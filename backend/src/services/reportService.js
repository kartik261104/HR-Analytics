import crypto from 'node:crypto';
import ExcelJS from 'exceljs';
import { getReportingPeriod } from '../constants/periods.js';
import { analyticsRepository } from '../repositories/analyticsRepository.js';
import { reportRepository } from '../repositories/reportRepository.js';
import { auditService } from './auditService.js';
import { AppError, notFound, unprocessable } from '../utils/AppError.js';
import { formatISTDate, formatISTTimestamp } from '../utils/time.js';

const MODULE_LABELS = {
  dashboard: 'HR Dashboard Summary',
  employees: 'Employee Analytics',
  attendance: 'Attendance Analytics',
  performance: 'Performance Analytics',
  attrition: 'Attrition Analytics',
  salary: 'Salary Analytics',
};

function escapeCsvCell(value) {
  const str = String(value ?? '');
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildMinimalPdfBuffer(lines) {
  const sanitizedLines = lines.map((line) =>
    String(line).replace(/[^\x20-\x7E]/g, ' ').replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
  );

  const streamCommands = ['BT', '/F1 10 Tf', '40 760 Td', '14 TL'];
  sanitizedLines.forEach((line, idx) => {
    if (idx === 0) {
      streamCommands.push(`(${line}) Tj`);
    } else {
      streamCommands.push(`T* (${line}) Tj`);
    }
  });
  streamCommands.push('ET');
  const streamBody = streamCommands.join('\n');

  const objects = [
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj',
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj',
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj',
    `4 0 obj << /Length ${Buffer.byteLength(streamBody, 'utf8')} >> stream\n${streamBody}\nendstream endobj`,
    '5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += `${obj}\n`;
  }
  const xrefPos = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i < offsets.length; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer << /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefPos}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

async function buildAuthorizedDataset({ tenant, user, module, periodId, effectiveDept, includeSalary }) {
  const period = getReportingPeriod(periodId);
  const canOutputSalary = user.hasSalaryPermission && includeSalary;
  const suppressionMin = tenant.policies?.suppressionMinGroup ?? 5;

  const headers = [
    'Department',
    'Active Headcount',
    'Present %',
    'Attrition %',
    ...(canOutputSalary ? ['Annual Payroll (INR Lakhs)'] : []),
  ];

  if (period.id === 'empty_jan_2025') {
    return {
      period,
      canOutputSalary,
      headers,
      rows: [],
      metadata: {
        report: MODULE_LABELS[module] ?? module,
        workspace: tenant.name,
        period: period.label,
        departmentScope: effectiveDept,
        dataFreshnessAt: tenant.lastRefreshedAt,
        generatedBy: `${user.name} (${user.role})`,
        generatedAt: formatISTTimestamp(),
      },
    };
  }

  const deptMetrics = await analyticsRepository.listDepartmentMetrics(tenant.id);
  const scopedMetrics =
    effectiveDept === 'All'
      ? deptMetrics
      : deptMetrics.filter((d) => d.department === effectiveDept);

  const rows = scopedMetrics.map((d) => {
    const suppressed = d.activeHeadcount < suppressionMin || d.department === 'Unclassified';
    return [
      d.department,
      d.activeHeadcount,
      d.presentPct !== null ? `${d.presentPct.toFixed(1)}%` : 'N/A',
      suppressed ? `Suppressed (n < ${suppressionMin})` : `${d.attritionRate.toFixed(1)}%`,
      ...(canOutputSalary ? [d.annualPayrollLakhs.toFixed(1)] : []),
    ];
  });

  return {
    period,
    canOutputSalary,
    headers,
    rows,
    metadata: {
      report: MODULE_LABELS[module] ?? module,
      workspace: tenant.name,
      period: period.label,
      departmentScope: effectiveDept,
      dataFreshnessAt: tenant.lastRefreshedAt,
      generatedBy: `${user.name} (${user.role})`,
      generatedAt: formatISTTimestamp(),
    },
  };
}

export const reportService = {
  async assertSalaryExportAllowed({ tenant, user, module, includeSalary }) {
    if ((module === 'salary' || includeSalary) && !user.hasSalaryPermission) {
      await auditService.log({
        tenantId: tenant.id,
        actorUser: user,
        action: 'permission_denied',
        target: 'Salary Export',
        outcome: 'Denied',
        details: 'Manipulated salary export request blocked server-side (FR-SAL-01 / FR-REP-04).',
      });
      throw new AppError(
        403,
        'SALARY_ACCESS_DENIED',
        'Permission denied: you do not hold explicit compensation permission. Salary fields cannot be exported.'
      );
    }
  },

  async preview({ tenant, user, module, periodId, effectiveDept, includeSalary }) {
    await this.assertSalaryExportAllowed({ tenant, user, module, includeSalary });
    const dataset = await buildAuthorizedDataset({
      tenant,
      user,
      module,
      periodId,
      effectiveDept,
      includeSalary,
    });
    return {
      metadata: dataset.metadata,
      headers: dataset.headers,
      rows: dataset.rows,
      salaryIncluded: dataset.canOutputSalary,
    };
  },

  async listPresets(tenantId) {
    const presets = await reportRepository.listPresets(tenantId);
    return { presets };
  },

  async createPreset({ tenantId, user, payload, effectiveDept }) {
    const preset = await reportRepository.createPreset({
      id: `pre_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`,
      tenantId,
      name: payload.name,
      module: payload.module,
      periodId: payload.periodId,
      department: effectiveDept,
      format: payload.format,
      includeSalaryColumns: Boolean(payload.includeSalaryColumns && user.hasSalaryPermission),
      createdBy: user.name,
      createdByUserId: user.id,
      createdAtLabel: formatISTDate(),
    });
    return { preset };
  },

  async deletePreset({ tenantId, presetId }) {
    const deleted = await reportRepository.deletePreset(tenantId, presetId);
    if (!deleted) throw notFound('Report preset not found.');
    return { deleted: true };
  },

  async listExportJobs(tenantId, effectiveDept = 'All') {
    const all = await reportRepository.listExportJobs(tenantId);
    const exports =
      effectiveDept === 'All'
        ? all
        : all.filter((j) => j.departmentScope === effectiveDept);
    return { exports };
  },

  async requestExport({
    tenant,
    user,
    module,
    periodId,
    effectiveDept,
    format,
    includeSalary,
    simulateTimeout,
  }) {
    if (tenant.subscriptionStatus === 'Expired') {
      throw new AppError(
        403,
        'SUBSCRIPTION_EXPIRED',
        'Export gated: workspace subscription entitlement is Expired. Customer data remains preserved.'
      );
    }

    await this.assertSalaryExportAllowed({ tenant, user, module, includeSalary });

    const dataset = await buildAuthorizedDataset({
      tenant,
      user,
      module,
      periodId,
      effectiveDept,
      includeSalary,
    });

    if (dataset.rows.length === 0) {
      throw unprocessable(
        'No records match the selected period/filters. Choose an active period before exporting.',
        'EMPTY_EXPORT_RESULT'
      );
    }

    const jobId = `exp_${Date.now().toString().slice(-6)}_${crypto.randomBytes(2).toString('hex')}`;
    const deptLabel = effectiveDept === 'All' ? 'All Departments' : effectiveDept;

    if (simulateTimeout) {
      const failedJob = await reportRepository.createExportJob({
        id: jobId,
        tenantId: tenant.id,
        module,
        moduleLabel: MODULE_LABELS[module] ?? module,
        periodId,
        periodLabel: dataset.period.shortLabel,
        departmentScope: deptLabel,
        format,
        includeSalary: dataset.canOutputSalary,
        requestedBy: user.name,
        requestedByUserId: user.id,
        requestedAt: formatISTTimestamp(),
        status: 'Failed',
        rowCount: 0,
        failureReason: 'Simulated export worker timeout before artifact packaging.',
        dataFreshnessAt: tenant.lastRefreshedAt,
      });

      await auditService.log({
        tenantId: tenant.id,
        actorUser: user,
        action: 'report_export_failed',
        target: `${failedJob.moduleLabel} (${format})`,
        outcome: 'Failed',
        details: `Scope: ${deptLabel} · ${dataset.period.shortLabel}.`,
      });

      return { exportJob: failedJob };
    }

    const completedJob = await reportRepository.createExportJob({
      id: jobId,
      tenantId: tenant.id,
      module,
      moduleLabel: MODULE_LABELS[module] ?? module,
      periodId,
      periodLabel: dataset.period.shortLabel,
      departmentScope: deptLabel,
      format,
      includeSalary: dataset.canOutputSalary,
      requestedBy: user.name,
      requestedByUserId: user.id,
      requestedAt: formatISTTimestamp(),
      status: 'Completed',
      rowCount: dataset.rows.length,
      dataFreshnessAt: tenant.lastRefreshedAt,
    });

    await auditService.log({
      tenantId: tenant.id,
      actorUser: user,
      action:
        dataset.canOutputSalary || module === 'salary'
          ? 'salary_report_exported'
          : 'report_export_completed',
      target: `${completedJob.moduleLabel} (${format})`,
      outcome: 'Completed',
      details: `Scope: ${deptLabel} · ${dataset.period.shortLabel} · ${dataset.rows.length} rows.`,
    });

    return { exportJob: completedJob };
  },

  async retryExport({ tenant, user, jobId }) {
    if (tenant.subscriptionStatus === 'Expired') {
      throw new AppError(
        403,
        'SUBSCRIPTION_EXPIRED',
        'Export retry gated: workspace subscription entitlement is Expired.'
      );
    }

    const job = await reportRepository.findExportJobById(tenant.id, jobId);
    if (!job) throw notFound('Export job not found.');

    if (user.departmentScope && job.departmentScope !== user.departmentScope) {
      throw new AppError(403, 'DEPARTMENT_SCOPE_VIOLATION', 'Cannot retry export outside department scope.');
    }

    if (job.status === 'Completed') {
      return { exportJob: job };
    }

    const effectiveDept = job.departmentScope === 'All Departments' ? 'All' : job.departmentScope;
    const dataset = await buildAuthorizedDataset({
      tenant,
      user,
      module: job.module || 'employees',
      periodId: job.periodId || 'fy26_ytd',
      effectiveDept,
      includeSalary: Boolean(job.includeSalary && user.hasSalaryPermission),
    });

    const updatedJob = await reportRepository.updateExportJob(tenant.id, jobId, {
      status: 'Completed',
      rowCount: dataset.rows.length,
      failureReason: undefined,
      requestedAt: formatISTTimestamp(),
    });

    await auditService.log({
      tenantId: tenant.id,
      actorUser: user,
      action: 'report_export_retried',
      target: jobId,
      outcome: 'Completed',
      details: 'Idempotent retry succeeded without duplicate artifacts.',
    });

    return { exportJob: updatedJob };
  },

  async generateDownloadArtifact({ tenant, user, jobId }) {
    const job = await reportRepository.findExportJobById(tenant.id, jobId);
    if (!job) throw notFound('Export job not found.');

    if (user.departmentScope && job.departmentScope !== user.departmentScope) {
      throw new AppError(403, 'DEPARTMENT_SCOPE_VIOLATION', 'Cannot download export outside department scope.');
    }

    await this.assertSalaryExportAllowed({
      tenant,
      user,
      module: job.module || 'employees',
      includeSalary: Boolean(job.includeSalary),
    });

    const effectiveDept = job.departmentScope === 'All Departments' ? 'All' : job.departmentScope;
    const dataset = await buildAuthorizedDataset({
      tenant,
      user,
      module: job.module || 'employees',
      periodId: job.periodId || 'fy26_ytd',
      effectiveDept,
      includeSalary: Boolean(job.includeSalary && user.hasSalaryPermission),
    });

    const baseName = `Meridian_${job.module || 'report'}_${job.id}`;

    if (job.format === 'XLSX') {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet('Authorized Report');
      sheet.addRow(['Report', dataset.metadata.report]);
      sheet.addRow(['Workspace', dataset.metadata.workspace]);
      sheet.addRow(['Period', dataset.metadata.period]);
      sheet.addRow(['Department Scope', dataset.metadata.departmentScope]);
      sheet.addRow(['Data Freshness', dataset.metadata.dataFreshnessAt]);
      sheet.addRow(['Generated By', dataset.metadata.generatedBy]);
      sheet.addRow(['Generated At', dataset.metadata.generatedAt]);
      sheet.addRow([]);
      sheet.addRow(dataset.headers);
      dataset.rows.forEach((r) => sheet.addRow(r));
      const buffer = Buffer.from(await workbook.xlsx.writeBuffer());
      return {
        filename: `${baseName}.xlsx`,
        contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        buffer,
      };
    }

    if (job.format === 'PDF') {
      const pdfLines = [
        `Meridian HR Analytics - ${dataset.metadata.report}`,
        `Workspace: ${dataset.metadata.workspace}`,
        `Period: ${dataset.metadata.period} | Scope: ${dataset.metadata.departmentScope}`,
        `Data Freshness: ${dataset.metadata.dataFreshnessAt}`,
        `Generated By: ${dataset.metadata.generatedBy} at ${dataset.metadata.generatedAt}`,
        '------------------------------------------------------------------------',
        dataset.headers.join(' | '),
        ...dataset.rows.map((r) => r.join(' | ')),
      ];
      return {
        filename: `${baseName}.pdf`,
        contentType: 'application/pdf',
        buffer: buildMinimalPdfBuffer(pdfLines),
      };
    }

    const csvLines = [
      ['Report', dataset.metadata.report],
      ['Workspace', dataset.metadata.workspace],
      ['Period', dataset.metadata.period],
      ['Department Scope', dataset.metadata.departmentScope],
      ['Data Freshness', dataset.metadata.dataFreshnessAt],
      ['Generated By', dataset.metadata.generatedBy],
      ['Generated At', dataset.metadata.generatedAt],
      [],
      dataset.headers,
      ...dataset.rows,
    ].map((row) => row.map(escapeCsvCell).join(','));

    return {
      filename: `${baseName}.csv`,
      contentType: 'text/csv; charset=utf-8',
      buffer: Buffer.from(`\uFEFF${csvLines.join('\r\n')}`, 'utf8'),
    };
  },
};
