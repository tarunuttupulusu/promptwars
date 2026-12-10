import { useId, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { FoundryCloverLogo } from '../illustrations/CloudMeadowArt';

export function FloatingPillNav() {
  const { me, demoModeEnabled, activeMembership } = useAuth();
  const { pathname } = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const mobileMenuId = useId();

  const isStaff = activeMembership?.role === 'staff' || activeMembership?.role === 'admin';
  const isAdmin = activeMembership?.role === 'admin';
  const guestStartPath = demoModeEnabled ? '/auth?demo=guided' : '/auth';
  const startPath = me ? '/board' : guestStartPath;

  const navItems = [
    { label: 'Home', to: '/' },
    { label: 'Discovery', to: '/board' },
    { label: 'Report', to: '/report/new' },
    { label: 'Matches', to: '/reports' },
    { label: 'Staff Desk', to: '/staff', show: !me || isStaff },
    { label: 'Admin', to: '/admin', show: isAdmin },
  ].filter((item) => item.show !== false);

  return (
    <header className="sticky top-3.5 z-40 mx-auto w-full max-w-6xl px-3 sm:px-6">
      <nav
        aria-label="Primary navigation"
        className="cloud-pill-nav flex items-center justify-between gap-3 rounded-full px-4 py-2 sm:px-5"
      >
        {/* Left brand mark */}
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex shrink-0 items-center gap-2.5 rounded-full py-0.5 focus-visible:outline-2"
        >
          <FoundryCloverLogo className="h-7 w-7" />
          <span className="text-[15px] font-extrabold tracking-tight text-[#111827]">
            Foundry
          </span>
        </Link>

        {/* Center desktop links */}
        <div className="hidden items-center gap-1 lg:flex">
          {navItems.map((item) => {
            const active = pathname === item.to;
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`rounded-full px-3.5 py-1.5 text-[13px] transition ${
                  active
                    ? 'font-bold text-[#111827]'
                    : 'font-medium text-[#6B7280] hover:bg-slate-100/80 hover:text-[#111827]'
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </div>

        {/* Right actions */}
        <div className="hidden items-center gap-2 lg:flex">
          {demoModeEnabled && (
            <span className="rounded-full bg-[#EBF5FF] px-2.5 py-1 text-[11px] font-semibold text-[#1E40AF]">
              Demo Mode
            </span>
          )}
          <Link
            to={me ? '/auth?account=1' : '/auth'}
            className="inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-semibold text-[#374151] transition hover:bg-slate-100 hover:text-[#111827]"
          >
            {me && (
              <span
                className="flex h-6 w-6 items-center justify-center rounded-full bg-[#DBEAFE] text-[11px] font-extrabold text-[#1E3A8A]"
                aria-hidden="true"
              >
                {me.display_name.slice(0, 1).toUpperCase()}
              </span>
            )}
            <span>{me ? me.display_name : 'Login'}</span>
          </Link>
          <Link
            to={startPath}
            className="cta-pill-dark px-5 py-2 text-[13px] font-semibold"
          >
            {me ? 'Open Board' : 'Get started'}
          </Link>
        </div>

        {/* Compact navigation on mobile and tablet */}
        <div className="flex items-center gap-2 lg:hidden">
          {demoModeEnabled && (
            <span className="rounded-full bg-[#E8F4FF] px-2.5 py-1 text-[10px] font-semibold text-[#1E40AF]">
              Demo
            </span>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            aria-controls={mobileMenuId}
            className="-my-1 inline-flex h-11 w-11 items-center justify-center rounded-full text-[#111827] hover:bg-slate-100"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </nav>

      <nav
        id={mobileMenuId}
        aria-label="Compact navigation"
        className="cloud-card mt-2 p-4 lg:hidden"
        hidden={!mobileOpen}
      >
        <div className="flex flex-col gap-1">
          {navItems.map((item) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              aria-current={pathname === item.to ? 'page' : undefined}
              className="rounded-2xl px-3.5 py-2.5 text-sm font-semibold text-[#111827] hover:bg-[#F5FAFF]"
            >
              {item.label}
            </Link>
          ))}
        </div>
        <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3">
          <Link
            to="/auth"
            onClick={() => setMobileOpen(false)}
            className="rounded-full border border-slate-200 px-4 py-2 text-center text-sm font-semibold text-[#111827]"
          >
            {me?.display_name ?? (demoModeEnabled ? 'Login / Demo Switcher' : 'Login')}
          </Link>
          <Link
            to={startPath}
            onClick={() => setMobileOpen(false)}
            className="cta-pill-dark px-4 py-2.5 text-center text-sm font-semibold"
          >
            Get started
          </Link>
        </div>
      </nav>
    </header>
  );
}
