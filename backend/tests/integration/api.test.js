import assert from 'node:assert/strict';
import test from 'node:test';
import ExcelJS from 'exceljs';

process.env.NODE_ENV = 'test';
process.env.STORAGE_MODE = 'memory';
process.env.ALLOW_DEMO_AUTH = 'true';

const { createApp } = await import('../../src/app.js');
const { memoryStore } = await import('../../src/repositories/memoryStore.js');

let server;
let baseUrl;

test.before(async () => {
  const app = createApp();
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      baseUrl = `http://127.0.0.1:${addr.port}/api/v1`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
});

test.beforeEach(() => {
  memoryStore.reset(true);
});

async function api(path, { method = 'GET', token, body, headers = {} } = {}) {
  const finalHeaders = { ...headers };
  if (token) finalHeaders.Authorization = `Bearer ${token}`;
  if (body !== undefined && !(body instanceof FormData)) {
    finalHeaders['Content-Type'] = 'application/json';
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: finalHeaders,
    body: body === undefined ? undefined : body instanceof FormData ? body : JSON.stringify(body),
  });

  const contentType = res.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    const json = await res.json();
    return { status: res.status, headers: res.headers, body: json };
  }
  const buffer = Buffer.from(await res.arrayBuffer());
  return { status: res.status, headers: res.headers, buffer };
}

async function loginAs(email, password = 'Meridian@2026') {
  const res = await api('/auth/login', {
    method: 'POST',
    body: { email, password },
  });
  assert.equal(res.status, 200);
  return res.body.data;
}

test('Health endpoint responds with ok', async () => {
  const res = await api('/health');
  assert.equal(res.status, 200);
  assert.equal(res.body.success, true);
  assert.equal(res.body.data.status, 'ok');
});

test('Auth: login, passwordHash omission, generic failure, logout revocation, and recovery', async () => {
  const login = await loginAs('ananya.deshmukh@sahyadriprecision.in');
  assert.ok(login.token);
  assert.equal(login.user.passwordHash, undefined);
  assert.equal(login.user.role, 'HR Manager');

  const badPass = await api('/auth/login', {
    method: 'POST',
    body: { email: 'ananya.deshmukh@sahyadriprecision.in', password: 'WrongPassword!' },
  });
  assert.equal(badPass.status, 401);
  assert.equal(badPass.body.code, 'INVALID_CREDENTIALS');

  // Deactivated user receives identical generic error
  const deactivated = await api('/auth/login', {
    method: 'POST',
    body: { email: 'karan.m@sahyadriprecision.in', password: 'Meridian@2026' },
  });
  assert.equal(deactivated.status, 401);
  assert.equal(deactivated.body.message, badPass.body.message);

  // Recovery never discloses whether account exists
  const recUnknown = await api('/auth/recovery', {
    method: 'POST',
    body: { email: 'nobody@unknown.in' },
  });
  const recKnown = await api('/auth/recovery', {
    method: 'POST',
    body: { email: 'ananya.deshmukh@sahyadriprecision.in' },
  });
  assert.equal(recUnknown.status, 200);
  assert.equal(recKnown.status, 200);
  assert.equal(recUnknown.body.data.message, recKnown.body.data.message);

  // Logout invalidates token
  const logout = await api('/auth/logout', { method: 'POST', token: login.token });
  assert.equal(logout.status, 200);
  const afterLogout = await api('/auth/me', { token: login.token });
  assert.equal(afterLogout.status, 401);
  assert.equal(afterLogout.body.code, 'SESSION_EXPIRED');
});

test('Auth: inactive session expires per workspace timeout policy', async () => {
  const login = await loginAs('ananya.deshmukh@sahyadriprecision.in');
  // Simulate 45 minutes of inactivity (> 30m policy)
  memoryStore.sessions[0].lastActivityAt = new Date(Date.now() - 45 * 60 * 1000);

  const res = await api('/analytics/dashboard', { token: login.token });
  assert.equal(res.status, 401);
  assert.equal(res.body.code, 'SESSION_EXPIRED');
});

test('Tenant isolation: blocks cross-tenant queries and logs security audit event', async () => {
  const sahyadriLogin = await loginAs('ananya.deshmukh@sahyadriprecision.in');
  const bandraLogin = await loginAs('neha.p@bandrafinserve.in');

  // Sahyadri user cannot see Bandra employees
  const empRes = await api('/analytics/employees', { token: sahyadriLogin.token });
  assert.equal(empRes.status, 200);
  assert.ok(empRes.body.data.employees.every((e) => e.tenantId === 'tenant_sahyadri'));

  // Bandra user sees only Bandra employees
  const bandraEmpRes = await api('/analytics/employees', { token: bandraLogin.token });
  assert.equal(bandraEmpRes.status, 200);
  assert.ok(bandraEmpRes.body.data.employees.every((e) => e.tenantId === 'tenant_bandra'));

  // Explicit cross-tenant query parameter rejected and audited
  const tampered = await api('/analytics/dashboard?tenantId=tenant_bandra', {
    token: sahyadriLogin.token,
  });
  assert.equal(tampered.status, 403);
  assert.equal(tampered.body.code, 'TENANT_ISOLATION_VIOLATION');

  const auditRes = await api('/admin/audit-events?outcome=Denied', { token: sahyadriLogin.token });
  assert.ok(
    auditRes.body.data.auditEvents.some((a) => a.action === 'cross_tenant_access_blocked')
  );
});

