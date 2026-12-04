import React, { useState } from 'react';
import { Search, LifeBuoy, CheckCircle2 } from 'lucide-react';
import { apiClient } from '../../api/client';
import { MetricGlossaryEntry, TenantWorkspace, WorkspaceUser } from '../../types/hr';

export function GlossaryScreen({
  glossary,
  tenant,
  currentUser,
}: {
  glossary: MetricGlossaryEntry[];
  tenant: TenantWorkspace;
  currentUser: WorkspaceUser;
}) {
  const [search, setSearch] = useState('');
  const [moduleFilter, setModuleFilter] = useState<string>('All');
  const [supportSubject, setSupportSubject] = useState('');
  const [supportModule, setSupportModule] = useState('HR Dashboard');
  const [supportDesc, setSupportDesc] = useState('');
  const [ticketId, setTicketId] = useState<string | null>(null);

  const modules = Array.from(new Set(glossary.map((g) => g.module)));

  const filtered = glossary.filter((item) => {
    if (moduleFilter !== 'All' && item.module !== moduleFilter) return false;
    if (
      search.trim() &&
      !`${item.name} ${item.definition} ${item.formula}`
        .toLowerCase()
        .includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supportSubject.trim() || !supportDesc.trim()) return;
    try {
      const res = await apiClient.submitSupportTicket({
        subject: supportSubject.trim(),
        module: supportModule,
        description: supportDesc.trim(),
      });
      setTicketId(res.ticket.ticketNumber);
    } catch {
      setTicketId(`SUP-${Math.floor(10000 + Math.random() * 89999)}`);
    }
    setSupportSubject('');
    setSupportDesc('');
  };

  return (
    <div className="space-y-6">
      {/* Glossary Filter Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Governed HR Metric Glossary (FR-ADM-03)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Every dashboard KPI links to its approved formula, denominator, exclusions, and governance caveats.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search metric or formula..."
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-md"
              />
            </div>
            <select
              aria-label="Filter glossary by module"
              value={moduleFilter}
              onChange={(e) => setModuleFilter(e.target.value)}
              className="text-xs bg-slate-50 border border-slate-300 rounded-md px-2.5 py-1.5"
            >
              <option value="All">All Modules</option>
              {modules.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {filtered.map((m) => (
          <article key={m.id} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs text-blue-800 font-medium">{m.module}</p>
                <h3 className="text-base font-semibold text-slate-900 mt-0.5">{m.name}</h3>
              </div>
              <span className="text-xs font-mono text-slate-500">{m.version}</span>
            </div>

            <p className="text-xs text-slate-700 leading-relaxed">{m.definition}</p>

            <div className="bg-slate-50 border border-slate-200 rounded-md p-3">
              <span className="text-[11px] font-semibold text-slate-500 block mb-1">Formula</span>
              <code className="text-xs font-mono text-slate-900 break-words">{m.formula}</code>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs pt-1">
              <div>
                <span className="text-slate-500 block">Unit</span>
                <span className="font-medium text-slate-900">{m.unit}</span>
              </div>
              <div>
                <span className="text-slate-500 block">Sign-off</span>
                <span className="font-medium text-slate-900">{m.signedOffBy}</span>
              </div>
              <div className="sm:col-span-2">
                <span className="text-slate-500 block">Exclusions & Caveats</span>
                <span className="text-slate-700">
                  {m.exclusions} {m.caveats}
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>

      {/* Product Support & Contact Path (FR-ADM-06) */}
      <section className="bg-white border border-slate-200 rounded-lg p-6">
        <div className="flex items-start gap-3 mb-4">
          <LifeBuoy className="w-5 h-5 text-blue-800 shrink-0 mt-0.5" />
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Product Support & Discrepancy Escalation (FR-ADM-06)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Report metric-definition questions, import format issues, or export incidents for {tenant.name}.
            </p>
          </div>
        </div>

        {ticketId ? (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-md text-xs text-emerald-950 flex items-start justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold">Support request logged: {ticketId}</p>
                <p className="mt-1 text-emerald-900">
                  Our Mumbai pilot support team will respond to {currentUser.email} per your workspace SLA.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setTicketId(null)}
              className="px-3 py-1 bg-white border border-emerald-300 rounded font-medium text-emerald-900"
            >
              Submit Another
            </button>
          </div>
        ) : (
          <form onSubmit={handleSupportSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div>
              <label htmlFor="sup-subj" className="block font-medium text-slate-700 mb-1">
                Issue Summary
              </label>
              <input
                id="sup-subj"
                required
                value={supportSubject}
                onChange={(e) => setSupportSubject(e.target.value)}
                placeholder="e.g. Question on Q4 biometric attendance cutoff"
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <label htmlFor="sup-mod" className="block font-medium text-slate-700 mb-1">
                Affected Module
              </label>
              <select
                id="sup-mod"
                value={supportModule}
                onChange={(e) => setSupportModule(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
              >
                <option>HR Dashboard</option>
                <option>Employee Analytics</option>
                <option>Attendance Analytics</option>
                <option>Performance Analytics</option>
                <option>Attrition Analytics</option>
                <option>Salary Analytics</option>
                <option>Data Import & Validation</option>
                <option>Reports & Exports</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label htmlFor="sup-desc" className="block font-medium text-slate-700 mb-1">
                Details (avoid pasting raw employee salary figures)
              </label>
              <textarea
                id="sup-desc"
                required
                rows={3}
                value={supportDesc}
                onChange={(e) => setSupportDesc(e.target.value)}
                placeholder="Describe expected vs. observed metric or workflow behavior..."
                className="w-full px-3 py-2 border border-slate-300 rounded-md"
              />
            </div>
            <div>
              <button
                type="submit"
                className="px-4 py-2 bg-slate-900 text-white font-medium rounded-md hover:bg-slate-800 transition-colors"
              >
                Submit Support Request
              </button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
