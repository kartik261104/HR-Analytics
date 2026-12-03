import React from 'react';
import {
  AlertTriangle,
  DatabaseZap,
  Info,
  Lock,
  RefreshCw,
  WifiOff,
  FileSpreadsheet,
} from 'lucide-react';

export function LoadingSkeletonBlock({ rows = 4 }: { rows?: number }) {
  return (
    <div
      className="bg-white border border-slate-200 rounded-lg p-5 animate-pulse"
      role="status"
      aria-label="Loading analytics data"
    >
      <div className="h-4 w-44 bg-slate-200 rounded mb-3" />
      <div className="h-3 w-72 bg-slate-100 rounded mb-5" />
      <div className="space-y-3">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="h-9 bg-slate-100 rounded w-full" />
        ))}
      </div>
      <span className="sr-only">Loading content...</span>
    </div>
  );
}

export function KpiSkeletonStrip({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4" role="status" aria-label="Loading KPI summary">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white border border-slate-200 rounded-lg p-5 animate-pulse">
          <div className="h-3 w-28 bg-slate-200 rounded mb-3" />
          <div className="h-7 w-24 bg-slate-200 rounded mb-2" />
          <div className="h-3 w-40 bg-slate-100 rounded" />
        </div>
      ))}
    </div>
  );
}

export function EmptyStatePanel({
  title,
  description,
  primaryActionLabel,
  onPrimaryAction,
  secondaryActionLabel,
  onSecondaryAction,
}: {
  title: string;
  description: string;
  primaryActionLabel?: string;
  onPrimaryAction?: () => void;
  secondaryActionLabel?: string;
  onSecondaryAction?: () => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-8 sm:p-12 text-center max-w-2xl mx-auto my-6">
      <div className="mx-auto w-11 h-11 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 mb-4">
        <FileSpreadsheet className="w-5 h-5" />
      </div>
      <h3 className="text-lg font-semibold text-slate-900 mb-2">{title}</h3>
      <p className="text-sm text-slate-600 max-w-md mx-auto mb-6 leading-relaxed">{description}</p>
      <div className="flex flex-wrap items-center justify-center gap-3">
        {primaryActionLabel && onPrimaryAction && (
          <button
            type="button"
            onClick={onPrimaryAction}
            className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {primaryActionLabel}
          </button>
        )}
        {secondaryActionLabel && onSecondaryAction && (
          <button
            type="button"
            onClick={onSecondaryAction}
            className="px-4 py-2 text-sm font-medium bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700"
          >
            {secondaryActionLabel}
          </button>
        )}
      </div>
    </div>
  );
}

export function ErrorStateWidget({
  title,
  message,
  onRetry,
}: {
  title: string;
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div
      className="bg-white border border-red-200 rounded-lg p-6 flex flex-col justify-between gap-4"
      role="alert"
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-red-50 border border-red-200 flex items-center justify-center text-red-700 shrink-0">
          <AlertTriangle className="w-4 h-4" />
        </div>
        <div>
          <h4 className="text-sm font-semibold text-slate-900">{title}</h4>
          <p className="text-sm text-slate-600 mt-1">{message}</p>
          <p className="text-xs text-slate-500 mt-2">
            Missing or failed service data is never displayed as zero. Other unaffected dashboard modules remain available.
          </p>
        </div>
      </div>
      {onRetry && (
        <div>
          <button
            type="button"
            onClick={onRetry}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-white text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Retry widget request
          </button>
        </div>
      )}
    </div>
  );
}

export function UnauthorizedStatePanel({
  moduleName,
  reason,
  onReturnDashboard,
}: {
  moduleName: string;
  reason: string;
  onReturnDashboard: () => void;
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-lg p-8 sm:p-12 max-w-2xl mx-auto my-8">
      <div className="flex items-start gap-4">
        <div className="w-11 h-11 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700 shrink-0">
          <Lock className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-medium text-slate-500 mb-1">Authorization Required · Least-Privilege Policy</p>
          <h2 className="text-xl font-semibold text-slate-900 mb-2">Access to {moduleName} is restricted</h2>
          <p className="text-sm text-slate-600 leading-relaxed mb-5">{reason}</p>
          <p className="text-xs text-slate-500 mb-6">
            This access attempt has been recorded in the workspace audit log without exposing restricted figures or underlying records.
          </p>
          <button
            type="button"
            onClick={onReturnDashboard}
            className="px-4 py-2 text-sm font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
          >
            Return to HR Dashboard
          </button>
        </div>
      </div>
    </div>
  );
}

export function PartialDataNotice({
  title,
  details,
}: {
  title: string;
  details: string;
}) {
  return (
    <div
      className="bg-amber-50/70 border border-amber-200 rounded-lg px-4 py-3 flex items-start gap-3 text-sm"
      role="note"
    >
      <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
      <div className="text-slate-800">
        <span className="font-medium text-amber-950">{title}: </span>
        <span className="text-amber-900">{details}</span>
      </div>
    </div>
  );
}

export function OfflineBanner({ onReconnect }: { onReconnect: () => void }) {
  return (
    <div
      className="bg-slate-900 text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm"
      role="alert"
    >
      <div className="flex items-center gap-2.5">
        <WifiOff className="w-4 h-4 text-amber-400 shrink-0" />
        <span>
          Connection interrupted. Displaying last validated snapshot; new exports and dataset imports are paused until connectivity is restored.
        </span>
      </div>
      <button
        type="button"
        onClick={onReconnect}
        className="px-3 py-1.5 text-xs font-medium bg-white text-slate-900 rounded-md hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
      >
        Reconnect workspace
      </button>
    </div>
  );
}

export function StaleDataBanner({
  lastRefreshedAt,
  onGoToImport,
}: {
  lastRefreshedAt: string;
  onGoToImport?: () => void;
}) {
  return (
    <div
      className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-sm"
      role="status"
    >
      <div className="flex items-start gap-2.5">
        <DatabaseZap className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <span className="text-amber-950">
          <strong>Stale data warning:</strong> Source datasets were last refreshed on{' '}
          <span className="font-mono tabular-nums">{lastRefreshedAt}</span>, exceeding the 7-day freshness threshold. Do not assume real-time accuracy.
        </span>
      </div>
      {onGoToImport && (
        <button
          type="button"
          onClick={onGoToImport}
          className="px-3 py-1.5 text-xs font-medium bg-white text-amber-950 border border-amber-300 rounded-md hover:bg-amber-100/60 transition-colors whitespace-nowrap shrink-0"
        >
          Open Data Import
        </button>
      )}
    </div>
  );
}
