import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { foundryApi } from '../lib/api';
import { DEMO_PERSONAS, resetDemoStore } from '../lib/demoStore';
import { FloatingPillNav } from '../components/layout/FloatingPillNav';

type AuthTab = 'signin' | 'signup' | 'reset';

export function AuthPage() {
  const {
    me,
    activeMembership,
    demoModeEnabled,
    supabaseConfigured,
    connectionMode,
    switchDemoPersona,
    signInWithSupabase,
    signUpWithSupabase,
    resetPasswordWithSupabase,
    signOut,
    refreshMe,
  } = useAuth();

  const navigate = useNavigate();
  const [tab, setTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleRequestMembership = async () => {
    setBusy(true);
    setError(null);
    try {
      const targetCampusId = me?.campuses?.[0]?.id ?? 'campus-a';
      await foundryApi.requestMembership(targetCampusId);
      await refreshMe();
      setMessage('Campus membership request submitted (pending admin approval).');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to request campus membership.');
    } finally {
      setBusy(false);
    }
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      if (tab === 'signin') {
        await signInWithSupabase(email, password);
        navigate('/board');
      } else if (tab === 'signup') {
        const msg = await signUpWithSupabase(email, password, displayName);
        setMessage(msg);
      } else {
        const msg = await resetPasswordWithSupabase(email);
        setMessage(msg);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleSwitchPersona = async (token: string) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await switchDemoPersona(token);
      navigate('/board');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to switch demo persona.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetDemoData = () => {
    resetDemoStore();
    setMessage('Offline browser demo data reset to initial fictional campus seed.');
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#BBE1FF] via-[#F2F8FF] to-[#FFFFFF] pb-16 pt-4">
      <FloatingPillNav />

      <main className="mx-auto mt-8 max-w-5xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left: Standard Supabase Auth & Membership Status */}
          <section className="cloud-card p-6 sm:p-8">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F4FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                <KeyRound className="h-3.5 w-3.5" />
                Campus Account
              </span>
              {me && (
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Signed in: {me.display_name}
                </span>
              )}
            </div>

            <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-[#111827]">
              Sign in to Foundry
            </h1>
            <p className="mt-1.5 text-sm text-[#4B5563]">
              Campus membership is verified server-side. Verified email alone does not grant board
              access until a campus admin approves membership.
            </p>

            {/* Current membership summary if signed in */}
            {me && (
              <div className="mt-5 rounded-2xl border border-slate-200 bg-[#F8FBFF] p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#4B5563]">
                    Active Session &amp; Membership
                  </p>
                  <button
                    type="button"
                    onClick={signOut}
                    className="text-xs font-semibold text-rose-700 hover:underline"
                  >
                    Sign out
                  </button>
                </div>
                <p className="mt-2 text-sm font-bold text-[#111827]">
                  {me.display_name} ({me.email || me.user_id})
                </p>
                {me.memberships.map((m) => (
                  <div
                    key={m.id}
                    className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white px-3 py-2 text-xs"
                  >
                    <span className="font-semibold text-[#111827]">{m.campus_name}</span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-semibold capitalize ${
                        m.state === 'active'
                          ? 'bg-emerald-100 text-emerald-800'
                          : m.state === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {m.role} · {m.state}
                    </span>
                  </div>
                ))}
                {me.memberships.length === 0 && (
                  <div className="mt-3 rounded-xl bg-amber-50 p-3 text-xs text-amber-950">
                    <p>No campus membership on file yet. Request student access for NIAT × CDU Hyderabad.</p>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={handleRequestMembership}
                      className="mt-2 rounded-full bg-[#111827] px-4 py-1.5 text-xs font-semibold text-white"
                    >
                      Request Campus Membership
                    </button>
                  </div>
                )}
                {activeMembership ? (
                  <Link
                    to="/board"
                    className="mt-3 inline-flex rounded-full bg-[#111827] px-4 py-2 text-xs font-semibold text-white"
                  >
                    Go to Discovery Board →
                  </Link>
                ) : (
                  <p className="mt-3 text-xs font-medium text-amber-800">
                    Your campus membership is pending or revoked. Discovery board and reporting are
                    locked.
                  </p>
                )}
              </div>
            )}

            {/* Auth mode tabs */}
            <div className="mt-6 flex gap-2 rounded-full bg-slate-100 p-1">
              {(
                [
                  ['signin', 'Sign In'],
                  ['signup', 'Sign Up'],
                  ['reset', 'Reset Password'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setTab(key);
                    setError(null);
                    setMessage(null);
                  }}
                  className={`flex-1 rounded-full py-2 text-xs font-semibold transition ${
                    tab === key
                      ? 'bg-white text-[#111827] shadow-sm'
                      : 'text-[#4B5563] hover:text-[#111827]'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {!supabaseConfigured && (
              <div className="mt-4 flex items-start gap-2.5 rounded-2xl border border-sky-200 bg-sky-50 p-3.5 text-xs text-sky-900">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <div>
                  <p className="font-semibold">Live Supabase Auth not configured in .env</p>
                  <p className="mt-0.5 text-sky-800">
                    Set <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_PUBLISHABLE_KEY</code>{' '}
                    for live email/password accounts, or use the labelled Demo Mode switcher.
                  </p>
                </div>
              </div>
            )}

            <form onSubmit={handleAuthSubmit} className="mt-5 space-y-4">
              {tab === 'signup' && (
                <div>
                  <label htmlFor="auth-name" className="block text-xs font-semibold text-[#374151]">
                    Display name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Aanya Rao"
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm text-[#111827]"
                  />
                </div>
              )}

              <div>
                <label htmlFor="auth-email" className="block text-xs font-semibold text-[#374151]">
                  Campus email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="student@campus.edu"
                  className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm text-[#111827]"
                />
              </div>

              {tab !== 'reset' && (
                <div>
                  <label htmlFor="auth-password" className="block text-xs font-semibold text-[#374151]">
                    Password
                  </label>
                  <input
                    id="auth-password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="mt-1.5 w-full rounded-2xl border border-slate-200 px-4 py-2.5 text-sm text-[#111827]"
                  />
                </div>
              )}

              {error && (
                <div role="alert" className="rounded-2xl bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                  {error}
                </div>
              )}
              {message && (
                <div role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                  {message}
                </div>
              )}

              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-full bg-[#111827] py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
              >
                {tab === 'signin'
                  ? 'Sign In'
                  : tab === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
              </button>
            </form>
          </section>

          {/* Right: Honest Demo Mode Persona Switcher */}
          <section className="cloud-card p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#92400E]">
                <Sparkles className="h-3.5 w-3.5" />
                Honest Demo Mode
              </span>
              <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-[#4B5563]">
                {connectionMode === 'live_api' ? 'Live Local API' : 'Offline Browser Demo Fallback'}
              </span>
            </div>

            <h2 className="mt-4 text-xl font-extrabold text-[#111827]">
              Fictional Campus Persona Switcher
            </h2>
            <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">
              Demo personas use fictional seed data and deterministic baseline matching. If the
              FastAPI backend is running, requests go to <code>/api/v1</code>; otherwise the app
              clearly operates in Offline Browser Demo Fallback mode. Demo tokens never authorize
              production APIs.
            </p>

            {demoModeEnabled ? (
              <>
                <div className="mt-5 space-y-2.5">
                  {DEMO_PERSONAS.map((persona) => {
                    const isCurrent = me?.demo_slug === persona.slug;
                    return (
                      <button
                        key={persona.slug}
                        type="button"
                        disabled={busy}
                        onClick={() => handleSwitchPersona(persona.token)}
                        className={`flex w-full items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                          isCurrent
                            ? 'border-[#111827] bg-[#F5FAFF] shadow-sm'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <p className="truncate text-sm font-bold text-[#111827]">
                              {persona.label}
                            </p>
                            {isCurrent && (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                            )}
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[#4B5563]">
                            {persona.subtitle}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#111827] px-3 py-1.5 text-xs font-semibold text-white">
                          Use
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                    <UserCheck className="h-4 w-4 text-[#3B82F6]" />
                    <span>Test cross-campus (Cara) &amp; pending (Pat) gates</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleResetDemoData}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 px-3.5 py-1.5 text-xs font-semibold text-[#374151] hover:bg-slate-50"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    Reset Demo Data
                  </button>
                </div>
              </>
            ) : (
              <div className="mt-6 flex items-start gap-3 rounded-2xl bg-slate-100 p-4 text-xs text-[#374151]">
                <ShieldAlert className="h-5 w-5 shrink-0 text-slate-600" />
                <p>Demo Mode is disabled because <code>VITE_DEMO_MODE=false</code>.</p>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}
