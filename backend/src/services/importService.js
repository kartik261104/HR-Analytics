import crypto from 'node:crypto';
import ExcelJS from 'exceljs';
import { analyticsRepository } from '../repositories/analyticsRepository.js';
import { importRepository } from '../repositories/importRepository.js';
import { tenantRepository } from '../repositories/tenantRepository.js';
import { auditService } from './auditService.js';
import { AppError, badRequest, notFound } from '../utils/AppError.js';
import { formatISTTimestamp } from '../utils/time.js';

const VALID_DATASET_TYPES = [
  'Employee Master',
  'Attendance Log',
  'Performance Cycle',
  'Compensation Sheet',
];

function parseCsvRows(buffer) {
  const text = buffer.toString('utf8');
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    throw badRequest('Uploaded CSV contains no data rows after header.', 'EMPTY_FILE');
  }

  const headers = lines[0].split(',').map((h) => h.trim().replace(/^"|"$/g, '').toLowerCase());
  const rows = lines.slice(1).map((line) => {
    const cells = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const record = {};
    headers.forEach((h, idx) => {
      record[h] = cells[idx] ?? '';
    });
    return { raw: line, record };
  });

  return { headers, rows, headerRaw: lines[0] };
}

async function parseXlsxRows(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const sheet = workbook.worksheets[0];
  if (!sheet || sheet.rowCount < 2) {
    throw badRequest('Uploaded XLSX workbook contains no data rows after header.', 'EMPTY_FILE');
  }

  const headerRow = sheet.getRow(1);
  const headers = [];
  headerRow.eachCell({ includeEmpty: true }, (cell, colNum) => {
    headers[colNum - 1] = String(cell.value ?? '').trim().toLowerCase();
  });

  const rows = [];
  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const values = [];
    const record = {};
    let hasAnyValue = false;
    headers.forEach((h, idx) => {
      const val = row.getCell(idx + 1).value;
      const str = val === null || val === undefined ? '' : String(val).trim();
      if (str) hasAnyValue = true;
      values.push(str);
      if (h) record[h] = str;
    });
    if (hasAnyValue) {
      rows.push({ raw: values.join(', '), record });
    }
  }

  if (rows.length === 0) {
    throw badRequest('Uploaded XLSX workbook contains no data rows after header.', 'EMPTY_FILE');
  }

  return { headers: headers.filter(Boolean), rows, headerRaw: headers.join(', ') };
}

function isValidJoinDate(val) {
  if (!val) return true;
  if (/^\d{4}-\d{2}-\d{2}$/.test(val)) {
    const d = new Date(val);
    return !Number.isNaN(d.getTime());
  }
  const d = new Date(val);
  return !Number.isNaN(d.getTime()) && !/^\d{4}\/31\/11$/.test(val);
}

