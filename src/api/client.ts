import {
  AuditEvent,
  EmployeeRecord,
  ExportJob,
  ImportJob,
  MetricGlossaryEntry,
  ReportPreset,
  ScreenId,
  SubscriptionStatus,
  TenantWorkspace,
  UserRole,
  WorkspaceUser,
} from '../types/hr';

const TOKEN_STORAGE_KEY = 'meridian_hr_token';

export class ApiClientError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

export function getStoredToken(): string | null {
  try {
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, token);
    } else {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getStoredToken();
  const headers = new Headers(options.headers || {});
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (options.body && !(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(`/api/v1${path}`, {
    ...options,
    headers,
  });

  if (res.status === 204) {
    return undefined as T;
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    if (!res.ok) {
      throw new ApiClientError(res.status, 'HTTP_ERROR', `Request failed (${res.status})`);
    }
    return (await res.blob()) as unknown as T;
  }

  const payload = await res.json();
  if (!res.ok || payload?.success === false) {
    throw new ApiClientError(
      res.status,
      payload?.code || 'API_ERROR',
      payload?.message || 'Request failed.'
    );
  }

  return payload.data as T;
}

export const apiClient = {
  async login(email: string, password: string) {
    const data = await request<{ token: string; expiresAt: string; user: WorkspaceUser; tenant: TenantWorkspace }>(
      '/auth/login',
      {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      }
    );
    setStoredToken(data.token);
    return data;
  },

  async demoLogin(userId: string) {
    const data = await request<{ token: string; expiresAt: string; user: WorkspaceUser; tenant: TenantWorkspace }>(
      '/auth/demo-login',
      {
        method: 'POST',
        body: JSON.stringify({ userId }),
      }
    );
    setStoredToken(data.token);
    return data;
  },

  async getDemoPersonas() {
    return request<{ users: WorkspaceUser[]; tenants: TenantWorkspace[] }>('/auth/demo-personas');
  },

  async logout() {
    try {
      if (getStoredToken()) {
        await request<{ loggedOut: boolean }>('/auth/logout', { method: 'POST' });
      }
    } finally {
      setStoredToken(null);
    }
  },

  async requestRecovery(email: string) {
    return request<{ accepted: boolean; message: string }>('/auth/recovery', {
      method: 'POST',
      body: JSON.stringify({ email }),
    });
  },

  async me() {
    return request<{ user: WorkspaceUser; tenant: TenantWorkspace }>('/auth/me');
  },

  async probeCrossTenant(targetTenantId: string) {
    return request('/workspace/cross-tenant-probe', {
      method: 'POST',
      body: JSON.stringify({ targetTenantId }),
    });
  },

  async toggleSetupStep(stepId: string) {
    return request<{ tenant: TenantWorkspace }>(`/workspace/setup-steps/${encodeURIComponent(stepId)}`, {
      method: 'PATCH',
      body: JSON.stringify({}),
    });
  },

  async updateSettings(payload: {
    sessionTimeoutMins?: number;
    partialImportPolicy?: 'accept-valid' | 'quarantine';
    suppressionMinGroup?: number;
  }) {
    return request<{ tenant: TenantWorkspace }>('/workspace/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async updateSubscription(subscriptionStatus: SubscriptionStatus) {
    return request<{ tenant: TenantWorkspace }>('/workspace/subscription', {
      method: 'PATCH',
      body: JSON.stringify({ subscriptionStatus }),
    });
  },

  async listEmployees(params: { department?: string } = {}) {
    const query = params.department ? `?department=${encodeURIComponent(params.department)}` : '';
    return request<{ employees: EmployeeRecord[] }>(`/analytics/employees${query}`);
  },

  async listImports() {
    return request<{ jobs: ImportJob[] }>('/imports');
  },

  async uploadImportFile(file: File, datasetType: ImportJob['datasetType']) {
    const form = new FormData();
    form.append('datasetType', datasetType);
    form.append('file', file);
    return request<{ job: ImportJob; idempotentHit: boolean; tenantRefreshUpdated: boolean }>('/imports', {
      method: 'POST',
      body: form,
    });
  },

  async runImportScenario(scenario: string, datasetType: ImportJob['datasetType']) {
    return request<{ job: ImportJob; idempotentHit: boolean; tenantRefreshUpdated: boolean }>('/imports', {
      method: 'POST',
      body: JSON.stringify({ scenario, datasetType }),
    });
  },

  async resolveImportIssue(jobId: string, rowNumber: number) {
    return request<{ job: ImportJob }>(`/imports/${encodeURIComponent(jobId)}/issues/${rowNumber}/resolve`, {
      method: 'PATCH',
    });
  },

  async listPresets() {
    return request<{ presets: ReportPreset[] }>('/reports/presets');
  },

  async createPreset(preset: Omit<ReportPreset, 'id' | 'createdAt'>) {
    return request<{ preset: ReportPreset }>('/reports/presets', {
      method: 'POST',
      body: JSON.stringify(preset),
    });
  },

  async deletePreset(id: string) {
    return request<void>(`/reports/presets/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
  },

  async listExports() {
    return request<{ exports: ExportJob[] }>('/reports/exports');
  },

  async requestExport(payload: {
    module: ScreenId;
    periodId: string;
    department: string;
    format: 'CSV' | 'XLSX' | 'PDF';
    includeSalary: boolean;
    simulateTimeout: boolean;
  }) {
    return request<{ exportJob: ExportJob }>('/reports/exports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async retryExport(jobId: string) {
    return request<{ exportJob: ExportJob }>(`/reports/exports/${encodeURIComponent(jobId)}/retry`, {
      method: 'POST',
    });
  },

  async downloadExport(jobId: string, fallbackFilename: string) {
    const blob = await request<Blob>(`/reports/exports/${encodeURIComponent(jobId)}/download`);
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', fallbackFilename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  },

  async listUsers() {
    return request<{ users: WorkspaceUser[] }>('/admin/users');
  },

  async inviteUser(payload: {
    name: string;
    email: string;
    role: UserRole;
    departmentScope: string | null;
    hasSalaryPermission: boolean;
  }) {
    return request<{ user: WorkspaceUser }>('/admin/users/invite', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  async updateUserPermissions(userId: string, updates: Partial<WorkspaceUser>) {
    return request<{ user: WorkspaceUser }>(`/admin/users/${encodeURIComponent(userId)}/permissions`, {
      method: 'PATCH',
      body: JSON.stringify(updates),
    });
  },

  async updateUserStatus(userId: string, status: 'Active' | 'Deactivated') {
    return request<{ user: WorkspaceUser }>(`/admin/users/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  },

  async listAuditEvents() {
    return request<{ auditEvents: AuditEvent[] }>('/admin/audit-events');
  },

  async listGlossary() {
    return request<{ glossary: MetricGlossaryEntry[] }>('/glossary');
  },

  async submitSupportTicket(payload: { subject: string; module: string; description: string }) {
    return request<{ ticket: { id: string; ticketNumber: string; status: string } }>('/support/tickets', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};
