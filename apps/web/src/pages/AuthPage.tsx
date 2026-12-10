import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  Lock,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { foundryApi } from '../lib/api';
import { DEMO_PERSONAS, resetDemoStore } from '../lib/demoStore';
import { FloatingPillNav } from '../components/layout/FloatingPillNav';
import { SkyCloudsBackdrop } from '../components/illustrations/CloudMeadowArt';

type AuthTab = 'signin' | 'signup' | 'reset';

function GoogleLogo({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
      <path
        fill="#4285F4"
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
      />
      <path
        fill="#34A853"
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
      />
      <path
        fill="#FBBC05"
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
      />
      <path
        fill="#EA4335"
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
      />
    </svg>
  );
}

export function AuthPage() {
  const {
    me,
    activeMembership,
    loading: authLoading,
    error: authError,
    demoModeEnabled,
    supabaseConfigured,
    googleOAuthEnabled,
    oauthJustCompleted,
    connectionMode,
    switchDemoPersona,
    signInWithGoogle,
    signInWithSupabase,
    signUpWithSupabase,
    resetPasswordWithSupabase,
    signOut,
    refreshMe,
  } = useAuth();

  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const guidedDemo = demoModeEnabled && searchParams.get('demo') === 'guided';
  const showAccountView = searchParams.get('account') === '1';
  const AccountHeading = guidedDemo ? 'h2' : 'h1';
  const [tab, setTab] = useState<AuthTab>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const displayError = error || authError;

  useEffect(() => {
    if (!guidedDemo && !showAccountView && oauthJustCompleted && me && activeMembership) {
      navigate('/board', { replace: true });
    }
  }, [guidedDemo, showAccountView, oauthJustCompleted, me, activeMembership, navigate]);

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

  const handleGoogleSignIn = async () => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Google sign-in could not be initiated. Ensure Google provider is enabled in Supabase Auth.',
      );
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

  const handleSwitchPersona = async (token: string, destination = '/board') => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      await switchDemoPersona(token);
      navigate(destination);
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
    <div className="bg-sky-hero relative min-h-screen overflow-hidden pb-16 pt-3">
      <SkyCloudsBackdrop />
      <FloatingPillNav />

      <main className="relative z-10 mx-auto mt-8 max-w-5xl px-4 sm:px-6">
        {guidedDemo && (
          <section
            aria-labelledby="guided-demo-heading"
            className="cloud-card mb-6 grid overflow-hidden lg:grid-cols-[1.15fr_0.85fr]"
          >
            <div className="p-6 sm:p-9">
              <h1
                id="guided-demo-heading"
                className="max-w-md text-balance text-3xl font-extrabold leading-[1.08] tracking-[-0.035em] text-[#111827] sm:text-5xl"
              >
                Recover the missing headphones
              </h1>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-[#374151] sm:text-base">
                Alice lost her headphones near the library. Start with her sample report, open the
                match Foundry suggests, and submit a private claim for staff to review.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => handleSwitchPersona('demo-alice', '/report/new?example=headphones')}
                className="cta-pill-dark mt-6 inline-flex min-h-11 items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold disabled:opacity-50"
              >
                Start sample report <ArrowRight aria-hidden="true" className="h-4 w-4" />
              </button>
              <p className="mt-3 text-xs text-[#475569]">Fictional campus case. Use sample details only.</p>
              {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
            </div>
            <div className="bg-[#EAF5FF] p-6 sm:p-9">
              <h2 className="text-lg font-extrabold tracking-tight text-[#111827]">Continue the case</h2>
              <div className="mt-3 divide-y divide-[#C9DFF0]">
                <div className="pb-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSwitchPersona('demo-sam', '/staff')}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg text-left text-sm font-bold text-[#174879] underline-offset-4 hover:underline disabled:opacity-50"
                  >
                    Open staff desk as Sam <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                  </button>
                  <p className="text-sm leading-relaxed text-[#2F4C66]">
                    Record where the found headphones are held. Review Alice’s claim after she submits it.
                  </p>
                </div>
                <div className="pt-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleSwitchPersona('demo-alice', '/claims')}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg text-left text-sm font-bold text-[#174879] underline-offset-4 hover:underline disabled:opacity-50"
                  >
                    Open claims as Alice <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                  </button>
                  <p className="text-sm leading-relaxed text-[#2F4C66]">
                    Answer a staff question or issue a pickup code after approval. Copy the code,
                    then return to Sam to complete pickup.
                  </p>
                </div>
              </div>
            </div>
          </section>
        )}

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Left: Supabase Auth (Google + Email/Password) & Membership Status */}
          <section className="cloud-card p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#E8F4FF] px-3 py-1 text-xs font-semibold text-[#1D4ED8]">
                <KeyRound className="h-3.5 w-3.5" />
                Campus Account
              </span>
              {me ? (
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  Signed in: {me.display_name}
                </span>
              ) : supabaseConfigured ? (
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                  Supabase Connected
                </span>
              ) : null}
            </div>

            <AccountHeading className="mt-4 text-2xl font-extrabold tracking-tight text-[#111827]">
              Sign in to Foundry
            </AccountHeading>
            <p className="mt-1.5 text-sm text-[#4B5563]">
              Sign in with Google or your campus email to access the NIAT × CDU Hyderabad
              discovery board, submit reports, and track recoveries right away.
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
                    className="cta-pill-dark mt-3 inline-flex px-4 py-2 text-xs font-semibold"
                  >
                    Go to Discovery Board →
                  </Link>
                ) : (
                  <p className="mt-3 text-xs font-medium text-amber-800">
                    Your campus membership is pending or revoked. Discovery board and reporting are
                    locked until approved by a campus admin.
                  </p>
                )}
              </div>
            )}

            {/* Google Sign-In primary pill button */}
            <div className="mt-6">
              {authLoading && !me && (
                <div
                  role="status"
                  aria-live="polite"
                  className="mb-3 flex items-center gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-900"
                >
                  <RefreshCw aria-hidden="true" className="h-3.5 w-3.5 animate-spin" />
                  Completing campus sign-in…
                </div>
              )}

              <button
                type="button"
                disabled={busy || authLoading || !supabaseConfigured}
                aria-busy={busy || authLoading}
                onClick={handleGoogleSignIn}
                className="flex w-full items-center justify-center gap-2.5 rounded-full border border-slate-200 bg-white px-5 py-3 text-sm font-semibold text-[#111827] shadow-sm transition hover:-translate-y-0.5 hover:bg-slate-50 hover:shadow disabled:cursor-not-allowed disabled:opacity-50"
              >
                <GoogleLogo className="h-4 w-4" />
                {busy ? 'Redirecting to Google…' : 'Continue with Google'}
              </button>

              {displayError && !guidedDemo && (
                <div
                  role="alert"
                  className="mt-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800"
                >
                  {displayError}
                </div>
              )}

              {supabaseConfigured && googleOAuthEnabled === false && (
                <p className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-900">
                  Google provider is currently disabled in your Supabase project settings. Enable{' '}
                  <strong>Authentication → Providers → Google</strong> in Supabase Dashboard and add{' '}
                  <code className="font-semibold">
                    {typeof window !== 'undefined' ? `${window.location.origin}/auth` : 'http://localhost:5174/auth'}
                  </code>{' '}
                  to Redirect URLs.
                </p>
              )}

              <div className="relative my-5 flex items-center">
                <div className="flex-grow border-t border-slate-200" />
                <span className="mx-3 shrink-0 text-[11px] font-semibold uppercase tracking-wider text-[#6B7280]">
                  or continue with email
                </span>
                <div className="flex-grow border-t border-slate-200" />
              </div>
            </div>

            {/* Auth mode tabs */}
            <div className="flex gap-2 rounded-full bg-slate-100 p-1">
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
                  <p className="font-semibold">Campus sign-in is unavailable here</p>
                  <p className="mt-0.5 text-sky-800">
                    {demoModeEnabled
                      ? 'Use a sample account to explore the recovery workflow.'
                      : 'Ask your campus administrator when account access will be available.'}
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

              {message && (
                <div role="status" className="rounded-2xl bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                  {message}
                </div>
              )}

              <button
                type="submit"
                disabled={busy || !supabaseConfigured}
                className="cta-pill-dark w-full py-3 text-sm font-semibold disabled:opacity-50"
              >
                {tab === 'signin'
                  ? 'Sign In'
                  : tab === 'signup'
                    ? 'Create Account'
                    : 'Send Reset Link'}
              </button>
            </form>
          </section>

          {/* Right: Demo Mode Persona Switcher (when enabled) OR Live Supabase Campus Access Guide */}
          {demoModeEnabled ? (
            <section className="cloud-card p-6 sm:p-8">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FEF3C7] px-3 py-1 text-xs font-semibold text-[#92400E]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Honest Demo Mode
                </span>
                {me?.is_demo && (
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-[11px] font-semibold text-[#4B5563]">
                    {connectionMode === 'live_api' ? 'Connected API' : 'Offline browser demo'}
                  </span>
                )}
              </div>

              <h2 className="mt-4 text-xl font-extrabold text-[#111827]">
                Fictional Campus Persona Switcher
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">
                Sample accounts use fictional data and rule-based matching. The connected demo runs
                through the API. The offline demo simulates the workflow in this browser.
              </p>

              <div className="mt-5 space-y-2.5">
                {DEMO_PERSONAS.map((persona) => {
                  const active = me?.demo_slug === persona.slug;
                  return (
                    <button
                      key={persona.slug}
                      type="button"
                      disabled={busy}
                      onClick={() => handleSwitchPersona(persona.token)}
                      className={`flex w-full items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-left transition ${
                        active
                          ? 'border-[#111827] bg-[#F5FAFF]'
                          : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-[#111827]">
                          {persona.label}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-[#4B5563]">
                          {persona.subtitle}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${
                          persona.state === 'pending'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-[#E8F4FF] text-[#1D4ED8]'
                        }`}
                      >
                        {active ? 'Active' : persona.role}
                      </span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={handleResetDemoData}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#4B5563] hover:text-[#111827]"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                  Reset browser demo seed
                </button>
                <span className="inline-flex items-center gap-1 text-[11px] text-[#6B7280]">
                  <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                  Server checks access on every route
                </span>
              </div>
            </section>
          ) : (
            <section className="cloud-card flex flex-col justify-between p-6 sm:p-8">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-[#DCFCE7] px-3 py-1 text-xs font-semibold text-[#166534]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Live Supabase Storage &amp; Auth
                </span>

                <h2 className="mt-4 text-xl font-extrabold tracking-tight text-[#111827]">
                  How Campus Access &amp; Storage Work
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#4B5563]">
                  Your reports, safe discovery listings, private ownership evidence, custody logs,
                  and pickup codes are stored in PostgreSQL and private Supabase Storage buckets
                  with strict campus isolation.
                </p>

                <div className="mt-6 space-y-3.5">
                  {[
                    {
                      step: '01',
                      title: 'Verify with Google or Campus Email',
                      desc: 'Sign in with Google OAuth or create a verified email account. Unverified sessions are blocked server-side.',
                      icon: CheckCircle2,
                      tone: 'bg-[#E8F4FF] text-[#1D4ED8]',
                    },
                    {
                      step: '02',
                      title: 'Instant Student Campus Access',
                      desc: 'Verified Google and email logins join NIAT × CDU Hyderabad as active student members and open the Discovery Board right away.',
                      icon: UserCheck,
                      tone: 'bg-[#FEF3C7] text-[#B45309]',
                    },
                    {
                      step: '03',
                      title: 'Private Evidence & Custody Return',
                      desc: 'Hidden clues and uploaded photos stay isolated in private Postgres tables and buckets until staff verify handover.',
                      icon: Lock,
                      tone: 'bg-[#DCFCE7] text-[#166534]',
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.step}
                        className="flex items-start gap-3.5 rounded-2xl border border-slate-100 bg-[#F8FBFF] p-4"
                      >
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${item.tone}`}>
                          <Icon className="h-4 w-4" />
                        </div>
                        <div>
                          <p className="text-xs font-bold text-[#111827]">
                            {item.step} · {item.title}
                          </p>
                          <p className="mt-1 text-xs leading-relaxed text-[#4B5563]">{item.desc}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between gap-2 border-t border-slate-100 pt-4 text-[11px] text-[#6B7280]">
                <span className="inline-flex items-center gap-1.5">
                  <ShieldAlert className="h-3.5 w-3.5 text-[#3B82F6]" />
                  {connectionMode === 'live_api' ? 'Connected to live FastAPI + PostgreSQL' : 'Connecting to API'}
                </span>
                <Link to="/" className="font-semibold text-[#111827] hover:underline">
                  Back to Home →
                </Link>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}