test('RBAC, department scope, and salary gating enforced server-side', async () => {
  const deptMgr = await loginAs('rohan.sawant@sahyadriprecision.in'); // Engineering only, no salary
  const ceo = await loginAs('vkulkarni@sahyadriprecision.in'); // Aggregate salary, no employee detail
  const analyst = await loginAs('meera.nair@sahyadriprecision.in'); // Employee detail, no salary

  // Department Manager locked to Engineering
  const okEng = await api('/analytics/dashboard?department=Engineering', { token: deptMgr.token });
  assert.equal(okEng.status, 200);
  assert.equal(okEng.body.data.effectiveDepartment, 'Engineering');
  assert.equal(okEng.body.data.kpis.payrollLakhs, undefined);

  const bypassDept = await api('/analytics/dashboard?department=Operations', {
    token: deptMgr.token,
  });
  assert.equal(bypassDept.status, 403);
  assert.equal(bypassDept.body.code, 'DEPARTMENT_SCOPE_VIOLATION');

  const bypassAll = await api('/analytics/employees?department=All', { token: deptMgr.token });
  assert.equal(bypassAll.status, 403);

  // Analyst cannot access salary analytics & employee records strip salary fields
  const analystSalary = await api('/analytics/salary', { token: analyst.token });
  assert.equal(analystSalary.status, 403);
  assert.equal(analystSalary.body.code, 'SALARY_ACCESS_DENIED');

  const analystEmps = await api('/analytics/employees', { token: analyst.token });
  assert.equal(analystEmps.status, 200);
  assert.ok(analystEmps.body.data.employees.length > 0);
  assert.equal(analystEmps.body.data.employees[0].annualCtcInr, undefined);
  assert.equal(analystEmps.body.data.employees[0].monthlyGrossInr, undefined);

  // CEO cannot see employee details, sees aggregate salary only
  const ceoEmps = await api('/analytics/employees', { token: ceo.token });
  assert.equal(ceoEmps.status, 200);
  assert.equal(ceoEmps.body.data.canViewEmployeeDetails, false);
  assert.deepEqual(ceoEmps.body.data.employees, []);

  const ceoEmpDetail = await api('/analytics/employees/emp_1', { token: ceo.token });
  assert.equal(ceoEmpDetail.status, 403);

  const ceoSalary = await api('/analytics/salary', { token: ceo.token });
  assert.equal(ceoSalary.status, 200);
  assert.equal(ceoSalary.body.data.detailLevel, 'aggregate');
  assert.equal(ceoSalary.body.data.employees, undefined);
  assert.ok(ceoSalary.body.data.summary.totalPayrollLakhs > 0);

  // Mixed currency guard blocks combined totals
  const mixedGuard = await api('/analytics/salary?checkMixedCurrency=true', { token: ceo.token });
  assert.equal(mixedGuard.status, 200);
  assert.equal(mixedGuard.body.data.mixedCurrencyBlocked, true);
  assert.equal(mixedGuard.body.data.summary, undefined);
});

test('Analytics modules: empty period, attendance missing separation, attrition suppression', async () => {
  const hr = await loginAs('ananya.deshmukh@sahyadriprecision.in');

  const emptyDash = await api('/analytics/dashboard?periodId=empty_jan_2025', { token: hr.token });
  assert.equal(emptyDash.status, 200);
  assert.equal(emptyDash.body.data.isEmpty, true);

  const att = await api('/analytics/attendance', { token: hr.token });
  assert.equal(att.status, 200);
  assert.ok(att.body.data.summary.weightedMissing > 0);
  assert.ok(att.body.data.summary.weightedAbsence > 0);

  const attritionSuppressed = await api('/analytics/attrition?simulateSmallGroup=true', {
    token: hr.token,
  });
  assert.equal(attritionSuppressed.status, 200);
  assert.equal(attritionSuppressed.body.data.suppressed, true);
  assert.equal(attritionSuppressed.body.data.summary.annualizedAttrition, null);
});

