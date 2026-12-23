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

// -------------------------------------------------------------
// INDIVIDUAL USER LOGIN & ADMIN APPROVAL
// -------------------------------------------------------------

export type UserAccountStatus = 'pending' | 'approved' | 'rejected';

export interface UserAccountRecord {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  status: UserAccountStatus;
  site: string;
  lang: 'en' | 'te' | 'hi';
  created_at: string;
  approved_at: string | null;
  approved_by: string | null;
}

const ACTIVE_USER_KEY = 'vt_active_user_v1';

export function getActiveUserSession(): UserAccountRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(ACTIVE_USER_KEY);
    return raw ? (JSON.parse(raw) as UserAccountRecord) : null;
  } catch {
    return null;
  }
}

export function setActiveUserSession(user: UserAccountRecord | null): void {
  if (typeof window === 'undefined') return;
  try {
    if (user) {
      window.sessionStorage.setItem(ACTIVE_USER_KEY, JSON.stringify(user));
    } else {
      window.sessionStorage.removeItem(ACTIVE_USER_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export async function requestUserAccess(input: {
  name: string;
  email: string;
  phone?: string;
  role: string;
  password: string;
  site?: string;
  lang?: 'en' | 'te' | 'hi';
}): Promise<{ ok: boolean; error?: string; message?: string }> {
  const supabase = getSupabase();
  if (!supabase) {
    return { ok: false, error: 'Database is not connected yet.' };
  }

  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  const phone = (input.phone || '').trim();
  const password = input.password;

  if (!name) return { ok: false, error: 'Enter your full name.' };
  if (!email) return { ok: false, error: 'Enter your email address.' };
  if (password.length < 4) return { ok: false, error: 'Password must be at least 4 characters.' };

  const passwordHash = await hashPin(password);
  const { error } = await supabase.from('user_accounts').insert([
    {
      name,
      email,
      phone,
      role: input.role,
      password_hash: passwordHash,
      status: 'pending',
      site: input.site?.trim() || 'VT Grandeur Luxury Towers',
      lang: input.lang || 'en',
    },
  ]);

  if (error) {
    if (error.code === '23505') {
      return { ok: false, error: 'An account with this email already exists. Try signing in.' };
    }
    return { ok: false, error: error.message };
  }

  return {
    ok: true,
    message: 'Request submitted. Your account is pending admin approval.',
  };
}

export async function signInWithCredentials(input: {
  role: string;
  identifier: string;
  password: string;
}): Promise<{
  ok: boolean;
  status?: UserAccountStatus;
  account?: UserAccountRecord;
  error?: string;
}> {
  const supabase = getSupabase();
  if (!supabase) {
    return { ok: false, error: 'Database is not connected yet.' };
  }

  const identifier = input.identifier.trim().toLowerCase();
  if (!identifier || !input.password) {
    return { ok: false, error: 'Enter your email or phone and password.' };
  }

  const cols = 'id, name, email, phone, role, password_hash, status, site, lang, created_at, approved_at, approved_by';
  let { data, error } = await supabase
    .from('user_accounts')
    .select(cols)
    .eq('email', identifier)
    .limit(1)
    .maybeSingle();

  if (!error && !data) {
    const byPhone = await supabase
      .from('user_accounts')
      .select(cols)
      .eq('phone', input.identifier.trim())
      .limit(1)
      .maybeSingle();
    data = byPhone.data;
    error = byPhone.error;
  }

  if (error) {
    return { ok: false, error: error.message };
  }

  if (!data) {
    return { ok: false, error: 'Account not found. Request access first.' };
  }

  const candidateHash = await hashPin(input.password);
  if (candidateHash !== data.password_hash) {
    return { ok: false, error: 'Incorrect password.' };
  }

  if (data.status === 'pending') {
    return {
      ok: false,
      status: 'pending',
      error: 'Your account is waiting for admin approval.',
    };
  }

  if (data.status === 'rejected') {
    return {
      ok: false,
      status: 'rejected',
      error: 'Your access request was rejected by the admin.',
    };
  }

  const account: UserAccountRecord = {
    id: data.id,
    name: data.name,
    email: data.email,
    phone: data.phone || '',
    role: data.role,
    status: data.status,
    site: data.site || 'VT Grandeur Luxury Towers',
    lang: data.lang || 'en',
    created_at: data.created_at,
    approved_at: data.approved_at,
    approved_by: data.approved_by,
  };

  setActiveUserSession(account);
  return { ok: true, status: 'approved', account };
}

export async function fetchUserAccounts(): Promise<UserAccountRecord[]> {
  const supabase = getSupabase();
  if (!supabase) return [];

  const { data, error } = await supabase
    .from('user_accounts')
    .select('id, name, email, phone, role, status, site, lang, created_at, approved_at, approved_by')
    .order('created_at', { ascending: false });

  if (error) {
    console.error('Error fetching user accounts:', error);
    return [];
  }

  return (data || []) as UserAccountRecord[];
}

export async function updateUserAccountStatus(
  id: string,
  status: 'approved' | 'rejected',
  approvedBy = 'Admin'
): Promise<{ ok: boolean; error?: string }> {
  const supabase = getSupabase();
  if (!supabase) return { ok: false, error: 'Database is not connected.' };

  const { error } = await supabase
    .from('user_accounts')
    .update({
      status,
      approved_at: new Date().toISOString(),
      approved_by: approvedBy,
    })
    .eq('id', id);

  if (error) return { ok: false, error: error.message };
  return { ok: true };
}
