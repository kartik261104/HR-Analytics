import React from 'react';
import { X, BookOpen } from 'lucide-react';
import { MetricGlossaryEntry } from '../../types/hr';

export function MetricDefinitionDrawer({
  metric,
  onClose,
  onOpenFullGlossary,
}: {
  metric: MetricGlossaryEntry | null;
  onClose: () => void;
  onOpenFullGlossary: () => void;
}) {
  if (!metric) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/35"
      role="dialog"
      aria-modal="true"
      aria-labelledby="metric-drawer-title"
    >
      <div className="w-full max-w-md bg-white h-full border-l border-slate-200 flex flex-col justify-between overflow-y-auto">
        <div className="p-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-slate-200">
            <div>
              <p className="text-xs font-medium text-blue-800 mb-1">
                Metric Glossary · {metric.module}
              </p>
              <h2 id="metric-drawer-title" className="text-lg font-semibold text-slate-900">
                {metric.name}
              </h2>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors"
              aria-label="Close metric definition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="mt-5 space-y-5 text-sm">
            <div>
              <h3 className="text-xs font-semibold text-slate-500 mb-1.5">Definition</h3>
              <p className="text-slate-800 leading-relaxed">{metric.definition}</p>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-md p-3.5">
              <h3 className="text-xs font-semibold text-slate-500 mb-1">Approved Formula</h3>
              <p className="font-mono text-xs text-slate-900 break-words leading-relaxed">
                {metric.formula}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-4">
              <div>
                <span className="text-xs font-semibold text-slate-500 block">Numerator</span>
                <span className="text-slate-800">{metric.numerator}</span>
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-500 block">Denominator</span>
                <span className="text-slate-800">{metric.denominator}</span>
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-500 block">Unit</span>
                <span className="text-slate-800">{metric.unit}</span>
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-500 block">Exclusions</span>
                <span className="text-slate-800">{metric.exclusions}</span>
              </div>
              <div>
                <span className="text-xs font-semibold text-slate-500 block">Governance Caveats</span>
                <span className="text-amber-900 bg-amber-50/70 border border-amber-200 rounded px-2.5 py-1.5 block mt-1 text-xs leading-relaxed">
                  {metric.caveats}
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="p-5 border-t border-slate-200 bg-slate-50 flex items-center justify-between gap-3">
          <div className="text-xs text-slate-500">
            <span>{metric.version}</span>
            <span aria-hidden="true"> · </span>
            <span>{metric.signedOffBy}</span>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenFullGlossary();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-white border border-slate-300 text-slate-800 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
          >
            <BookOpen className="w-3.5 h-3.5" />
            Full Glossary
          </button>
        </div>
      </div>
    </div>
  );
}