test('Data Import: CSV validation, missing columns quarantine, idempotent duplicate, and row fix', async () => {
  const analyst = await loginAs('meera.nair@sahyadriprecision.in');

  // Unsupported file type
  const badForm = new FormData();
  badForm.append('datasetType', 'Employee Master');
  badForm.append('file', new Blob(['hello'], { type: 'text/plain' }), 'notes.txt');
  const badRes = await api('/imports', { method: 'POST', token: analyst.token, body: badForm });
  assert.equal(badRes.status, 400);
  assert.equal(badRes.body.code, 'INVALID_FILE_TYPE');

  // Missing required columns -> Rejected
  const missingForm = new FormData();
  missingForm.append('datasetType', 'Employee Master');
  missingForm.append(
    'file',
    new Blob(['full_name,location\nTest User,Mumbai\n'], { type: 'text/csv' }),
    'missing_cols.csv'
  );
  const missingRes = await api('/imports', {
    method: 'POST',
    token: analyst.token,
    body: missingForm,
  });
  assert.equal(missingRes.status, 201);
  assert.equal(missingRes.body.data.job.status, 'Rejected');

  // Valid CSV with warning (blank dept) & duplicate row
  const csvContent = [
    'employee_code,name,department,join_date',
    'SPS-2001,Kiran Joshi,Engineering,2026-11-01',
    'SPS-2001,Kiran Joshi,Engineering,2026-11-01',
    'SPS-2002,Neha Deshpande,,2026-11-05',
  ].join('\n');
  const validForm = new FormData();
  validForm.append('datasetType', 'Employee Master');
  validForm.append('file', new Blob([csvContent], { type: 'text/csv' }), 'batch_nov.csv');

  const firstSubmit = await api('/imports', {
    method: 'POST',
    token: analyst.token,
    body: validForm,
  });
  assert.equal(firstSubmit.status, 201);
  assert.equal(firstSubmit.body.data.job.acceptedRows, 2);
  assert.equal(firstSubmit.body.data.job.duplicateRows, 1);
  assert.equal(firstSubmit.body.data.job.warningRows, 1);
  assert.equal(firstSubmit.body.data.idempotentHit, false);

  // Re-submitting identical file triggers idempotent hit
  const secondForm = new FormData();
  secondForm.append('datasetType', 'Employee Master');
  secondForm.append('file', new Blob([csvContent], { type: 'text/csv' }), 'batch_nov.csv');
  const secondSubmit = await api('/imports', {
    method: 'POST',
    token: analyst.token,
    body: secondForm,
  });
  assert.equal(secondSubmit.status, 200);
  assert.equal(secondSubmit.body.data.idempotentHit, true);
  assert.equal(secondSubmit.body.data.job.id, firstSubmit.body.data.job.id);

  // Mixed scenario + row resolution
  const mixedRes = await api('/imports', {
    method: 'POST',
    token: analyst.token,
    body: { scenario: 'mixed', datasetType: 'Employee Master' },
  });
  assert.equal(mixedRes.status, 201);
  assert.equal(mixedRes.body.data.job.status, 'Accepted Partial');

  const resolvedRes = await api(`/imports/${mixedRes.body.data.job.id}/issues/12/resolve`, {
    method: 'PATCH',
    token: analyst.token,
  });
  assert.equal(resolvedRes.status, 200);
  assert.equal(resolvedRes.body.data.job.status, 'Published');
});

test('Reports & Exports: salary gate, subscription expiration gate, retry, and CSV/XLSX/PDF downloads', async () => {
  const hr = await loginAs('ananya.deshmukh@sahyadriprecision.in');
  const analyst = await loginAs('meera.nair@sahyadriprecision.in');

  // Analyst cannot export salary report
  const blockedSalaryExport = await api('/reports/exports', {
    method: 'POST',
    token: analyst.token,
    body: {
      module: 'salary',
      periodId: 'fy26_ytd',
      department: 'All',
      format: 'CSV',
      includeSalary: true,
    },
  });
  assert.equal(blockedSalaryExport.status, 403);
  assert.equal(blockedSalaryExport.body.code, 'SALARY_ACCESS_DENIED');

  // Simulated timeout + idempotent retry
  const failedExport = await api('/reports/exports', {
    method: 'POST',
    token: hr.token,
    body: {
      module: 'employees',
      periodId: 'fy26_ytd',
      department: 'All',
      format: 'CSV',
      simulateTimeout: true,
    },
  });
  assert.equal(failedExport.status, 201);
  assert.equal(failedExport.body.data.exportJob.status, 'Failed');

  const retried = await api(`/reports/exports/${failedExport.body.data.exportJob.id}/retry`, {
    method: 'POST',
    token: hr.token,
  });
  assert.equal(retried.status, 200);
  assert.equal(retried.body.data.exportJob.status, 'Completed');

  const downloadCsv = await api(`/reports/exports/${failedExport.body.data.exportJob.id}/download`, {
    token: hr.token,
  });
  assert.equal(downloadCsv.status, 200);
  assert.ok(downloadCsv.buffer.toString('utf8').includes('Data Freshness'));

  // PDF & XLSX generation
  const pdfExport = await api('/reports/exports', {
    method: 'POST',
    token: hr.token,
    body: { module: 'attendance', periodId: 'q4_2026', department: 'All', format: 'PDF' },
  });
  const pdfDownload = await api(`/reports/exports/${pdfExport.body.data.exportJob.id}/download`, {
    token: hr.token,
  });
  assert.equal(pdfDownload.status, 200);
  assert.ok(pdfDownload.buffer.toString('utf8').startsWith('%PDF-1.4'));

  // Subscription expired blocks exports without deleting data
  await api('/workspace/subscription', {
    method: 'PATCH',
    token: hr.token,
    body: { subscriptionStatus: 'Expired' },
  });
  const gatedExport = await api('/reports/exports', {
    method: 'POST',
    token: hr.token,
    body: { module: 'employees', periodId: 'fy26_ytd', department: 'All', format: 'CSV' },
  });
  assert.equal(gatedExport.status, 403);
  assert.equal(gatedExport.body.code, 'SUBSCRIPTION_EXPIRED');
});