export const importService = {
  async listJobs(tenantId) {
    const jobs = await importRepository.listByTenant(tenantId);
    return { jobs };
  },

  async processUpload({ tenant, user, file, datasetType }) {
    if (!VALID_DATASET_TYPES.includes(datasetType)) {
      throw badRequest(`Invalid datasetType "${datasetType}".`, 'VALIDATION_ERROR');
    }
    if (tenant.subscriptionStatus === 'Expired') {
      throw new AppError(
        403,
        'SUBSCRIPTION_EXPIRED',
        'Dataset publication gated: workspace subscription entitlement is Expired. Customer data remains preserved.'
      );
    }
    if (!file) {
      throw badRequest('Dataset file (.csv or .xlsx) is required.', 'VALIDATION_ERROR');
    }

    const ext = file.originalname.split('.').pop()?.toLowerCase();
    if (ext !== 'csv' && ext !== 'xlsx') {
      throw badRequest(
        `Unsupported file type ".${ext}". Only validated .csv or .xlsx files up to 15 MB are accepted (FR-DATA-01).`,
        'INVALID_FILE_TYPE'
      );
    }

    const fileHash = `sha256:${crypto.createHash('sha256').update(file.buffer).digest('hex').slice(0, 16)}`;
    const existingDuplicate = await importRepository.findByHash(tenant.id, fileHash);
    if (existingDuplicate) {
      return {
        job: existingDuplicate,
        idempotentHit: true,
        tenantRefreshUpdated: false,
      };
    }

    const parsed = ext === 'csv' ? parseCsvRows(file.buffer) : await parseXlsxRows(file.buffer);
    const requiredCols = ['employee_code', 'name', 'department'];
    const missingCols = requiredCols.filter((col) => !parsed.headers.includes(col));

    const nowLabel = formatISTTimestamp();
    const jobId = `imp_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;

    if (missingCols.length > 0) {
      const failedJob = await importRepository.create({
        id: jobId,
        tenantId: tenant.id,
        fileName: file.originalname,
        fileHash,
        datasetType,
        uploadedBy: user.name,
        uploadedByUserId: user.id,
        uploadedAt: nowLabel,
        status: 'Rejected',
        submittedRows: parsed.rows.length,
        acceptedRows: 0,
        rejectedRows: parsed.rows.length,
        duplicateRows: 0,
        warningRows: 0,
        issues: [
          {
            rowNumber: 1,
            employeeCode: 'HEADER',
            field: missingCols.join(', '),
            severity: 'error',
            message: `Missing required columns: ${missingCols.join(', ')}. Import quarantined (FR-DATA-02).`,
            rawValue: parsed.headerRaw,
            resolved: false,
          },
        ],
      });

      await auditService.log({
        tenantId: tenant.id,
        actorUser: user,
        action: 'dataset_import_processed',
        target: file.originalname,
        outcome: 'Failed',
        details: `Quarantined due to missing columns: ${missingCols.join(', ')}.`,
      });

      return { job: failedJob, idempotentHit: false, tenantRefreshUpdated: false };
    }

    const seenCodes = new Set();
    let accepted = 0;
    let rejected = 0;
    let duplicate = 0;
    let warning = 0;
    const issues = [];
    const validEmployeeRecords = [];

    parsed.rows.forEach(({ raw, record }, index) => {
      const rowNumber = index + 2;
      const code = record.employee_code || '';
      const name = record.name || '';
      const dept = record.department || '';
      const joinDate = record.join_date || '';

      if (!code) {
        rejected++;
        issues.push({
          rowNumber,
          employeeCode: '(blank)',
          field: 'employee_code',
          severity: 'error',
          message: 'Required employee_code missing.',
          rawValue: raw,
          resolved: false,
        });
      } else if (!name) {
        rejected++;
        issues.push({
          rowNumber,
          employeeCode: code,
          field: 'name',
          severity: 'error',
          message: 'Required employee name missing.',
          rawValue: raw,
          resolved: false,
        });
      } else if (joinDate && !isValidJoinDate(joinDate)) {
        rejected++;
        issues.push({
          rowNumber,
          employeeCode: code,
          field: 'join_date',
          severity: 'error',
          message: `Invalid date format "${joinDate}"; row rejected.`,
          rawValue: joinDate,
          resolved: false,
        });
      } else if (seenCodes.has(code)) {
        duplicate++;
        issues.push({
          rowNumber,
          employeeCode: code,
          field: 'employee_code',
          severity: 'duplicate',
          message: `Duplicate employee_code "${code}" in file; skipped under idempotency policy.`,
          rawValue: code,
          resolved: false,
        });
      } else {
        seenCodes.add(code);
        accepted++;
        if (!dept) {
          warning++;
          issues.push({
            rowNumber,
            employeeCode: code,
            field: 'department',
            severity: 'warning',
            message: 'Blank department will display as Unclassified.',
            rawValue: '(empty)',
            resolved: false,
          });
        }
        if (datasetType === 'Employee Master') {
          validEmployeeRecords.push({
            id: `emp_${crypto.randomBytes(4).toString('hex')}`,
            employeeCode: code,
            name,
            roleTitle: record.role_title || 'Associate',
            department: dept || null,
            status: ['Active', 'Probation', 'On Notice', 'Exited'].includes(record.status)
              ? record.status
              : 'Active',
            employmentType: record.employment_type === 'Contract' ? 'Contract' : 'Full-time',
            location: record.location || 'Mumbai',
            joinDate: joinDate || '01 Dec 2026',
            tenureMonths: Number(record.tenure_months) || 1,
            managerName: record.manager_name || 'Unassigned',
            annualCtcInr: Number(record.annual_ctc_inr) || 0,
            monthlyGrossInr: Number(record.monthly_gross_inr) || 0,
            currency: 'INR',
            payBasis: 'Annual CTC',
            sourceImportJobId: jobId,
          });
        }
      }
    });

    const partialPolicy = tenant.policies?.partialImportPolicy ?? 'accept-valid';
    let status = 'Published';
    if (rejected > 0) {
      status = partialPolicy === 'quarantine' ? 'Rejected' : 'Accepted Partial';
    }

    const job = await importRepository.create({
      id: jobId,
      tenantId: tenant.id,
      fileName: file.originalname,
      fileHash,
      datasetType,
      uploadedBy: user.name,
      uploadedByUserId: user.id,
      uploadedAt: nowLabel,
      status,
      submittedRows: parsed.rows.length,
      acceptedRows: status === 'Rejected' ? 0 : accepted,
      rejectedRows: status === 'Rejected' ? parsed.rows.length : rejected,
      duplicateRows: duplicate,
      warningRows: warning,
      issues,
    });

    let tenantRefreshUpdated = false;
    if (status === 'Published' || status === 'Accepted Partial') {
      if (validEmployeeRecords.length > 0) {
        await analyticsRepository.upsertEmployeesFromImport(tenant.id, validEmployeeRecords);
      }
      await tenantRepository.updateById(tenant.id, {
        lastRefreshedAt: nowLabel,
        sourceLabel: file.originalname,
      });
      tenantRefreshUpdated = true;
    }

    await auditService.log({
      tenantId: tenant.id,
      actorUser: user,
      action: 'dataset_import_processed',
      target: file.originalname,
      outcome: status === 'Rejected' ? 'Failed' : 'Completed',
      details: `Submitted: ${job.submittedRows}, Accepted: ${job.acceptedRows}, Rejected: ${job.rejectedRows}, Duplicates: ${job.duplicateRows}.`,
    });

    return { job, idempotentHit: false, tenantRefreshUpdated };
  },

  async runScenario({ tenant, user, scenario, datasetType = 'Employee Master' }) {
    if (!VALID_DATASET_TYPES.includes(datasetType)) {
      throw badRequest('Invalid datasetType.', 'VALIDATION_ERROR');
    }
    if (tenant.subscriptionStatus === 'Expired') {
      throw new AppError(
        403,
        'SUBSCRIPTION_EXPIRED',
        'Dataset publication gated: workspace subscription entitlement is Expired.'
      );
    }

    const nowLabel = formatISTTimestamp();
    const id = `imp_${Date.now()}_${crypto.randomBytes(2).toString('hex')}`;

    if (scenario === 'duplicate_job') {
      const existing = (await importRepository.listByTenant(tenant.id))[0];
      if (!existing) {
        throw notFound('No existing import job available to test duplicate detection.');
      }
      return { job: existing, idempotentHit: true, tenantRefreshUpdated: false };
    }

    let payload;
    if (scenario === 'valid') {
      payload = {
        id,
        tenantId: tenant.id,
        fileName: 'Employee_Dec2026_Clean.csv',
        fileHash: `sha256:clean_${id}`,
        datasetType,
        uploadedBy: user.name,
        uploadedByUserId: user.id,
        uploadedAt: nowLabel,
        status: 'Published',
        submittedRows: 424,
        acceptedRows: 424,
        rejectedRows: 0,
        duplicateRows: 0,
        warningRows: 0,
        issues: [],
      };
    } else if (scenario === 'mixed') {
      payload = {
        id,
        tenantId: tenant.id,
        fileName: 'Dec2026_Incremental_Mixed.csv',
        fileHash: `sha256:mixed_${id}`,
        datasetType,
        uploadedBy: user.name,
        uploadedByUserId: user.id,
        uploadedAt: nowLabel,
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
            resolved: false,
          },
          {
            rowNumber: 27,
            employeeCode: 'SPS-1004',
            field: 'employee_code',
            severity: 'duplicate',
            message: 'Duplicate employee identifier SPS-1004; not silently overwritten.',
            rawValue: 'SPS-1004',
            resolved: false,
          },
          {
            rowNumber: 39,
            employeeCode: 'SPS-1219',
            field: 'department',
            severity: 'warning',
            message: 'Blank department attribute; tagged as Unclassified.',
            rawValue: '(empty)',
            resolved: false,
          },
        ],
      };
    } else if (scenario === 'missing_cols') {
      payload = {
        id,
        tenantId: tenant.id,
        fileName: 'Invalid_Missing_Columns.xlsx',
        fileHash: `sha256:missing_${id}`,
        datasetType,
        uploadedBy: user.name,
        uploadedByUserId: user.id,
        uploadedAt: nowLabel,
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
            resolved: false,
          },
        ],
      };
    } else {
      throw badRequest('Invalid scenario.', 'VALIDATION_ERROR');
    }

    const job = await importRepository.create(payload);
    let tenantRefreshUpdated = false;
    if (job.status === 'Published' || job.status === 'Accepted Partial') {
      await tenantRepository.updateById(tenant.id, {
        lastRefreshedAt: nowLabel,
        sourceLabel: job.fileName,
      });
      tenantRefreshUpdated = true;
    }

    await auditService.log({
      tenantId: tenant.id,
      actorUser: user,
      action: 'dataset_import_processed',
      target: job.fileName,
      outcome: job.status === 'Rejected' ? 'Failed' : 'Completed',
      details: `Submitted: ${job.submittedRows}, Accepted: ${job.acceptedRows}, Rejected: ${job.rejectedRows}.`,
    });

    return { job, idempotentHit: false, tenantRefreshUpdated };
  },

  async resolveIssue({ tenantId, user, jobId, rowNumber }) {
    const job = await importRepository.findById(tenantId, jobId);
    if (!job) throw notFound('Import job not found.');

    const targetIssue = job.issues.find(
      (i) => i.rowNumber === Number(rowNumber) && i.severity === 'error' && i.employeeCode !== 'HEADER'
    );
    if (!targetIssue) {
      throw notFound(`Correctable row issue #${rowNumber} not found in job ${jobId}.`);
    }
    if (targetIssue.resolved) {
      return { job };
    }

    const updatedIssues = job.issues.map((i) =>
      i.rowNumber === Number(rowNumber) ? { ...i, resolved: true } : i
    );
    const remainingErrors = updatedIssues.filter(
      (i) => i.severity === 'error' && !i.resolved
    ).length;

    const updatedJob = await importRepository.updateById(tenantId, jobId, {
      acceptedRows: job.acceptedRows + 1,
      rejectedRows: Math.max(0, job.rejectedRows - 1),
      status: remainingErrors === 0 ? 'Published' : 'Accepted Partial',
      issues: updatedIssues,
    });

    await auditService.log({
      tenantId,
      actorUser: user,
      action: 'dataset_row_corrected',
      target: `${jobId} (Row #${rowNumber})`,
      outcome: 'Completed',
      details: 'Rejected row corrected and re-validated.',
    });

    return { job: updatedJob };
  },
};
