import { useSyncExternalStore } from 'react';
import type { Session } from '@supabase/supabase-js';
import { getSupabase } from './supabase';

export type AuthMode = 'local' | 'supabase';

export interface OwnerLockConfig {
  enabled: boolean;
  pinHash: string | null;
  failedAttempts: number;
  lockedUntil: number;
}

export interface AuthSnapshot {
  mode: AuthMode;
  lockEnabled: boolean;
  pinUnlocked: boolean;
  failedAttempts: number;
  lockedUntil: number;
  supabaseUserEmail: string | null;
  supabaseSignedIn: boolean;
  requiresAdminAuth: boolean;
}

const LOCK_KEY = 'vt_owner_lock_v1';
const UNLOCK_KEY = 'vt_owner_unlocked_v1';
const MAX_ATTEMPTS = 5;
const LOCKOUT_MS = 30_000;

const DEFAULT_LOCK: OwnerLockConfig = {
  enabled: false,
  pinHash: null,
  failedAttempts: 0,
  lockedUntil: 0,
};

function readLockConfig(): OwnerLockConfig {
  if (typeof window === 'undefined') return DEFAULT_LOCK;
  try {
    const raw = window.localStorage.getItem(LOCK_KEY);
    if (!raw) return DEFAULT_LOCK;
    const parsed = JSON.parse(raw) as Partial<OwnerLockConfig>;
    return {
      enabled: Boolean(parsed.enabled && parsed.pinHash),
      pinHash: typeof parsed.pinHash === 'string' ? parsed.pinHash : null,
      failedAttempts: typeof parsed.failedAttempts === 'number' ? parsed.failedAttempts : 0,
      lockedUntil: typeof parsed.lockedUntil === 'number' ? parsed.lockedUntil : 0,
    };
  } catch {
    return DEFAULT_LOCK;
  }
}

function writeLockConfig(next: OwnerLockConfig) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(LOCK_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors gracefully
  }
}

function readPinUnlocked(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.sessionStorage.getItem(UNLOCK_KEY) === '1';
  } catch {
    return false;
  }
}

function writePinUnlocked(unlocked: boolean) {
  if (typeof window === 'undefined') return;
  try {
    if (unlocked) {
      window.sessionStorage.setItem(UNLOCK_KEY, '1');
    } else {
      window.sessionStorage.removeItem(UNLOCK_KEY);
    }
  } catch {
    // Ignore storage errors gracefully
  }
}

