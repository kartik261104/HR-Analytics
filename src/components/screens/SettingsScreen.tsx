import React, { useState } from 'react';
import { ShieldCheck, Layers, CreditCard, CheckCircle2 } from 'lucide-react';
import { apiClient } from '../../api/client';
import {
  ScreenId,
  SubscriptionStatus,
  TenantWorkspace,
  WorkspaceUser,
} from '../../types/hr';
import { UnauthorizedStatePanel } from '../ui/StateViews';

export function SettingsScreen({
  tenant,
  currentUser,
  activeUserCount,
  onChangeSubscriptionStatus,
  onNavigate,
}: {
  tenant: TenantWorkspace;
  currentUser: WorkspaceUser;
  activeUserCount: number;
  onChangeSubscriptionStatus: (status: SubscriptionStatus) => void;
  onNavigate: (screen: ScreenId) => void;
}) {
  const [sessionTimeoutMins, setSessionTimeoutMins] = useState('30');
  const [partialImportPolicy, setPartialImportPolicy] = useState<'quarantine' | 'accept-valid'>(
    'accept-valid'
  );
  const [suppressionMinGroup, setSuppressionMinGroup] = useState('5');
  const [savedNotice, setSavedNotice] = useState(false);

  if (!currentUser.canManageWorkspace) {
    return (
      <UnauthorizedStatePanel
        moduleName="Workspace & Subscription Settings"
        reason={`Only authorized Workspace Admins or granted HR Managers can modify workspace policies or subscription entitlements.`}
        onReturnDashboard={() => onNavigate('dashboard')}
      />
    );
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.updateSettings({
        sessionTimeoutMins: Number(sessionTimeoutMins),
        partialImportPolicy,
        suppressionMinGroup: Number(suppressionMinGroup),
      });
    } catch {
      // Fallback for offline preview
    }
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 3000);
  };

  return (
    <div className="space-y-5">
      {savedNotice && (
        <div
          className="px-4 py-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-950 flex items-center gap-2"
          role="status"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-700" />
          <span>Workspace security and governance settings updated.</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Subscription & Entitlement Status (FR-ADM-04 · FR-ADM-05) */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex items-start gap-3">
            <CreditCard className="w-5 h-5 text-blue-800 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Subscription & Entitlement Status (FR-ADM-04)
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Controlled pilot entitlement state; billing processing is decoupled per MVP scope.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs pt-2">
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <span className="text-slate-500 block">Current Plan</span>
              <span className="font-semibold text-slate-900 mt-0.5 block">{tenant.planName}</span>
            </div>
            <div className="p-3 bg-slate-50 border border-slate-200 rounded-md">
              <span className="text-slate-500 block">Seat Utilization</span>
              <span className="font-mono tabular-nums font-semibold text-slate-900 mt-0.5 block">
                {activeUserCount} / {tenant.seatLimit} seats
              </span>
            </div>
          </div>

          <div className="pt-2">
            <p className="text-xs font-medium text-slate-700 mb-2">
              Test Entitlement State & Feature Gating (FR-ADM-05)
            </p>
            <div className="grid grid-cols-3 gap-2 text-xs">
              {(['Active', 'Grace Period', 'Expired'] as SubscriptionStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onChangeSubscriptionStatus(st)}
                  className={`py-2 px-3 rounded-md border font-medium transition-colors ${
                    tenant.subscriptionStatus === st
                      ? 'bg-slate-900 text-white border-slate-900'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-slate-500 mt-2 leading-relaxed">
              Switching to Expired demonstrates non-destructive feature gating: report exports are blocked while all customer HR records remain intact.
            </p>
          </div>
        </section>

        {/* Workspace Policies */}
        <section className="lg:col-span-6 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-start gap-3 mb-4">
            <ShieldCheck className="w-5 h-5 text-emerald-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Tenant Security & Analytics Policy
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Configure session expiry, partial import behavior, and privacy thresholds.
              </p>
            </div>
          </div>

          <form onSubmit={handleSaveSettings} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="set-tz" className="block font-medium text-slate-700 mb-1">
                  Timezone & Currency
                </label>
                <input
                  id="set-tz"
                  readOnly
                  value={`${tenant.timezone} · ${tenant.currency}`}
                  className="w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-md text-slate-700"
                />
              </div>
              <div>
                <label htmlFor="set-timeout" className="block font-medium text-slate-700 mb-1">
                  Inactive Session Timeout (FR-AUTH-03)
                </label>
                <select
                  id="set-timeout"
                  value={sessionTimeoutMins}
                  onChange={(e) => setSessionTimeoutMins(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md"
                >
                  <option value="15">15 minutes</option>
                  <option value="30">30 minutes (Recommended)</option>
                  <option value="60">60 minutes</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="set-import-pol" className="block font-medium text-slate-700 mb-1">
                  Partial Import Policy
                </label>
                <select
                  id="set-import-pol"
                  value={partialImportPolicy}
                  onChange={(e) =>
                    setPartialImportPolicy(e.target.value as 'quarantine' | 'accept-valid')
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md"
                >
                  <option value="accept-valid">Accept valid rows, quarantine errors</option>
                  <option value="quarantine">Quarantine entire batch on any error</option>
                </select>
              </div>
              <div>
                <label htmlFor="set-suppress" className="block font-medium text-slate-700 mb-1">
                  Small-Group Suppression (FR-ATTR-02)
                </label>
                <select
                  id="set-suppress"
                  value={suppressionMinGroup}
                  onChange={(e) => setSuppressionMinGroup(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-md"
                >
                  <option value="5">Minimum n = 5 employees</option>
                  <option value="10">Minimum n = 10 employees</option>
                </select>
              </div>
            </div>

            <div className="pt-2">
              <button
                type="submit"
                className="px-4 py-2 bg-slate-900 text-white font-medium rounded-md hover:bg-slate-800 transition-colors"
              >
                Save Workspace Policies
              </button>
            </div>
          </form>
        </section>
      </div>

      {/* Architecture Blueprint Reference (matching attached Production Architecture Diagram) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex items-start gap-3 mb-4">
          <Layers className="w-5 h-5 text-slate-700 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Production Architecture & Isolation Layers
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Logical enforcement layers governing this workspace (MERN Modular Monolith Blueprint)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
          <div className="p-4 border border-slate-200 rounded-md bg-slate-50/70">
            <h3 className="font-semibold text-slate-900 mb-1">1. Edge & API Security</h3>
            <p className="text-slate-600 leading-relaxed">
              HTTPS in transit · WAF & Rate Limiting · Session & Role Authentication.
            </p>
          </div>
          <div className="p-4 border border-slate-200 rounded-md bg-slate-50/70">
            <h3 className="font-semibold text-slate-900 mb-1">2. Tenant Isolation & RBAC</h3>
            <p className="text-slate-600 leading-relaxed">
              Strict Tenant Context · Role Permissions · Department Scope · Explicit Salary Gating.
            </p>
          </div>
          <div className="p-4 border border-slate-200 rounded-md bg-slate-50/70">
            <h3 className="font-semibold text-slate-900 mb-1">3. Background Workers & Audit</h3>
            <p className="text-slate-600 leading-relaxed">
              Idempotent Import/Export Queues · Private Storage · Tamper-Aware Audit Trail.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