test('Admin & Support: duplicate invite blocked, deactivation revokes session, support ticket created', async () => {
  const admin = await loginAs('siddharth.joshi@sahyadriprecision.in');
  const analyst = await loginAs('meera.nair@sahyadriprecision.in');

  // Duplicate invite blocked
  const dupInvite = await api('/admin/users/invite', {
    method: 'POST',
    token: admin.token,
    body: {
      name: 'Meera Nair',
      email: 'meera.nair@sahyadriprecision.in',
      role: 'HR Analyst',
      hasSalaryPermission: false,
    },
  });
  assert.equal(dupInvite.status, 409);
  assert.equal(dupInvite.body.code, 'DUPLICATE_USER_EMAIL');

  // Deactivating Meera invalidates her active token immediately
  const deact = await api('/admin/users/usr_meera/status', {
    method: 'PATCH',
    token: admin.token,
    body: { status: 'Deactivated' },
  });
  assert.equal(deact.status, 200);
  const meeraAfter = await api('/auth/me', { token: analyst.token });
  assert.equal(meeraAfter.status, 401);

  // Glossary & Support Ticket
  const glossary = await api('/glossary', { token: admin.token });
  assert.equal(glossary.status, 200);
  assert.ok(glossary.body.data.glossary.length >= 6);

  const ticket = await api('/support/tickets', {
    method: 'POST',
    token: admin.token,
    body: {
      subject: 'Question on Q4 attendance cutoff',
      module: 'Attendance Analytics',
      description: 'Please confirm biometric cutoff date for November.',
    },
  });
  assert.equal(ticket.status, 201);
  assert.ok(ticket.body.data.ticket.ticketNumber.startsWith('SUP-'));
});

test('XLSX round-trip: real Excel upload validation and XLSX export download', async () => {
  const hr = await loginAs('ananya.deshmukh@sahyadriprecision.in');

  // Create real XLSX workbook upload
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Employees');
  ws.addRow(['employee_code', 'name', 'department', 'join_date']);
  ws.addRow(['SPS-3001', 'Riya Patil', 'Engineering', '2026-11-12']);
  ws.addRow(['SPS-3002', 'Soham Kulkarni', '', '2026-11-15']);
  const xlsxBuffer = Buffer.from(await wb.xlsx.writeBuffer());

  const form = new FormData();
  form.append('datasetType', 'Employee Master');
  form.append(
    'file',
    new Blob([xlsxBuffer], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    'nov_batch.xlsx'
  );

  const uploadRes = await api('/imports', { method: 'POST', token: hr.token, body: form });
  assert.equal(uploadRes.status, 201);
  assert.equal(uploadRes.body.data.job.acceptedRows, 2);
  assert.equal(uploadRes.body.data.job.warningRows, 1);

  // Export and download real XLSX artifact
  const xlsxExport = await api('/reports/exports', {
    method: 'POST',
    token: hr.token,
    body: {
      module: 'salary',
      periodId: 'fy26_ytd',
      department: 'All',
      format: 'XLSX',
      includeSalary: true,
    },
  });
  assert.equal(xlsxExport.status, 201);

  const downloadRes = await api(`/reports/exports/${xlsxExport.body.data.exportJob.id}/download`, {
    token: hr.token,
  });
  assert.equal(downloadRes.status, 200);

  const parsedWb = new ExcelJS.Workbook();
  await parsedWb.xlsx.load(downloadRes.buffer);
  const sheet = parsedWb.getWorksheet('Authorized Report');
  assert.ok(sheet);
  assert.equal(sheet.getRow(1).getCell(2).value, 'Salary Analytics');
  assert.equal(sheet.getRow(9).getCell(5).value, 'Annual Payroll (INR Lakhs)');
});