export async function hashPin(pin: string): Promise<string> {
  const salted = `vt-buildos-pin-v1:${pin.trim()}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const encoded = new TextEncoder().encode(salted);
    const buf = await crypto.subtle.digest('SHA-256', encoded);
    return Array.from(new Uint8Array(buf))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic fallback for non-secure local contexts (e.g., plain HTTP LAN testing)
  let h1 = 0xdeadbeef ^ salted.length;
  let h2 = 0x41c6ce57 ^ salted.length;
  for (let i = 0; i < salted.length; i += 1) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  return `fb-${(h1 >>> 0).toString(16)}-${(h2 >>> 0).toString(16)}`;
}

let cachedSession: Session | null = null;
const listeners = new Set<() => void>();
let snapshot: AuthSnapshot = buildSnapshot();

function buildSnapshot(): AuthSnapshot {
  const cfg = readLockConfig();
  const mode: AuthMode = getSupabase() ? 'supabase' : 'local';
  const pinUnlocked = readPinUnlocked();
  const supabaseSignedIn = Boolean(cachedSession?.user);
  const needsSupabase = mode === 'supabase' && !supabaseSignedIn;
  const needsPin = cfg.enabled && !pinUnlocked;

  return {
    mode,
    lockEnabled: cfg.enabled,
    pinUnlocked,
    failedAttempts: cfg.failedAttempts,
    lockedUntil: cfg.lockedUntil,
    supabaseUserEmail: cachedSession?.user?.email ?? null,
    supabaseSignedIn,
    requiresAdminAuth: needsSupabase || needsPin,
  };
}

function notify() {
  snapshot = buildSnapshot();
  listeners.forEach((l) => l());
}

let authSubscriptionCleanup: (() => void) | null = null;

export function syncSupabaseAuthListener() {
  if (typeof window === 'undefined') return;
  if (authSubscriptionCleanup) {
    authSubscriptionCleanup();
    authSubscriptionCleanup = null;
  }
  const supabase = getSupabase();
  if (!supabase) {
    cachedSession = null;
    notify();
    return;
  }
  void supabase.auth.getSession().then(({ data }) => {
    cachedSession = data.session ?? null;
    notify();
  });
  const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
    cachedSession = session ?? null;
    notify();
  });
  authSubscriptionCleanup = () => sub.subscription.unsubscribe();
}

if (typeof window !== 'undefined') {
  syncSupabaseAuthListener();
  window.addEventListener('storage', (e) => {
    if (e.key === LOCK_KEY || e.key === 'vt_supabase_url' || e.key === 'vt_supabase_anon_key') {
      if (e.key !== LOCK_KEY) {
        syncSupabaseAuthListener();
      } else {
        notify();
      }
    }
  });
}

export function getAuthSnapshot(): AuthSnapshot {
  return buildSnapshot();
}

export async function setOwnerPin(pin: string): Promise<{ ok: boolean; error?: string }> {
  const clean = pin.trim();
  if (!/^\d{4}$/.test(clean)) {
    return { ok: false, error: 'PIN must be exactly 4 digits.' };
  }
  const pinHash = await hashPin(clean);
  writeLockConfig({
    enabled: true,
    pinHash,
    failedAttempts: 0,
    lockedUntil: 0,
  });
  writePinUnlocked(true);
  notify();
  return { ok: true };
}

export function disableOwnerPin(): void {
  writeLockConfig(DEFAULT_LOCK);
  writePinUnlocked(false);
  notify();
}

export function lockOwnerSession(): void {
  const cfg = readLockConfig();
  if (!cfg.enabled) return;
  writePinUnlocked(false);
  notify();
}

export async function verifyOwnerPin(
  pin: string
): Promise<{ ok: boolean; remainingAttempts: number; lockedUntil: number; error?: string }> {
  const cfg = readLockConfig();
  if (!cfg.enabled || !cfg.pinHash) {
    writePinUnlocked(true);
    notify();
    return { ok: true, remainingAttempts: MAX_ATTEMPTS, lockedUntil: 0 };
  }

  const now = Date.now();
  if (cfg.lockedUntil > now) {
    const secs = Math.max(1, Math.ceil((cfg.lockedUntil - now) / 1000));
    return {
      ok: false,
      remainingAttempts: 0,
      lockedUntil: cfg.lockedUntil,
      error: `Too many tries. Wait ${secs}s and try again.`,
    };
  }

  const candidate = await hashPin(pin);
  if (candidate === cfg.pinHash) {
    writeLockConfig({ ...cfg, failedAttempts: 0, lockedUntil: 0 });
    writePinUnlocked(true);
    notify();
    return { ok: true, remainingAttempts: MAX_ATTEMPTS, lockedUntil: 0 };
  }

  const nextAttempts = cfg.failedAttempts + 1;
  if (nextAttempts >= MAX_ATTEMPTS) {
    const lockedUntil = now + LOCKOUT_MS;
    writeLockConfig({ ...cfg, failedAttempts: 0, lockedUntil });
    notify();
    return {
      ok: false,
      remainingAttempts: 0,
      lockedUntil,
      error: 'Too many wrong attempts. Locked for 30 seconds.',
    };
  }

  writeLockConfig({ ...cfg, failedAttempts: nextAttempts, lockedUntil: 0 });
  notify();
  const remaining = MAX_ATTEMPTS - nextAttempts;
  return {
    ok: false,
    remainingAttempts: remaining,
    lockedUntil: 0,
    error: `Incorrect PIN. ${remaining} ${remaining === 1 ? 'try' : 'tries'} left.`,
  };
}

export async function signInWithEmail(email: string, password: string): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase is not connected yet.' };
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
  if (error) return { ok: false, error: error.message };
  cachedSession = data.session ?? null;
  notify();
  return { ok: true };
}

export async function signUpWithEmail(email: string, password: string): Promise<{ ok: boolean; error?: string; message?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase is not connected yet.' };
  const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
  if (error) return { ok: false, error: error.message };
  if (data.session) {
    cachedSession = data.session;
    notify();
    return { ok: true };
  }
  return { ok: true, message: 'Check your email to confirm your account, then sign in.' };
}

export async function sendEmailMagicLink(email: string): Promise<{ ok: boolean; error?: string; message?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Supabase is not connected yet.' };
  const { error } = await supabase.auth.signInWithOtp({
    email: email.trim(),
    options: { emailRedirectTo: typeof window !== 'undefined' ? window.location.origin : undefined },
  });
  if (error) return { ok: false, error: error.message };
  return { ok: true, message: 'Magic sign-in link sent to your email.' };
}

export async function signOutAll(): Promise<void> {
  const supabase = getSupabase();
  if (supabase) {
    try {
      await supabase.auth.signOut();
    } catch {
      // Ignore sign-out errors and still clear local session
    }
  }
  cachedSession = null;
  writePinUnlocked(false);
  notify();
}

export function isSiteGateUrl(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const params = new URLSearchParams(window.location.search);
    return (
      params.get('mode') === 'user' &&
      Boolean(params.get('site')) &&
      Boolean(params.get('role'))
    );
  } catch {
    return false;
  }
}

export function useAuthStatus(): AuthSnapshot {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => snapshot,
    () => snapshot
  );
}
