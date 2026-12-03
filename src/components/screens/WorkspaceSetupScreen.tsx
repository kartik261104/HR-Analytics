import React from 'react';
import { CheckCircle2, Circle, ArrowRight, Database } from 'lucide-react';
import { ScreenId, TenantWorkspace, WorkspaceUser } from '../../types/hr';

export function WorkspaceSetupScreen({
  tenant,
  currentUser,
  onToggleStep,
  onNavigate,
}: {
  tenant: TenantWorkspace;
  currentUser: WorkspaceUser;
  onToggleStep: (stepId: string) => void;
  onNavigate: (screen: ScreenId) => void;
}) {
  const completedCount = tenant.setupSteps.filter((s) => s.completed).length;
  const totalCount = tenant.setupSteps.length;
  const allReady = tenant.setupSteps.every((s) => !s.required || s.completed);

  return (
    <div className="max-w-4xl space-y-5">
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-slate-200">
          <div>
            <p className="text-xs font-medium text-blue-800 mb-1">
              Workspace Onboarding & Data Readiness (FR-ONB-01 · FR-ONB-02)
            </p>
            <h2 className="text-xl font-semibold text-slate-900">{tenant.name}</h2>
            <p className="text-xs text-slate-600 mt-1">
              Complete all required configuration steps before presenting dashboard analytics as current.
            </p>
          </div>
          <div className="text-right">
            <span className="text-xs text-slate-500 block">Readiness Progress</span>
            <span className="text-2xl font-semibold font-mono tabular-nums text-slate-900">
              {completedCount} / {totalCount}
            </span>
          </div>
        </div>

        <div
          className={`mt-5 px-4 py-3 rounded-md border text-xs flex items-center justify-between gap-3 ${
            allReady
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-amber-50 border-amber-200 text-amber-950'
          }`}
        >
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 shrink-0" />
            <span>
              {allReady
                ? 'Data readiness verified: HR Dashboard and authorized modules reflect validated datasets.'
                : 'Setup incomplete: Analytics charts display partial-readiness warnings until required steps are completed.'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('dashboard')}
            className="px-3 py-1.5 bg-white border border-slate-300 rounded font-medium text-slate-900 hover:bg-slate-50 whitespace-nowrap"
          >
            Open HR Dashboard
          </button>
        </div>

        <div className="mt-6 space-y-3">
          {tenant.setupSteps.map((step, idx) => (
            <div
              key={step.id}
              className="p-4 border border-slate-200 rounded-lg flex flex-wrap items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3">
                <button
                  type="button"
                  disabled={!currentUser.canManageWorkspace}
                  onClick={() => onToggleStep(step.id)}
                  className="mt-0.5 text-slate-700 hover:text-blue-800 disabled:opacity-50"
                  aria-label={`Mark "${step.title}" as ${step.completed ? 'incomplete' : 'complete'}`}
                >
                  {step.completed ? (
                    <CheckCircle2 className="w-5 h-5 text-emerald-700" />
                  ) : (
                    <Circle className="w-5 h-5 text-slate-400" />
                  )}
                </button>
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">
                    0{idx + 1}. {step.title}
                  </h3>
                  <p className="text-xs text-slate-600 mt-0.5">{step.description}</p>
                </div>
              </div>

              {step.targetScreen && (
                <button
                  type="button"
                  onClick={() => onNavigate(step.targetScreen!)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-md whitespace-nowrap"
                >
                  Configure
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
