import React, { useCallback, useEffect, useState } from 'react';
import {
  useAuthStatus,
  verifyOwnerPin,
  signInWithEmail,
  signUpWithEmail,
  sendEmailMagicLink,
} from '../lib/authService';
import { useDialogA11y } from '../hooks/useDialogA11y';

interface AuthGateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  destinationLabel?: string;
}

const KEY_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
];

export const AuthGateModal: React.FC<AuthGateModalProps> = ({
  isOpen,
  onClose,
  onSuccess,
  destinationLabel = 'Command Suite',
}) => {
  const auth = useAuthStatus();
  const [pin, setPin] = useState('');
  const [pinError, setPinError] = useState('');
  const [busy, setBusy] = useState(false);
  const [cooldownSec, setCooldownSec] = useState(0);

  // Supabase account form state
  const [sbMode, setSbMode] = useState<'signin' | 'signup' | 'otp'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [sbMsg, setSbMsg] = useState('');
  const [sbErr, setSbErr] = useState('');

  const needsSupabase = auth.mode === 'supabase' && !auth.supabaseSignedIn;
  const needsPin = auth.lockEnabled && !auth.pinUnlocked;

  useEffect(() => {
    if (!isOpen) {
      setPin('');
      setPinError('');
      setSbErr('');
      setSbMsg('');
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((auth.lockedUntil - Date.now()) / 1000));
      setCooldownSec(rem);
    };
    tick();
    if (auth.lockedUntil > Date.now()) {
      const id = window.setInterval(tick, 400);
      return () => window.clearInterval(id);
    }
  }, [isOpen, auth.lockedUntil]);

  const submitPin = useCallback(
    async (value: string) => {
      if (value.length !== 4 || busy) return;
      setBusy(true);
      setPinError('');
      const res = await verifyOwnerPin(value);
      setBusy(false);
      if (res.ok) {
        setPin('');
        if (!needsSupabase) {
          onSuccess();
        }
      } else {
        setPin('');
        setPinError(res.error || 'Incorrect PIN.');
      }
    },
    [busy, needsSupabase, onSuccess]
  );

  const appendDigit = useCallback(
    (d: string) => {
      if (cooldownSec > 0 || busy) return;
      setPinError('');
      setPin((prev) => {
        if (prev.length >= 4) return prev;
        const next = prev + d;
        if (next.length === 4) {
          void submitPin(next);
        }
        return next;
      });
    },
    [busy, cooldownSec, submitPin]
  );

  const dialogRef = useDialogA11y(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (!needsSupabase && needsPin) {
        if (/^\d$/.test(e.key)) {
          appendDigit(e.key);
        } else if (e.key === 'Backspace') {
          setPin((prev) => prev.slice(0, -1));
        } else if (e.key === 'Delete') {
          setPin('');
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, needsSupabase, needsPin, appendDigit]);

  const handleSupabaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setSbErr('Enter your email address.');
      return;
    }
    setBusy(true);
    setSbErr('');
    setSbMsg('');
    if (sbMode === 'otp') {
      const res = await sendEmailMagicLink(email);
      setBusy(false);
      if (!res.ok) setSbErr(res.error || 'Failed to send sign-in link.');
      else setSbMsg(res.message || 'Magic link sent.');
      return;
    }
    if (password.length < 6) {
      setBusy(false);
      setSbErr('Password must be at least 6 characters.');
      return;
    }
    if (sbMode === 'signup') {
      const res = await signUpWithEmail(email, password);
      setBusy(false);
      if (!res.ok) setSbErr(res.error || 'Sign-up failed.');
      else if (res.message) setSbMsg(res.message);
      else if (!needsPin) onSuccess();
      return;
    }
    const res = await signInWithEmail(email, password);
    setBusy(false);
    if (!res.ok) setSbErr(res.error || 'Sign-in failed.');
    else if (!needsPin) onSuccess();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm"
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-gate-title"
      onClick={onClose}
    >
      <div
        className="vt-surface rounded-3xl p-6 max-w-sm w-full space-y-5 shadow-2xl border"
        style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border-strong)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="text-[10px] uppercase tracking-[0.16em] font-semibold" style={{ color: 'var(--vt-brass)' }}>
              {needsSupabase ? 'Supabase Account Auth' : 'Owner PIN Lock · #39'}
            </div>
            <h2 id="auth-gate-title" className="vt-display text-2xl font-medium" style={{ color: 'var(--vt-ink)' }}>
              {needsSupabase ? `Sign in to ${destinationLabel}` : `Unlock ${destinationLabel}`}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close sign-in dialog"
            className="vt-tactile w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer border shrink-0"
            style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Step 1: Supabase Account Sign-in (when Supabase is connected) */}
        {needsSupabase ? (
          <form onSubmit={handleSupabaseSubmit} className="space-y-3">
            <div className="flex rounded-xl p-1 text-[11px] font-semibold border" style={{ borderColor: 'var(--vt-border)', backgroundColor: 'var(--vt-surface)' }}>
              {(['signin', 'signup', 'otp'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    setSbMode(tab);
                    setSbErr('');
                    setSbMsg('');
                  }}
                  className="flex-1 py-1.5 rounded-lg cursor-pointer transition"
                  style={
                    sbMode === tab
                      ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                      : { color: 'var(--vt-muted)' }
                  }
                >
                  {tab === 'signin' ? 'Sign In' : tab === 'signup' ? 'Create' : 'Magic Link'}
                </button>
              ))}
            </div>

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="owner@company.in"
              autoComplete="email"
              className="w-full min-h-[44px] rounded-xl px-3.5 text-sm border focus:outline-none"
              style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
            />

            {sbMode !== 'otp' && (
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Password (6+ chars)"
                autoComplete={sbMode === 'signup' ? 'new-password' : 'current-password'}
                className="w-full min-h-[44px] rounded-xl px-3.5 text-sm border focus:outline-none"
                style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
              />
            )}

            {sbErr && (
              <div className="text-xs font-semibold" role="alert" style={{ color: 'var(--vt-danger)' }}>
                {sbErr}
              </div>
            )}
            {sbMsg && (
              <div className="text-xs font-semibold" style={{ color: 'var(--vt-ok)' }}>
                {sbMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="vt-tactile w-full min-h-[46px] rounded-xl text-xs uppercase tracking-[0.14em] font-semibold cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
            >
              {busy
                ? 'Please wait…'
                : sbMode === 'signin'
                ? 'Sign In'
                : sbMode === 'signup'
                ? 'Create Account'
                : 'Send Magic Link'}
            </button>

            <p className="text-[11px] leading-relaxed" style={{ color: 'var(--vt-muted)' }}>
              Verified directly by Supabase Auth. Row-Level Security enforces role permissions on the server.
            </p>
          </form>
        ) : needsPin ? (
          /* Step 2: Touch-Friendly 4-Digit Owner PIN Keypad */
          <div className="space-y-4">
            <div className="flex items-center justify-center gap-3.5 py-2" aria-label="PIN progress">
              {[0, 1, 2, 3].map((idx) => (
                <span
                  key={idx}
                  className="w-4 h-4 rounded-full border transition-all duration-150"
                  style={{
                    borderColor: pinError ? 'var(--vt-danger)' : idx < pin.length ? 'var(--vt-brass)' : 'var(--vt-border-strong)',
                    backgroundColor: idx < pin.length ? 'var(--vt-brass)' : 'transparent',
                    transform: idx < pin.length ? 'scale(1.1)' : 'scale(1)',
                  }}
                />
              ))}
            </div>

            <div className="min-h-[20px] text-center text-xs font-semibold">
              {cooldownSec > 0 ? (
                <span style={{ color: 'var(--vt-danger)' }}>Locked · wait {cooldownSec}s before retrying</span>
              ) : pinError ? (
                <span role="alert" style={{ color: 'var(--vt-danger)' }}>
                  {pinError}
                </span>
              ) : (
                <span className="font-normal" style={{ color: 'var(--vt-muted)' }}>
                  Enter your 4-digit Owner PIN
                </span>
              )}
            </div>

            <div className="grid grid-cols-3 gap-2.5" role="group" aria-label="Numeric PIN keypad">
              {KEY_ROWS.flat().map((digit) => (
                <button
                  key={digit}
                  type="button"
                  disabled={cooldownSec > 0 || busy}
                  onClick={() => appendDigit(digit)}
                  className="vt-tactile vt-num min-h-[54px] rounded-2xl text-xl font-semibold border cursor-pointer disabled:opacity-40"
                  style={{
                    backgroundColor: 'var(--vt-surface)',
                    borderColor: 'var(--vt-border)',
                    color: 'var(--vt-ink)',
                  }}
                >
                  {digit}
                </button>
              ))}
              <button
                type="button"
                disabled={cooldownSec > 0 || busy}
                onClick={() => {
                  setPin('');
                  setPinError('');
                }}
                className="vt-tactile min-h-[54px] rounded-2xl text-xs font-semibold uppercase tracking-[0.08em] border cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--vt-surface)',
                  borderColor: 'var(--vt-border)',
                  color: 'var(--vt-muted)',
                }}
              >
                Clear
              </button>
              <button
                type="button"
                disabled={cooldownSec > 0 || busy}
                onClick={() => appendDigit('0')}
                className="vt-tactile vt-num min-h-[54px] rounded-2xl text-xl font-semibold border cursor-pointer disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--vt-surface)',
                  borderColor: 'var(--vt-border)',
                  color: 'var(--vt-ink)',
                }}
              >
                0
              </button>
              <button
                type="button"
                disabled={cooldownSec > 0 || busy}
                onClick={() => setPin((prev) => prev.slice(0, -1))}
                aria-label="Backspace"
                className="vt-tactile min-h-[54px] rounded-2xl text-xs font-semibold border cursor-pointer flex items-center justify-center disabled:opacity-40"
                style={{
                  backgroundColor: 'var(--vt-surface)',
                  borderColor: 'var(--vt-border)',
                  color: 'var(--vt-muted)',
                }}
              >
                ⌫
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-center" style={{ color: 'var(--vt-muted)' }}>
              Local device lock for shared phones. Connect Supabase Auth or AWS Cognito later for server-side accounts.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-xs" style={{ color: 'var(--vt-muted)' }}>
            <p>Access is already unlocked for this session.</p>
            <button
              type="button"
              onClick={onSuccess}
              className="vt-tactile w-full min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
            >
              Continue to {destinationLabel}
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
