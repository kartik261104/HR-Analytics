import React, { useState } from 'react';
import { UserPlus, Shield, X, CheckCircle2, AlertTriangle } from 'lucide-react';
import {
  AuditEvent,
  ScreenId,
  TenantWorkspace,
  UserRole,
  WorkspaceUser,
} from '../../types/hr';
import { UnauthorizedStatePanel } from '../ui/StateViews';

export function AdminScreen({
  tenant,
  currentUser,
  users,
  auditEvents,
  onInviteUser,
  onUpdateUserPermissions,
  onToggleUserStatus,
  onNavigate,
}: {
  tenant: TenantWorkspace;
  currentUser: WorkspaceUser;
  users: WorkspaceUser[];
  auditEvents: AuditEvent[];
  onInviteUser: (payload: {
    name: string;
    email: string;
    role: UserRole;
    departmentScope: string | null;
    hasSalaryPermission: boolean;
  }) => Promise<{ ok: boolean; message: string }> | { ok: boolean; message: string };
  onUpdateUserPermissions: (
    userId: string,
    updates: Partial<WorkspaceUser>
  ) => void;
  onToggleUserStatus: (userId: string) => void;
  onNavigate: (screen: ScreenId) => void;
}) {
  const [activeTab, setActiveTab] = useState<'users' | 'audit'>('users');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('Department Manager');
  const [inviteDept, setInviteDept] = useState<string>(tenant.departments[0] ?? 'Engineering');
  const [inviteSalary, setInviteSalary] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );
  const [auditOutcomeFilter, setAuditOutcomeFilter] = useState<string>('All');
  const [confirmDeactivateUser, setConfirmDeactivateUser] = useState<WorkspaceUser | null>(null);

  if (!currentUser.canManageWorkspace) {
    return (
      <UnauthorizedStatePanel
        moduleName="User & Role Administration"
        reason={`Your current role (${currentUser.role}) is not authorized to invite users, assign roles, or inspect workspace audit logs.`}
        onReturnDashboard={() => onNavigate('dashboard')}
      />
    );
  }

  const tenantUsers = users.filter((u) => u.tenantId === tenant.id);
  const tenantAudits = auditEvents.filter(
    (a) =>
      a.tenantId === tenant.id &&
      (auditOutcomeFilter === 'All' || a.outcome === auditOutcomeFilter)
  );

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await onInviteUser({
      name: inviteName.trim(),
      email: inviteEmail.trim(),
      role: inviteRole,
      departmentScope: inviteRole === 'Department Manager' ? inviteDept : null,
      hasSalaryPermission: inviteSalary,
    });

    if (res.ok) {
      setFeedback({ type: 'success', text: res.message });
      setInviteOpen(false);
      setInviteName('');
      setInviteEmail('');
      setInviteSalary(false);
    } else {
      setFeedback({ type: 'error', text: res.message });
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          className={`px-4 py-3 rounded-lg border text-xs flex items-start gap-2.5 ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
          role="status"
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
          ) : (
            <AlertTriangle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Header & Tabs */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              activeTab === 'users'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Workspace Users ({tenantUsers.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors ${
              activeTab === 'audit'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Security & Audit Log ({tenantAudits.length})
          </button>
        </div>

        {activeTab === 'users' && (
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Invite User
          </button>
        )}
      </div>

      {activeTab === 'users' ? (
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Role-Based Access Control (RBAC) & Scope Directory
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Changes to roles, department scope, or salary permissions are audit-logged immediately (FR-ADM-01).
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2.5 font-medium">User</th>
                  <th className="px-3 py-2.5 font-medium">Role</th>
                  <th className="px-3 py-2.5 font-medium">Department Scope</th>
                  <th className="px-3 py-2.5 font-medium">Salary Access</th>
                  <th className="px-3 py-2.5 font-medium">Status</th>
                  <th className="px-3 py-2.5 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tenantUsers.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5">
                      <span className="font-medium text-slate-900 block">{u.name}</span>
                      <span className="text-slate-500">{u.email}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <select
                        aria-label={`Role for ${u.name}`}
                        value={u.role}
                        disabled={u.id === currentUser.id}
                        onChange={(e) => {
                          const nextRole = e.target.value as UserRole;
                          onUpdateUserPermissions(u.id, {
                            role: nextRole,
                            departmentScope:
                              nextRole === 'Department Manager'
                                ? u.departmentScope ?? tenant.departments[0]
                                : null,
                            canImportData: nextRole === 'HR Manager' || nextRole === 'HR Analyst',
                            canManageWorkspace:
                              nextRole === 'Workspace Admin' || nextRole === 'HR Manager',
                          });
                        }}
                        className="px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs disabled:opacity-60"
                      >
                        <option value="HR Manager">HR Manager</option>
                        <option value="CEO / Management">CEO / Management</option>
                        <option value="Department Manager">Department Manager</option>
                        <option value="HR Analyst">HR Analyst</option>
                        <option value="Workspace Admin">Workspace Admin</option>
                      </select>
                    </td>
                    <td className="px-3 py-2.5 text-slate-700">
                      {u.role === 'Department Manager' ? (
                        <select
                          aria-label={`Department scope for ${u.name}`}
                          value={u.departmentScope ?? tenant.departments[0]}
                          onChange={(e) =>
                            onUpdateUserPermissions(u.id, { departmentScope: e.target.value })
                          }
                          className="px-2 py-1 bg-slate-50 border border-slate-300 rounded text-xs"
                        >
                          {tenant.departments.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-500">Organization-wide</span>
                      )}
                    </td>
                    <td className="px-3 py-2.5">
                      <label className="inline-flex items-center gap-2 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={u.hasSalaryPermission}
                          onChange={(e) =>
                            onUpdateUserPermissions(u.id, {
                              hasSalaryPermission: e.target.checked,
                              salaryDetailLevel: e.target.checked
                                ? u.role === 'CEO / Management'
                                  ? 'aggregate'
                                  : 'detailed'
                                : 'none',
                            })
                          }
                          className="rounded border-slate-300 text-blue-800"
                        />
                        <span className="text-slate-700">
                          {u.hasSalaryPermission ? u.salaryDetailLevel : 'Restricted'}
                        </span>
                      </label>
                    </td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`font-medium ${
                          u.status === 'Active'
                            ? 'text-emerald-700'
                            : u.status === 'Invited'
                            ? 'text-blue-800'
                            : 'text-slate-500'
                        }`}
                      >
                        {u.status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {u.id !== currentUser.id && (
                        <button
                          type="button"
                          onClick={() => setConfirmDeactivateUser(u)}
                          className={`font-medium hover:underline ${
                            u.status === 'Deactivated' ? 'text-blue-800' : 'text-red-700'
                          }`}
                        >
                          {u.status === 'Deactivated' ? 'Reactivate' : 'Deactivate'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Governance & Security Audit Trail (Section 18)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Captures actor, action, target, timestamp (IST), and outcome without logging raw salary values.
              </p>
            </div>
            <select
              aria-label="Filter audit events by outcome"
              value={auditOutcomeFilter}
              onChange={(e) => setAuditOutcomeFilter(e.target.value)}
              className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md"
            >
              <option value="All">All Outcomes</option>
              <option value="Allowed">Allowed</option>
              <option value="Completed">Completed</option>
              <option value="Denied">Denied</option>
              <option value="Failed">Failed</option>
            </select>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                <tr>
                  <th className="px-3 py-2 font-medium">Timestamp</th>
                  <th className="px-3 py-2 font-medium">Actor</th>
                  <th className="px-3 py-2 font-medium">Action</th>
                  <th className="px-3 py-2 font-medium">Target</th>
                  <th className="px-3 py-2 font-medium">Outcome</th>
                  <th className="px-3 py-2 font-medium">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {tenantAudits.map((evt) => (
                  <tr key={evt.id} className="hover:bg-slate-50">
                    <td className="px-3 py-2.5 font-mono tabular-nums text-slate-500 whitespace-nowrap">
                      {evt.timestamp}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-medium text-slate-900">{evt.actorName}</span>
                      <span className="text-slate-500 block">{evt.actorRole}</span>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-slate-800">{evt.action}</td>
                    <td className="px-3 py-2.5 text-slate-800">{evt.target}</td>
                    <td className="px-3 py-2.5">
                      <span
                        className={`font-medium ${
                          evt.outcome === 'Denied' || evt.outcome === 'Failed'
                            ? 'text-red-700'
                            : 'text-emerald-700'
                        }`}
                      >
                        {evt.outcome}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-slate-600">{evt.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Invite User Modal */}
      {inviteOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <h3 className="text-base font-semibold text-slate-900">Invite Workspace User</h3>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
                aria-label="Close invite dialog"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleInviteSubmit} className="mt-4 space-y-3 text-xs">
              <div>
                <label htmlFor="inv-name" className="block font-medium text-slate-700 mb-1">
                  Full Name
                </label>
                <input
                  id="inv-name"
                  required
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  placeholder="e.g. Kavita Kulkarni"
                />
              </div>
              <div>
                <label htmlFor="inv-email" className="block font-medium text-slate-700 mb-1">
                  Work Email
                </label>
                <input
                  id="inv-email"
                  type="email"
                  required
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md"
                  placeholder="name@sahyadriprecision.in"
                />
              </div>
              <div>
                <label htmlFor="inv-role" className="block font-medium text-slate-700 mb-1">
                  Assigned Role
                </label>
                <select
                  id="inv-role"
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  <option value="Department Manager">Department Manager</option>
                  <option value="HR Analyst">HR Analyst</option>
                  <option value="HR Manager">HR Manager</option>
                  <option value="CEO / Management">CEO / Management</option>
                  <option value="Workspace Admin">Workspace Admin</option>
                </select>
              </div>
              {inviteRole === 'Department Manager' && (
                <div>
                  <label htmlFor="inv-dept" className="block font-medium text-slate-700 mb-1">
                    Assigned Department Scope
                  </label>
                  <select
                    id="inv-dept"
                    value={inviteDept}
                    onChange={(e) => setInviteDept(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                  >
                    {tenant.departments.map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={inviteSalary}
                  onChange={(e) => setInviteSalary(e.target.checked)}
                  className="rounded border-slate-300"
                />
                <span className="text-slate-700">Grant explicit compensation-data permission</span>
              </label>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setInviteOpen(false)}
                  className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-slate-900 text-white rounded-md hover:bg-slate-800 font-medium"
                >
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Sensitive Action Confirmation Modal (Section 15.1) */}
      {confirmDeactivateUser && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4" role="dialog" aria-modal="true">
          <div className="bg-white border border-slate-200 rounded-lg w-full max-w-md p-6">
            <div className="flex items-start gap-3">
              <Shield className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Confirm User Status Change
                </h3>
                <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                  Are you sure you want to{' '}
                  {confirmDeactivateUser.status === 'Deactivated' ? 'reactivate' : 'deactivate'}{' '}
                  <strong>{confirmDeactivateUser.name}</strong> ({confirmDeactivateUser.role})? This sensitive action will be recorded in the audit log.
                </p>
              </div>
            </div>
            <div className="mt-5 flex justify-end gap-2 text-xs">
              <button
                type="button"
                onClick={() => setConfirmDeactivateUser(null)}
                className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleUserStatus(confirmDeactivateUser.id);
                  setConfirmDeactivateUser(null);
                }}
                className="px-4 py-2 bg-slate-900 text-white rounded-md hover:bg-slate-800 font-medium"
              >
                Confirm Change
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
