import React, { useCallback, useEffect, useState } from 'react';
import { ApiClientError, apiClient, getStoredToken, setStoredToken } from './api/client';
import {
  AuditEvent,
  EmployeeRecord,
  ExportJob,
  GlobalFilterState,
  ImportJob,
  MetricGlossaryEntry,
  ReportPreset,
  ScreenId,
  ScreenSimulationMode,
  SubscriptionStatus,
  TenantWorkspace,
  WorkspaceUser,
} from './types/hr';
import {
  BANDRA_EMPLOYEES,
  INITIAL_AUDIT_EVENTS,
  INITIAL_EXPORT_JOBS,
  INITIAL_IMPORT_JOBS,
  INITIAL_REPORT_PRESETS,
  INITIAL_TENANTS,
  INITIAL_USERS,
  METRIC_GLOSSARY,
  SAHYADRI_EMPLOYEES,
} from './data/hrMockData';
import { WorkspaceShell } from './components/layout/WorkspaceShell';
import { MetricDefinitionDrawer } from './components/ui/MetricDefinitionDrawer';
import { SignInScreen } from './components/screens/SignInScreen';
import { DashboardScreen } from './components/screens/DashboardScreen';
import { EmployeeAnalyticsScreen } from './components/screens/EmployeeAnalyticsScreen';
import { AttendanceAnalyticsScreen } from './components/screens/AttendanceAnalyticsScreen';
import { PerformanceAnalyticsScreen } from './components/screens/PerformanceAnalyticsScreen';
import { AttritionAnalyticsScreen } from './components/screens/AttritionAnalyticsScreen';
import { SalaryAnalyticsScreen } from './components/screens/SalaryAnalyticsScreen';
import { ReportsScreen } from './components/screens/ReportsScreen';
import { DataImportScreen } from './components/screens/DataImportScreen';
import { AdminScreen } from './components/screens/AdminScreen';
import { GlossaryScreen } from './components/screens/GlossaryScreen';
import { WorkspaceSetupScreen } from './components/screens/WorkspaceSetupScreen';
import { SettingsScreen } from './components/screens/SettingsScreen';

function nowIST(): string {
  return (
    new Date().toLocaleTimeString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }) + ' IST'
  );
}

