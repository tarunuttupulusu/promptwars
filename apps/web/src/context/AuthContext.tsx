import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import type { BackendConnectionMode, CampusMembership, MeResponse } from '../types/foundry';
import {
  foundryApi,
  getConnectionMode,
  setApiToken,
  subscribeConnectionMode,
} from '../lib/api';

const SUPABASE_URL = (import.meta.env.VITE_SUPABASE_URL as string | undefined) || '';
const SUPABASE_KEY = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) || '';
export const DEMO_MODE_CONFIGURED =
  (import.meta.env.VITE_DEMO_MODE as string | undefined) !== 'false';

const TOKEN_STORAGE_KEY = 'foundry_session_token';

const supabaseClient =
  SUPABASE_URL && SUPABASE_KEY
    ? createClient(SUPABASE_URL, SUPABASE_KEY, {
        auth: {
          autoRefreshToken: true,
          persistSession: true,
          detectSessionInUrl: true,
          flowType: 'pkce',
        },
      })
    : null;

function readOAuthParams(): { code: string | null; oauthError: string | null; hasTokenHash: boolean } {
  if (typeof window === 'undefined') {
    return { code: null, oauthError: null, hasTokenHash: false };
  }
  const searchParams = new URLSearchParams(window.location.search);
  const hashRaw = window.location.hash.startsWith('#') ? window.location.hash.slice(1) : window.location.hash;
  const hashParams = new URLSearchParams(hashRaw);
  const oauthError =
    searchParams.get('error_description') ||
    hashParams.get('error_description') ||
    searchParams.get('error') ||
    hashParams.get('error');
  const code = searchParams.get('code');
  const hasTokenHash = hashParams.has('access_token');
  return { code, oauthError, hasTokenHash };
}

function stripOAuthCallbackParams(): void {
  if (typeof window === 'undefined') return;
  const url = new URL(window.location.href);
  let changed = false;
  for (const key of ['code', 'state', 'error', 'error_code', 'error_description']) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }
  const hashRaw = url.hash.startsWith('#') ? url.hash.slice(1) : url.hash;
  if (hashRaw) {
    const hp = new URLSearchParams(hashRaw);
    for (const key of ['access_token', 'refresh_token', 'expires_at', 'expires_in', 'token_type', 'provider_token', 'error', 'error_code', 'error_description']) {
      if (hp.has(key)) {
        hp.delete(key);
        changed = true;
      }
    }
    url.hash = hp.toString() ? `#${hp.toString()}` : '';
  }
  if (changed) {
    window.history.replaceState({}, document.title, `${url.pathname}${url.search}${url.hash}`);
  }
}

interface AuthContextValue {
  token: string | null;
  me: MeResponse | null;
  activeMembership: CampusMembership | null;
  loading: boolean;
  error: string | null;
  connectionMode: BackendConnectionMode;
  demoModeEnabled: boolean;
  supabaseConfigured: boolean;
  googleOAuthEnabled: boolean | null;
  oauthJustCompleted: boolean;
  switchDemoPersona: (token: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signInWithSupabase: (email: string, password: string) => Promise<void>;
  signUpWithSupabase: (email: string, password: string, displayName: string) => Promise<string>;
  resetPasswordWithSupabase: (email: string) => Promise<string>;
  signOut: () => Promise<void>;
  refreshMe: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const initialOAuth = useMemo(() => readOAuthParams(), []);
  const [token, setToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
  });
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(
    Boolean(token || initialOAuth.code || initialOAuth.hasTokenHash),
  );
  const [error, setError] = useState<string | null>(() => initialOAuth.oauthError);
  const [oauthJustCompleted, setOauthJustCompleted] = useState<boolean>(
    () => Boolean(initialOAuth.code || initialOAuth.hasTokenHash),
  );
  const [googleOAuthEnabled, setGoogleOAuthEnabled] = useState<boolean | null>(null);
  const [connectionMode, setConnectionMode] = useState<BackendConnectionMode>(() =>
    getConnectionMode(),
  );

  useEffect(() => subscribeConnectionMode(setConnectionMode), []);

