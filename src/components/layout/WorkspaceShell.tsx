import React, { useState } from 'react';
import {
  LayoutDashboard,
  Users,
  CalendarCheck2,
  Award,
  TrendingDown,
  IndianRupee,
  FileText,
  UploadCloud,
  Shield,
  BookOpen,
  Settings,
  CheckSquare,
  Menu,
  X,
  LogOut,
  Lock,
  Clock,
  ChevronDown,
  AlertCircle,
} from 'lucide-react';
import {
  ScreenId,
  ScreenSimulationMode,
  TenantWorkspace,
  WorkspaceUser,
} from '../../types/hr';
import { OfflineBanner } from '../ui/StateViews';

interface NavItem {
  id: ScreenId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'analytics' | 'operations';
  isLocked?: boolean;
}

export function WorkspaceShell({
  activeScreen,
  onNavigate,
  currentUser,
  currentTenant,
  allUsers,
  allTenants,
  onSwitchUser,
  onSwitchTenantAttempt,
  onSignOut,
  onSimulateSessionExpiry,
  simulationMode,
  onChangeSimulationMode,
  tenantBlockBanner,
  onDismissTenantBlock,
  children,
}: {
  activeScreen: ScreenId;
  onNavigate: (screen: ScreenId) => void;
  currentUser: WorkspaceUser;
  currentTenant: TenantWorkspace;
  allUsers: WorkspaceUser[];
  allTenants: TenantWorkspace[];
  onSwitchUser: (user: WorkspaceUser) => void;
  onSwitchTenantAttempt: (targetTenantId: string) => void;
  onSignOut: () => void;
  onSimulateSessionExpiry: () => void;
  simulationMode: ScreenSimulationMode;
  onChangeSimulationMode: (mode: ScreenSimulationMode) => void;
  tenantBlockBanner: string | null;
  onDismissTenantBlock: () => void;
  children: React.ReactNode;
}) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);

  const navItems: NavItem[] = [
    { id: 'dashboard', label: 'HR Dashboard', icon: LayoutDashboard, group: 'analytics' },
    { id: 'employees', label: 'Employee Analytics', icon: Users, group: 'analytics' },
    { id: 'attendance', label: 'Attendance Analytics', icon: CalendarCheck2, group: 'analytics' },
    { id: 'performance', label: 'Performance Analytics', icon: Award, group: 'analytics' },
    { id: 'attrition', label: 'Attrition Analytics', icon: TrendingDown, group: 'analytics' },
    {
      id: 'salary',
      label: 'Salary Analytics',
      icon: IndianRupee,
      group: 'analytics',
      isLocked: !currentUser.hasSalaryPermission,
    },
    { id: 'reports', label: 'Reports & Exports', icon: FileText, group: 'operations' },
    {
      id: 'import',
      label: 'Data Import',
      icon: UploadCloud,
      group: 'operations',
      isLocked: !currentUser.canImportData,
    },
    {
      id: 'admin',
      label: 'User & Role Admin',
      icon: Shield,
      group: 'operations',
      isLocked: !currentUser.canManageWorkspace,
    },
    { id: 'glossary', label: 'Metric Glossary & Help', icon: BookOpen, group: 'operations' },
    { id: 'setup', label: 'Workspace Setup', icon: CheckSquare, group: 'operations' },
    { id: 'settings', label: 'Workspace & Plan', icon: Settings, group: 'operations' },
  ];

  const activeNav = navItems.find((n) => n.id === activeScreen) ?? navItems[0];

  const handleSelectNav = (id: ScreenId) => {
    onNavigate(id);
    setMobileMenuOpen(false);
  };

  const SidebarContent = () => (
    <div className="flex flex-col h-full bg-white border-r border-slate-200 w-64">
      <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-7 h-7 rounded-md bg-slate-900 text-white flex items-center justify-center font-semibold text-sm shrink-0">
            M
          </div>
          <span className="font-semibold text-slate-900 text-sm tracking-tight truncate">
            Meridian HR
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="lg:hidden p-2 text-slate-500 hover:text-slate-900 rounded-md"
          aria-label="Close navigation menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Tenant Context Box */}
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50/70">
        <p className="text-xs font-semibold text-slate-900 truncate">{currentTenant.name}</p>
        <p className="text-xs text-slate-500 mt-0.5 truncate">
          {currentTenant.city} · {currentTenant.currency}
        </p>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6" aria-label="Workspace modules">
        <div>
          <p className="px-2.5 text-xs font-medium text-slate-400 mb-2">Analytics Modules</p>
          <div className="space-y-0.5">
            {navItems
              .filter((i) => i.group === 'analytics')
              .map((item) => {
                const Icon = item.icon;
                const active = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-sm transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white font-medium'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.isLocked && (
                      <Lock
                        className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-slate-300' : 'text-slate-400'}`}
                        aria-label="Permission restricted"
                      />
                    )}
                  </button>
                );
              })}
          </div>
        </div>

        <div>
          <p className="px-2.5 text-xs font-medium text-slate-400 mb-2">Governance & Workspace</p>
          <div className="space-y-0.5">
            {navItems
              .filter((i) => i.group === 'operations')
              .map((item) => {
                const Icon = item.icon;
                const active = activeScreen === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.id)}
                    className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-sm transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-slate-900 text-white font-medium'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-white' : 'text-slate-500'}`} />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.isLocked && (
                      <Lock
                        className={`w-3.5 h-3.5 shrink-0 ${active ? 'text-slate-300' : 'text-slate-400'}`}
                        aria-label="Permission restricted"
                      />
                    )}
                  </button>
                );
              })}
          </div>
        </div>
      </nav>

      {/* Bottom Persona & Sign Out */}
      <div className="p-3 border-t border-slate-200 bg-slate-50/60">
        <div className="px-2 py-1.5">
          <p className="text-xs font-semibold text-slate-900 truncate">{currentUser.name}</p>
          <p className="text-xs text-slate-500 truncate">
            {currentUser.role}
            {currentUser.departmentScope ? ` · ${currentUser.departmentScope}` : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="mt-2 w-full flex items-center gap-2 px-2.5 py-2 text-xs font-medium text-slate-700 hover:text-red-700 hover:bg-red-50 rounded-md transition-colors"
        >
          <LogOut className="w-3.5 h-3.5" />
          Sign out securely
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Persistent Sidebar */}
      <aside className="hidden lg:block shrink-0 sticky top-0 h-screen">
        <SidebarContent />
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">
            <SidebarContent />
          </div>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 flex flex-col min-w-0">
        {simulationMode === 'offline' && (
          <OfflineBanner onReconnect={() => onChangeSimulationMode('normal')} />
        )}

        {/* Top Bar Contract: 3 clean zones (Breadcrumb — Nav/Context — Primary Action) */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200 px-4 sm:px-6 py-3">
          <div className="flex items-center justify-between gap-4">
            {/* Zone 1: Menu toggle (mobile) + Breadcrumb */}
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 -ml-2 text-slate-700 hover:bg-slate-100 rounded-md min-w-[44px] min-h-[44px] flex items-center justify-center"
                aria-label="Open workspace navigation"
              >
                <Menu className="w-5 h-5" />
              </button>
              <div className="flex items-center gap-2 text-sm min-w-0">
                <span className="text-slate-500 hidden sm:inline truncate max-w-[200px]">
                  {currentTenant.name}
                </span>
                <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                  /
                </span>
                <h1 className="font-semibold text-slate-900 truncate whitespace-nowrap">
                  {activeNav.label}
                </h1>
              </div>
            </div>

            {/* Zone 2 & 3: Screen State Previewer + Persona Switcher + Primary Action */}
            <div className="flex items-center gap-3 shrink-0">
              {/* Screen State Simulator (allows verifying all PRD 13.3 states) */}
              <div className="hidden md:flex items-center gap-1.5">
                <label htmlFor="state-sim-select" className="text-xs text-slate-500 whitespace-nowrap">
                  View State
                </label>
                <select
                  id="state-sim-select"
                  value={simulationMode}
                  onChange={(e) => onChangeSimulationMode(e.target.value as ScreenSimulationMode)}
                  className="text-xs font-medium text-slate-800 bg-slate-50 border border-slate-300 rounded-md px-2 py-1.5"
                >
                  <option value="normal">Live / Populated</option>
                  <option value="loading">Loading Skeleton</option>
                  <option value="empty">Empty / No Data</option>
                  <option value="partial-error">Widget Error Isolation</option>
                  <option value="stale">Stale Data Warning</option>
                  <option value="offline">Offline / Interrupted</option>
                </select>
              </div>

              {/* Persona / Session Switcher Menu */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
                >
                  <span className="truncate max-w-[120px] sm:max-w-none">{currentUser.role}</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-500" />
                </button>

                {userMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setUserMenuOpen(false)}
                      aria-hidden="true"
                    />
                    <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-lg shadow-lg z-40 p-2 text-xs">
                      <div className="px-2.5 py-2 border-b border-slate-100">
                        <p className="font-semibold text-slate-900">{currentUser.name}</p>
                        <p className="text-slate-500 mt-0.5">{currentUser.email}</p>
                      </div>

                      <div className="py-1.5 border-b border-slate-100">
                        <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                          Switch Persona (Same Tenant)
                        </p>
                        {allUsers
                          .filter((u) => u.tenantId === currentTenant.id && u.status === 'Active')
                          .map((u) => (
                            <button
                              key={u.id}
                              type="button"
                              onClick={() => {
                                onSwitchUser(u);
                                setUserMenuOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-1.5 rounded flex items-center justify-between ${
                                u.id === currentUser.id
                                  ? 'bg-slate-100 text-slate-900 font-semibold'
                                  : 'text-slate-700 hover:bg-slate-50'
                              }`}
                            >
                              <span>{u.role}</span>
                              <span className="text-slate-400">{u.name.split(' ')[0]}</span>
                            </button>
                          ))}
                      </div>

                      <div className="py-1.5 border-b border-slate-100">
                        <p className="px-2.5 py-1 text-[11px] font-semibold text-slate-400">
                          Test Tenant Isolation (FR-ORG-01)
                        </p>
                        {allTenants
                          .filter((t) => t.id !== currentTenant.id)
                          .map((otherTenant) => (
                            <button
                              key={otherTenant.id}
                              type="button"
                              onClick={() => {
                                onSwitchTenantAttempt(otherTenant.id);
                                setUserMenuOpen(false);
                              }}
                              className="w-full text-left px-2.5 py-1.5 rounded text-amber-800 hover:bg-amber-50"
                            >
                              Request {otherTenant.name} data
                            </button>
                          ))}
                      </div>

                      <div className="pt-1.5 space-y-1">
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            onSimulateSessionExpiry();
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded text-slate-700 hover:bg-slate-50 flex items-center gap-2"
                        >
                          <Clock className="w-3.5 h-3.5 text-slate-500" />
                          Simulate inactive session expiry
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setUserMenuOpen(false);
                            onSignOut();
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded text-red-700 hover:bg-red-50 flex items-center gap-2"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          Sign out
                        </button>
                      </div>
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleSelectNav('reports')}
                className="px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-md hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 min-h-[36px]"
              >
                Export Report
              </button>
            </div>
          </div>
        </header>

        {/* Cross-Tenant Isolation Rejection Alert */}
        {tenantBlockBanner && (
          <div className="mx-4 sm:mx-6 mt-4 bg-red-50 border border-red-200 rounded-lg px-4 py-3 flex items-start justify-between gap-3 text-xs text-red-900">
            <div className="flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-700 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold">Tenant Isolation Enforcement (FR-ORG-01): </span>
                <span>{tenantBlockBanner}</span>
              </div>
            </div>
            <button
              type="button"
              onClick={onDismissTenantBlock}
              className="text-red-700 hover:text-red-900 font-medium whitespace-nowrap"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Subscription Grace/Expired Non-Destructive Warning (Section 10) */}
        {currentTenant.subscriptionStatus !== 'Active' && (
          <div className="mx-4 sm:mx-6 mt-4 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-amber-950">
            <span>
              <strong>Subscription status: {currentTenant.subscriptionStatus}.</strong>{' '}
              {currentTenant.subscriptionStatus === 'Grace Period'
                ? 'Scheduled exports are in grace period; historical customer data remains preserved.'
                : 'Paid export and new dataset publication features are gated until entitlement renewal. Customer data is retained safely.'}
            </span>
            <button
              type="button"
              onClick={() => handleSelectNav('settings')}
              className="px-3 py-1 bg-white border border-amber-300 rounded font-medium text-amber-950 hover:bg-amber-100/50 whitespace-nowrap"
            >
              Review Plan
            </button>
          </div>
        )}

        {/* Viewport Body */}
        <main className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto">{children}</main>
      </div>
    </div>
  );
}
