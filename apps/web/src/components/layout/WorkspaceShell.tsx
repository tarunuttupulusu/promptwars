import React, { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  Bell,
  ClipboardList,
  Compass,
  FilePlus2,
  KeyRound,
  LogOut,
  Menu,
  Shield,
  Sparkles,
  UserCheck,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { FoundryCloverLogo } from '../illustrations/CloudMeadowArt';

interface WorkspaceShellProps {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}

export function WorkspaceShell({ title, subtitle, children }: WorkspaceShellProps) {
  const { me, activeMembership, connectionMode, demoModeEnabled, signOut } = useAuth();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const isStaff = activeMembership?.role === 'staff' || activeMembership?.role === 'admin';
  const isAdmin = activeMembership?.role === 'admin';

  const navItems = [
    { to: '/board', label: 'Discovery Board', icon: Compass, show: true },
    { to: '/report/new', label: 'Report Item', icon: FilePlus2, show: true },
    { to: '/reports', label: 'My Reports', icon: ClipboardList, show: true },
    { to: '/claims', label: 'My Claims & Code', icon: KeyRound, show: true },
    { to: '/inbox', label: 'Inbox', icon: Bell, show: true },
    { to: '/staff', label: 'Staff Desk', icon: Shield, show: isStaff },
    { to: '/admin', label: 'Campus Admin', icon: UserCheck, show: isAdmin },
  ].filter((item) => item.show);

  const handleSignOut = async () => {
    await signOut();
    navigate('/auth');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#EAF5FF] via-[#F6FAFF] to-[#FFFFFF] pb-20 lg:pb-8">
      <a
        href="#workspace-main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-[#111827] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white"
      >
        Skip to main content
      </a>

      {/* Top floating pill bar */}
      <div className="sticky top-0 z-30 border-b border-white/70 bg-white/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-2.5 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label={mobileMenuOpen ? 'Close workspace menu' : 'Open workspace menu'}
              className="rounded-full p-2 text-[#111827] hover:bg-slate-100 lg:hidden"
            >
              {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
            <Link to="/" className="flex shrink-0 items-center gap-2">
              <FoundryCloverLogo className="h-7 w-7" />
              <span className="text-base font-extrabold tracking-tight text-[#111827]">Foundry</span>
            </Link>
            {activeMembership && (
              <span className="hidden truncate rounded-full bg-[#F1F5F9] px-3 py-1 text-xs font-medium text-[#475569] sm:inline-block">
                {activeMembership.campus_name}
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {/* Honest Backend / Demo Mode indicator */}
            <span
              data-testid="connection-mode-badge"
              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                connectionMode === 'live_api'
                  ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                  : 'bg-sky-50 text-sky-900 border border-sky-200'
              }`}
            >
              <Sparkles className="h-3 w-3 shrink-0" />
              <span className="hidden sm:inline">
                {connectionMode === 'live_api'
                  ? demoModeEnabled
                    ? 'Connected API'
                    : 'Supabase Live'
                  : 'Offline browser demo'}
              </span>
              <span className="sm:hidden">
                {connectionMode === 'live_api' ? (demoModeEnabled ? 'API' : 'Live') : 'Demo'}
              </span>
            </span>

            <Link
              to={me ? '/auth?account=1' : '/auth'}
              className="max-w-[140px] truncate rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#111827] hover:bg-slate-50"
            >
              {me ? `${me.display_name}` : 'Sign in'}
            </Link>
          </div>
        </div>
      </div>

      {/* Mobile slide-down drawer */}
      {mobileMenuOpen && (
        <div className="border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <nav aria-label="Mobile workspace navigation" className="grid grid-cols-2 gap-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center gap-2 rounded-2xl px-3 py-2 text-xs font-semibold transition ${
                      isActive
                        ? 'bg-[#111827] text-white'
                        : 'bg-slate-50 text-[#374151] hover:bg-slate-100'
                    }`
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </NavLink>
              );
            })}
          </nav>
          {me && (
            <button
              type="button"
              onClick={handleSignOut}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-full border border-slate-200 py-2 text-xs font-semibold text-rose-700"
            >
              <LogOut className="h-4 w-4" />
              Sign out &amp; clear private state
            </button>
          )}
        </div>
      )}

      <div className="mx-auto flex max-w-7xl gap-6 px-3 pt-6 sm:px-6">
        {/* Desktop Sidebar */}
        <aside className="hidden w-64 shrink-0 lg:block">
          <div className="cloud-card sticky top-20 p-4">
            {me && (
              <div className="mb-4 rounded-2xl bg-[#F5FAFF] p-3.5">
                <p className="truncate text-sm font-bold text-[#111827]">{me.display_name}</p>
                <p className="mt-0.5 truncate text-xs text-[#4B5563]">
                  {activeMembership
                    ? `${activeMembership.role.toUpperCase()} · ${activeMembership.campus_name}`
                    : 'Membership pending / inactive'}
                </p>
                {me.is_demo && (
                  <Link
                    to="/auth"
                    className="mt-2 inline-block text-[11px] font-semibold text-[#1D4ED8] hover:underline"
                  >
                    Switch demo persona →
                  </Link>
                )}
              </div>
            )}

            <nav aria-label="Workspace sidebar" className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    className={({ isActive }) =>
                      `flex items-center gap-3 rounded-2xl px-3.5 py-2.5 text-sm font-semibold transition ${
                        isActive
                          ? 'bg-[#111827] text-white shadow-sm'
                          : 'text-[#4B5563] hover:bg-[#F5FAFF] hover:text-[#111827]'
                      }`
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </NavLink>
                );
              })}
            </nav>

            {me && (
              <div className="mt-5 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="flex w-full items-center gap-2.5 rounded-2xl px-3.5 py-2 text-xs font-semibold text-[#4B5563] transition hover:bg-rose-50 hover:text-rose-700"
                >
                  <LogOut className="h-4 w-4" />
                  Sign out
                </button>
              </div>
            )}
          </div>
        </aside>

        {/* Main Content */}
        <main id="workspace-main" className="min-w-0 flex-1">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-x-5 gap-y-3">
            <div className="min-w-0">
              <h1 className="text-2xl font-extrabold tracking-tight text-[#111827] sm:text-3xl">
                {title}
              </h1>
              {subtitle && <p className="mt-1.5 text-sm text-[#4B5563]">{subtitle}</p>}
            </div>
            {demoModeEnabled && me?.is_demo && (
              <Link
                to="/auth?demo=guided"
                className="inline-flex min-h-9 items-center rounded-full border border-[#C9DFF0] bg-white px-3.5 text-xs font-bold text-[#174879] transition hover:bg-[#EAF5FF]"
              >
                Demo guide
              </Link>
            )}
          </div>
          {children}
        </main>
      </div>

      {/* Compact Mobile Bottom Nav (360px friendly, zero overflow) */}
      <nav
        aria-label="Mobile quick navigation"
        className="fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-200/80 bg-white/95 px-1 py-1.5 backdrop-blur-md lg:hidden"
      >
        {[
          { to: '/board', label: 'Board', icon: Compass },
          { to: '/report/new', label: 'Report', icon: FilePlus2 },
          { to: '/reports', label: 'Matches', icon: ClipboardList },
          { to: '/claims', label: 'Claims', icon: KeyRound },
          ...(isStaff ? [{ to: '/staff', label: 'Staff', icon: Shield }] : [{ to: '/inbox', label: 'Inbox', icon: Bell }]),
        ].map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex min-w-0 flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-semibold ${
                  isActive ? 'text-[#111827]' : 'text-[#6B7280]'
                }`
              }
            >
              <Icon className="h-4 w-4" />
              <span className="truncate">{item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}