  useEffect(() => {
    if (!SUPABASE_URL || !SUPABASE_KEY || typeof fetch === 'undefined') return;
    let cancelled = false;
    fetch(`${SUPABASE_URL.replace(/\/$/, '')}/auth/v1/settings`, {
      headers: { apikey: SUPABASE_KEY },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && data.external) {
          setGoogleOAuthEnabled(Boolean(data.external.google));
        }
      })
      .catch(() => {
        if (!cancelled) setGoogleOAuthEnabled(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!supabaseClient) return;
    let active = true;

    const applySession = (accessToken: string | null, fromOAuthCallback = false) => {
      if (!active || !accessToken) return;
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
      }
      setApiToken(accessToken);
      setToken(accessToken);
      setError(null);
      if (fromOAuthCallback) {
        setOauthJustCompleted(true);
      }
    };

    const finishOAuthCallback = async () => {
      const { code, oauthError, hasTokenHash } = readOAuthParams();
      if (oauthError) {
        if (active) {
          setError(oauthError);
          setLoading(false);
          setOauthJustCompleted(false);
        }
        stripOAuthCallbackParams();
        return;
      }

      try {
        const { data, error: sessionErr } = await supabaseClient.auth.getSession();
        if (sessionErr && active) {
          setError(sessionErr.message);
        }
        if (data.session?.access_token) {
          applySession(data.session.access_token, Boolean(code || hasTokenHash));
          if (code || hasTokenHash) {
            stripOAuthCallbackParams();
          }
          return;
        }
        if (code) {
          const { data: exchanged, error: exchangeErr } =
            await supabaseClient.auth.exchangeCodeForSession(code);
          if (exchangeErr && active) {
            setError(exchangeErr.message);
          } else if (exchanged.session?.access_token) {
            applySession(exchanged.session.access_token, true);
          }
          stripOAuthCallbackParams();
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Google sign-in callback could not be completed.');
        }
      } finally {
        if (active && typeof window !== 'undefined' && !window.sessionStorage.getItem(TOKEN_STORAGE_KEY)) {
          setLoading(false);
        }
      }
    };

    finishOAuthCallback();

    const {
      data: { subscription },
    } = supabaseClient.auth.onAuthStateChange((event, session) => {
      if (session?.access_token) {
        applySession(session.access_token, event === 'SIGNED_IN' && Boolean(initialOAuth.code || initialOAuth.hasTokenHash));
      } else if (event === 'SIGNED_OUT') {
        if (typeof window !== 'undefined') {
          const current = window.sessionStorage.getItem(TOKEN_STORAGE_KEY);
          if (current && !current.startsWith('demo-')) {
            window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
          }
        }
        setApiToken(null);
        setToken(null);
        setMe(null);
        setLoading(false);
      }
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  const refreshMe = useCallback(async () => {
    if (!token) {
      setApiToken(null);
      setMe(null);
      setLoading(false);
      return;
    }
    setApiToken(token);
    setLoading(true);
    setError(null);
    try {
      const profile = await foundryApi.getMe();
      setMe(profile);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to verify session.';
      setMe(null);
      setError(msg);
      if (typeof window !== 'undefined' && /authentication required|unauthenticated/i.test(msg)) {
        window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
        setApiToken(null);
        setToken(null);
      }
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    refreshMe();
  }, [refreshMe]);

  const switchDemoPersona = useCallback(async (nextToken: string) => {
    if (!DEMO_MODE_CONFIGURED) {
      throw new Error('Demo Mode is disabled in this environment.');
    }
    setOauthJustCompleted(false);
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, nextToken);
    }
    setApiToken(nextToken);
    setToken(nextToken);
  }, []);

  const signInWithGoogle = useCallback(async () => {
    if (!supabaseClient) {
      throw new Error('Supabase Auth credentials are not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.');
    }
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/auth` : undefined;
    const { error: authErr } = await supabaseClient.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        queryParams: { access_type: 'offline', prompt: 'select_account' },
      },
    });
    if (authErr) {
      throw new Error(authErr.message);
    }
  }, []);

  const signInWithSupabase = useCallback(async (email: string, password: string) => {
    if (!supabaseClient) {
      throw new Error('Supabase Auth credentials are not configured. Use Demo Mode below or set VITE_SUPABASE_URL.');
    }
    const { data, error: authErr } = await supabaseClient.auth.signInWithPassword({ email, password });
    if (authErr || !data.session?.access_token) {
      throw new Error(authErr?.message || 'Unable to sign in with the supplied credentials.');
    }
    const accessToken = data.session.access_token;
    if (typeof window !== 'undefined') {
      window.sessionStorage.setItem(TOKEN_STORAGE_KEY, accessToken);
    }
    setApiToken(accessToken);
    setToken(accessToken);
  }, []);

  const signUpWithSupabase = useCallback(
    async (email: string, password: string, displayName: string) => {
      if (!supabaseClient) {
        throw new Error('Supabase Auth credentials are not configured in .env.');
      }
      const { error: authErr } = await supabaseClient.auth.signUp({
        email,
        password,
        options: { data: { display_name: displayName } },
      });
      if (authErr) {
        throw new Error(authErr.message);
      }
      return 'Check your email for a verification link, then sign in to request campus membership.';
    },
    [],
  );

  const resetPasswordWithSupabase = useCallback(async (email: string) => {
    if (!supabaseClient) {
      return 'If an account matches that email in a live Supabase environment, a reset message would be sent.';
    }
    await supabaseClient.auth.resetPasswordForEmail(email);
    return 'If an account matches that email, a password reset link has been sent.';
  }, []);

  const signOut = useCallback(async () => {
    if (supabaseClient) {
      await supabaseClient.auth.signOut().catch(() => {});
    }
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(TOKEN_STORAGE_KEY);
    }
      setApiToken(null);
      setToken(null);
      setMe(null);
      setError(null);
      setOauthJustCompleted(false);
  }, []);

  const activeMembership = useMemo(
    () => me?.memberships.find((m) => m.state === 'active') ?? null,
    [me],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      me,
      activeMembership,
      loading,
      error,
      connectionMode,
      demoModeEnabled: DEMO_MODE_CONFIGURED,
      supabaseConfigured: Boolean(supabaseClient),
      googleOAuthEnabled,
      oauthJustCompleted,
      switchDemoPersona,
      signInWithGoogle,
      signInWithSupabase,
      signUpWithSupabase,
      resetPasswordWithSupabase,
      signOut,
      refreshMe,
    }),
    [
      token,
      me,
      activeMembership,
      loading,
      error,
      connectionMode,
      googleOAuthEnabled,
      oauthJustCompleted,
      switchDemoPersona,
      signInWithGoogle,
      signInWithSupabase,
      signUpWithSupabase,
      resetPasswordWithSupabase,
      signOut,
      refreshMe,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