export default function App() {
  const [tenants, setTenants] = useState<TenantWorkspace[]>(INITIAL_TENANTS);
  const [users, setUsers] = useState<WorkspaceUser[]>(INITIAL_USERS);
  const [employees, setEmployees] = useState<EmployeeRecord[]>([
    ...SAHYADRI_EMPLOYEES,
    ...BANDRA_EMPLOYEES,
  ]);
  const [importJobs, setImportJobs] = useState<ImportJob[]>(INITIAL_IMPORT_JOBS);
  const [presets, setPresets] = useState<ReportPreset[]>(INITIAL_REPORT_PRESETS);
  const [exportJobs, setExportJobs] = useState<ExportJob[]>(INITIAL_EXPORT_JOBS);
  const [auditEvents, setAuditEvents] = useState<AuditEvent[]>(INITIAL_AUDIT_EVENTS);

  // Authenticated session state (starts authenticated as HR Manager for immediate workspace preview, with full Sign-in/Out flow)
  const [currentUserId, setCurrentUserId] = useState<string | null>('usr_ananya');
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);

  const [activeScreen, setActiveScreen] = useState<ScreenId>('dashboard');
  const [simulationMode, setSimulationMode] = useState<ScreenSimulationMode>('normal');
  const [tenantBlockBanner, setTenantBlockBanner] = useState<string | null>(null);
  const [drawerMetric, setDrawerMetric] = useState<MetricGlossaryEntry | null>(null);

  const [filters, setFilters] = useState<GlobalFilterState>({
    periodId: 'fy26_ytd',
    department: 'All',
    comparePriorPeriod: false,
  });

  const currentUser = users.find((u) => u.id === currentUserId) ?? null;
  const currentTenant = currentUser
    ? tenants.find((t) => t.id === currentUser.tenantId) ?? tenants[0]
    : null;

  const hydrateFromBackend = useCallback(async (activeUser: WorkspaceUser, activeTenant?: TenantWorkspace) => {
    if (activeTenant) {
      setTenants((prev) => prev.map((t) => (t.id === activeTenant.id ? activeTenant : t)));
    }
    try {
      const jobs: Promise<void>[] = [];
      if (activeUser.canViewEmployeeDetails) {
        jobs.push(
          apiClient.listEmployees({ department: activeUser.departmentScope ?? 'All' }).then((res) => {
            setEmployees((prev) => [
              ...res.employees,
              ...prev.filter((e) => e.tenantId !== activeUser.tenantId),
            ]);
          })
        );
      }
      if (activeUser.canImportData) {
        jobs.push(
          apiClient.listImports().then((res) => {
            setImportJobs(res.jobs);
          })
        );
      }
      if (activeUser.canExportReports) {
        jobs.push(
          apiClient.listPresets().then((res) => setPresets(res.presets)),
          apiClient.listExports().then((res) => setExportJobs(res.exports))
        );
      }
      if (activeUser.canManageWorkspace) {
        jobs.push(
          apiClient.listUsers().then((res) => {
            setUsers((prev) => [
              ...res.users,
              ...prev.filter((u) => u.tenantId !== activeUser.tenantId),
            ]);
          }),
          apiClient.listAuditEvents().then((res) => setAuditEvents(res.auditEvents))
        );
      }
      await Promise.allSettled(jobs);
    } catch {
      // Fallback gracefully when backend server is not running
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const existingToken = getStoredToken();
        if (existingToken) {
          const me = await apiClient.me();
          if (cancelled) return;
          setCurrentUserId(me.user.id);
          await hydrateFromBackend(me.user, me.tenant);
          return;
        }
        const demo = await apiClient.demoLogin('usr_ananya');
        if (cancelled) return;
        setCurrentUserId(demo.user.id);
        await hydrateFromBackend(demo.user, demo.tenant);
      } catch {
        // Offline / static preview mode uses local seed state
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrateFromBackend]);

  const appendAudit = (
    actor: WorkspaceUser,
    action: string,
    target: string,
    outcome: AuditEvent['outcome'],
    details: string
  ) => {
    setAuditEvents((prev) => [
      {
        id: `aud_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        tenantId: actor.tenantId,
        timestamp: `03 Dec 2026, ${nowIST()}`,
        actorName: actor.name,
        actorRole: actor.role,
        action,
        target,
        outcome,
        details,
      },
      ...prev,
    ]);
  };

  const handleAuthenticate = async (user: WorkspaceUser, method: string) => {
    if (method === 'sso-demo') {
      try {
        const res = await apiClient.demoLogin(user.id);
        await hydrateFromBackend(res.user, res.tenant);
      } catch {
        // Offline fallback
      }
    } else {
      await hydrateFromBackend(user);
    }
    setCurrentUserId(user.id);
    setSessionExpiredNotice(false);
    setTenantBlockBanner(null);
    setActiveScreen('dashboard');
    setFilters({
      periodId: 'fy26_ytd',
      department: user.departmentScope ?? 'All',
      comparePriorPeriod: false,
    });
    appendAudit(user, 'auth_login_success', 'Workspace Session', 'Allowed', `Authenticated via ${method}.`);
  };

  const handleSignOut = async () => {
    if (currentUser) {
      appendAudit(currentUser, 'auth_signout', 'Workspace Session', 'Completed', 'User signed out securely.');
    }
    await apiClient.logout().catch(() => {
      setStoredToken(null);
    });
    setCurrentUserId(null);
    setSessionExpiredNotice(false);
    setDrawerMetric(null);
  };

  const handleSimulateSessionExpiry = async () => {
    if (currentUser) {
      appendAudit(
        currentUser,
        'session_expired',
        'Workspace Session',
        'Completed',
        'Inactive session terminated per workspace policy (FR-AUTH-03).'
      );
    }
    await apiClient.logout().catch(() => {
      setStoredToken(null);
    });
    setCurrentUserId(null);
    setSessionExpiredNotice(true);
    setDrawerMetric(null);
  };

  const handleSwitchUser = async (targetUser: WorkspaceUser) => {
    try {
      const res = await apiClient.demoLogin(targetUser.id);
      await hydrateFromBackend(res.user, res.tenant);
    } catch {
      // Offline fallback
    }
    setCurrentUserId(targetUser.id);
    setTenantBlockBanner(null);
    setFilters((prev) => ({
      ...prev,
      department: targetUser.departmentScope ?? 'All',
    }));
    appendAudit(
      targetUser,
      'persona_switched',
      targetUser.role,
      'Allowed',
      `Active session switched to ${targetUser.name} (${targetUser.role}).`
    );
  };

  const handleSwitchTenantAttempt = async (targetTenantId: string) => {
    if (!currentUser || !currentTenant) return;
    const targetTenant = tenants.find((t) => t.id === targetTenantId);
    try {
      await apiClient.probeCrossTenant(targetTenantId);
    } catch (err) {
      if (err instanceof ApiClientError && err.code === 'TENANT_ISOLATION_VIOLATION') {
        setTenantBlockBanner(err.message);
        if (currentUser.canManageWorkspace) {
          apiClient.listAuditEvents().then((r) => setAuditEvents(r.auditEvents)).catch(() => {});
        }
        return;
      }
    }
    // FR-ORG-01: Strictly reject cross-tenant data access
    setTenantBlockBanner(
      `Access denied: User "${currentUser.name}" belongs to "${currentTenant.name}" and cannot read "${targetTenant?.name ?? targetTenantId}" data. Cross-tenant boundary enforced.`
    );
    appendAudit(
      currentUser,
      'cross_tenant_access_blocked',
      targetTenant?.name ?? targetTenantId,
      'Denied',
      'Cross-tenant request rejected server-side per FR-ORG-01.'
    );
  };

  const handleNavigate = (screen: ScreenId) => {
    if (!currentUser) return;
    if (screen === 'salary' && !currentUser.hasSalaryPermission) {
      appendAudit(
        currentUser,
        'permission_denied',
        'Salary Analytics',
        'Denied',
        'Blocked navigation to Salary Analytics; explicit compensation permission absent.'
      );
    }
    setActiveScreen(screen);
  };

  const handleDrillDown = (screen: ScreenId, preservedDept?: string) => {
    if (preservedDept && !currentUser?.departmentScope) {
      setFilters((prev) => ({ ...prev, department: preservedDept }));
    }
    handleNavigate(screen);
  };

  if (!currentUser || !currentTenant) {
    return (
      <SignInScreen
        users={users}
        tenants={tenants}
        onAuthenticate={handleAuthenticate}
        sessionExpiredNotice={sessionExpiredNotice}
      />
    );
  }

  return (
    <WorkspaceShell
      activeScreen={activeScreen}
      onNavigate={handleNavigate}
      currentUser={currentUser}
      currentTenant={currentTenant}
      allUsers={users}
      allTenants={tenants}
      onSwitchUser={handleSwitchUser}
      onSwitchTenantAttempt={handleSwitchTenantAttempt}
      onSignOut={handleSignOut}
      onSimulateSessionExpiry={handleSimulateSessionExpiry}
      simulationMode={simulationMode}
      onChangeSimulationMode={setSimulationMode}
      tenantBlockBanner={tenantBlockBanner}
      onDismissTenantBlock={() => setTenantBlockBanner(null)}
    >
      {activeScreen === 'dashboard' && (
        <DashboardScreen
          filters={filters}
          onChangeFilters={setFilters}
          tenant={currentTenant}
          currentUser={currentUser}
          simulationMode={simulationMode}
          onDrillDown={handleDrillDown}
          onOpenGlossaryMetric={(m) => setDrawerMetric(m)}
          glossary={METRIC_GLOSSARY}
          onNavigate={handleNavigate}
        />
      )}

      {activeScreen === 'employees' && (
        <EmployeeAnalyticsScreen
          filters={filters}
          onChangeFilters={setFilters}
          tenant={currentTenant}
          currentUser={currentUser}
          employees={employees}
          simulationMode={simulationMode}
          onOpenGlossaryMetric={(m) => setDrawerMetric(m)}
          glossary={METRIC_GLOSSARY}
        />
      )}

      {activeScreen === 'attendance' && (
        <AttendanceAnalyticsScreen
          filters={filters}
          onChangeFilters={setFilters}
          tenant={currentTenant}
          currentUser={currentUser}
          simulationMode={simulationMode}
          onOpenGlossaryMetric={(m) => setDrawerMetric(m)}
          glossary={METRIC_GLOSSARY}
        />
      )}

      {activeScreen === 'performance' && (
        <PerformanceAnalyticsScreen
          filters={filters}
          onChangeFilters={setFilters}
          tenant={currentTenant}
          currentUser={currentUser}
          simulationMode={simulationMode}
          onOpenGlossaryMetric={(m) => setDrawerMetric(m)}
          glossary={METRIC_GLOSSARY}
        />
      )}

      {activeScreen === 'attrition' && (
        <AttritionAnalyticsScreen
          filters={filters}
          onChangeFilters={setFilters}
          tenant={currentTenant}
          currentUser={currentUser}
          simulationMode={simulationMode}
          onOpenGlossaryMetric={(m) => setDrawerMetric(m)}
          glossary={METRIC_GLOSSARY}
        />
      )}

      {activeScreen === 'salary' && (
        <SalaryAnalyticsScreen
          filters={filters}
          onChangeFilters={setFilters}
          tenant={currentTenant}
          currentUser={currentUser}
          employees={employees}
          simulationMode={simulationMode}
          onOpenGlossaryMetric={(m) => setDrawerMetric(m)}
          glossary={METRIC_GLOSSARY}
          onNavigate={handleNavigate}
        />
      )}

      {activeScreen === 'reports' && (
        <ReportsScreen
          filters={filters}
          tenant={currentTenant}
          currentUser={currentUser}
          presets={presets}
          exportJobs={exportJobs}
          simulationMode={simulationMode}
          onSavePreset={async (preset) => {
            try {
              const res = await apiClient.createPreset(preset);
              setPresets((prev) => [res.preset, ...prev]);
              return;
            } catch {
              // Offline fallback
            }
            setPresets((prev) => [
              {
                ...preset,
                id: `pre_${Date.now()}`,
                createdAt: '03 Dec 2026',
              },
              ...prev,
            ]);
          }}
          onDeletePreset={async (id) => {
            setPresets((prev) => prev.filter((p) => p.id !== id));
            apiClient.deletePreset(id).catch(() => {});
          }}
          onRequestExport={async (job) => {
            try {
              const moduleMap: Record<string, ScreenId> = {
                'HR Dashboard Summary': 'dashboard',
                'Employee Analytics': 'employees',
                'Attendance Analytics': 'attendance',
                'Performance Analytics': 'performance',
                'Attrition Analytics': 'attrition',
                'Salary Analytics': 'salary',
              };
              const res = await apiClient.requestExport({
                module: moduleMap[job.moduleLabel] ?? 'employees',
                periodId: filters.periodId,
                department:
                  job.departmentScope === 'All Departments' ? 'All' : job.departmentScope,
                format: job.format,
                includeSalary: job.moduleLabel === 'Salary Analytics',
                simulateTimeout: job.status === 'Failed',
              });
              setExportJobs((prev) => [res.exportJob, ...prev]);
              if (currentUser.canManageWorkspace) {
                apiClient.listAuditEvents().then((r) => setAuditEvents(r.auditEvents)).catch(() => {});
              }
              return res.exportJob;
            } catch {
              // Offline fallback
            }
            const newId = `exp_${Date.now().toString().slice(-4)}`;
            setExportJobs((prev) => [
              {
                ...job,
                id: newId,
                requestedAt: `03 Dec 2026, ${nowIST()}`,
              },
              ...prev,
            ]);
            appendAudit(
              currentUser,
              job.status === 'Completed' ? 'report_export_completed' : 'report_export_failed',
              `${job.moduleLabel} (${job.format})`,
              job.status === 'Completed' ? 'Completed' : 'Failed',
              `Scope: ${job.departmentScope} · ${job.periodLabel}.`
            );
          }}
          onRetryExport={async (jobId) => {
            try {
              const res = await apiClient.retryExport(jobId);
              setExportJobs((prev) => prev.map((j) => (j.id === jobId ? res.exportJob : j)));
              if (currentUser.canManageWorkspace) {
                apiClient.listAuditEvents().then((r) => setAuditEvents(r.auditEvents)).catch(() => {});
              }
              return;
            } catch {
              // Offline fallback
            }
            setExportJobs((prev) =>
              prev.map((j) =>
                j.id === jobId
                  ? {
                      ...j,
                      status: 'Completed',
                      rowCount: 6,
                      failureReason: undefined,
                      requestedAt: `03 Dec 2026, ${nowIST()}`,
                    }
                  : j
              )
            );
            appendAudit(
              currentUser,
              'report_export_retried',
              jobId,
              'Completed',
              'Idempotent retry succeeded without duplicate artifacts.'
            );
          }}
          onLogDeniedExport={(reason) => {
            appendAudit(currentUser, 'permission_denied', 'Salary Export', 'Denied', reason);
          }}
          onNavigate={handleNavigate}
        />
      )}

      {activeScreen === 'import' && (
        <DataImportScreen
          tenant={currentTenant}
          currentUser={currentUser}
          importJobs={importJobs}
          simulationMode={simulationMode}
          onAddImportJob={(job) => {
            setImportJobs((prev) => [job, ...prev]);
            if (job.status === 'Published' || job.status === 'Accepted Partial') {
              setTenants((prev) =>
                prev.map((t) =>
                  t.id === currentTenant.id
                    ? {
                        ...t,
                        lastRefreshedAt: `03 Dec 2026, ${nowIST()}`,
                        sourceLabel: job.fileName,
                      }
                    : t
                )
              );
            }
            appendAudit(
              currentUser,
              'dataset_import_processed',
              job.fileName,
              job.status === 'Rejected' ? 'Failed' : 'Completed',
              `Submitted: ${job.submittedRows}, Accepted: ${job.acceptedRows}, Rejected: ${job.rejectedRows}.`
            );
          }}
          onResolveIssueAndPublish={async (jobId, issueRow) => {
            if (issueRow !== undefined) {
              try {
                const res = await apiClient.resolveImportIssue(jobId, issueRow);
                setImportJobs((prev) => prev.map((j) => (j.id === jobId ? res.job : j)));
                return;
              } catch {
                // Offline fallback
              }
            }
            setImportJobs((prev) =>
              prev.map((j) => {
                if (j.id !== jobId) return j;
                const updatedIssues = j.issues.map((iss) =>
                  iss.rowNumber === issueRow ? { ...iss, resolved: true } : iss
                );
                const remainingErrors = updatedIssues.filter(
                  (i) => i.severity === 'error' && !i.resolved
                ).length;
                return {
                  ...j,
                  acceptedRows: j.acceptedRows + 1,
                  rejectedRows: Math.max(0, j.rejectedRows - 1),
                  status: remainingErrors === 0 ? 'Published' : 'Accepted Partial',
                  issues: updatedIssues,
                };
              })
            );
            appendAudit(
              currentUser,
              'dataset_row_corrected',
              `${jobId} (Row #${issueRow})`,
              'Completed',
              'Rejected row corrected and re-validated.'
            );
          }}
          onNavigate={handleNavigate}
        />
      )}

      {activeScreen === 'admin' && (
        <AdminScreen
          tenant={currentTenant}
          currentUser={currentUser}
          users={users}
          auditEvents={auditEvents}
          onInviteUser={async ({ name, email, role, departmentScope, hasSalaryPermission }) => {
            try {
              const res = await apiClient.inviteUser({
                name,
                email,
                role,
                departmentScope,
                hasSalaryPermission,
              });
              setUsers((prev) => [...prev, res.user]);
              apiClient.listAuditEvents().then((r) => setAuditEvents(r.auditEvents)).catch(() => {});
              return {
                ok: true,
                message: `Invitation dispatched to ${email} with ${role} permissions.`,
              };
            } catch (err) {
              if (err instanceof ApiClientError && err.status !== 502 && err.status !== 504) {
                return { ok: false, message: err.message };
              }
            }
            const exists = users.some(
              (u) =>
                u.tenantId === currentTenant.id &&
                u.email.toLowerCase() === email.toLowerCase() &&
                u.status !== 'Deactivated'
            );
            if (exists) {
              return {
                ok: false,
                message: `Duplicate invitation prevented: "${email}" already has an active or pending workspace account (FR-ORG-02).`,
              };
            }
            const newUser: WorkspaceUser = {
              id: `usr_${Date.now()}`,
              tenantId: currentTenant.id,
              name,
              email,
              role,
              status: 'Invited',
              departmentScope,
              hasSalaryPermission,
              salaryDetailLevel: hasSalaryPermission
                ? role === 'CEO / Management'
                  ? 'aggregate'
                  : 'detailed'
                : 'none',
              canViewEmployeeDetails: role !== 'CEO / Management' && role !== 'Workspace Admin',
              canImportData: role === 'HR Manager' || role === 'HR Analyst',
              canExportReports: role !== 'Workspace Admin',
              canManageWorkspace: role === 'Workspace Admin' || role === 'HR Manager',
              lastLoginAt: 'Pending invitation',
            };
            setUsers((prev) => [...prev, newUser]);
            appendAudit(
              currentUser,
              'user_invited',
              email,
              'Completed',
              `Invited as ${role}${departmentScope ? ` (${departmentScope})` : ''}.`
            );
            return {
              ok: true,
              message: `Invitation dispatched to ${email} with ${role} permissions.`,
            };
          }}
          onUpdateUserPermissions={async (userId, updates) => {
            const target = users.find((u) => u.id === userId);
            try {
              const res = await apiClient.updateUserPermissions(userId, updates);
              setUsers((prev) => prev.map((u) => (u.id === userId ? res.user : u)));
              apiClient.listAuditEvents().then((r) => setAuditEvents(r.auditEvents)).catch(() => {});
              return;
            } catch {
              // Offline fallback
            }
            setUsers((prev) =>
              prev.map((u) => (u.id === userId ? { ...u, ...updates } : u))
            );
            if (target) {
              appendAudit(
                currentUser,
                'role_or_permission_changed',
                target.name,
                'Completed',
                `Updated permissions: ${Object.keys(updates).join(', ')}.`
              );
            }
          }}
          onToggleUserStatus={async (userId) => {
            const target = users.find((u) => u.id === userId);
            if (!target) return;
            const nextStatus = target.status === 'Deactivated' ? 'Active' : 'Deactivated';
            try {
              const res = await apiClient.updateUserStatus(userId, nextStatus);
              setUsers((prev) => prev.map((u) => (u.id === userId ? res.user : u)));
              apiClient.listAuditEvents().then((r) => setAuditEvents(r.auditEvents)).catch(() => {});
              return;
            } catch {
              // Offline fallback
            }
            setUsers((prev) =>
              prev.map((u) => (u.id === userId ? { ...u, status: nextStatus } : u))
            );
            appendAudit(
              currentUser,
              nextStatus === 'Deactivated' ? 'user_deactivated' : 'user_reactivated',
              target.email,
              'Completed',
              `Account status changed from ${target.status} to ${nextStatus}.`
            );
          }}
          onNavigate={handleNavigate}
        />
      )}

      {activeScreen === 'glossary' && (
        <GlossaryScreen
          glossary={METRIC_GLOSSARY}
          tenant={currentTenant}
          currentUser={currentUser}
        />
      )}

      {activeScreen === 'setup' && (
        <WorkspaceSetupScreen
          tenant={currentTenant}
          currentUser={currentUser}
          onToggleStep={async (stepId) => {
            try {
              const res = await apiClient.toggleSetupStep(stepId);
              setTenants((prev) =>
                prev.map((t) => (t.id === currentTenant.id ? res.tenant : t))
              );
              return;
            } catch {
              // Offline fallback
            }
            setTenants((prev) =>
              prev.map((t) =>
                t.id === currentTenant.id
                  ? {
                      ...t,
                      setupSteps: t.setupSteps.map((s) =>
                        s.id === stepId ? { ...s, completed: !s.completed } : s
                      ),
                    }
                  : t
              )
            );
          }}
          onNavigate={handleNavigate}
        />
      )}

      {activeScreen === 'settings' && (
        <SettingsScreen
          tenant={currentTenant}
          currentUser={currentUser}
          activeUserCount={
            users.filter((u) => u.tenantId === currentTenant.id && u.status === 'Active').length
          }
          onChangeSubscriptionStatus={async (status: SubscriptionStatus) => {
            try {
              const res = await apiClient.updateSubscription(status);
              setTenants((prev) =>
                prev.map((t) => (t.id === currentTenant.id ? res.tenant : t))
              );
              apiClient.listAuditEvents().then((r) => setAuditEvents(r.auditEvents)).catch(() => {});
              return;
            } catch {
              // Offline fallback
            }
            setTenants((prev) =>
              prev.map((t) =>
                t.id === currentTenant.id ? { ...t, subscriptionStatus: status } : t
              )
            );
            appendAudit(
              currentUser,
              'subscription_status_changed',
              currentTenant.planName,
              'Completed',
              `Entitlement status set to ${status}.`
            );
          }}
          onNavigate={handleNavigate}
        />
      )}

      <MetricDefinitionDrawer
        metric={drawerMetric}
        onClose={() => setDrawerMetric(null)}
        onOpenFullGlossary={() => handleNavigate('glossary')}
      />
    </WorkspaceShell>
  );
}
