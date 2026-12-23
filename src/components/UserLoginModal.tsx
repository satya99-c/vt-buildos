import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, ShieldCheck, UserPlus, LogIn } from 'lucide-react';
import { UserRole } from '../types';
import { requestUserAccess, signInWithCredentials } from '../lib/authService';
import { FieldLang } from './VoiceAperture';

const ALL_ROLES: UserRole[] = [
  'Supervisor',
  'Storekeeper',
  'Customer',
  'Supplier',
  'Site Engineer',
  'Project Manager',
  'Finance Manager',
  'Administrator',
  'Owner',
];

const ADMIN_ROLES: UserRole[] = ['Owner', 'Administrator', 'Finance Manager', 'Project Manager'];

interface UserLoginModalProps {
  initialRole?: UserRole;
  initialMode?: 'signin' | 'request';
  lang: FieldLang;
  siteName: string;
  inline?: boolean;
  onClose?: () => void;
  onSuccess: (role: UserRole, shell: 'user' | 'admin') => void;
}

export const UserLoginModal: React.FC<UserLoginModalProps> = ({
  initialRole = 'Supervisor',
  initialMode = 'signin',
  lang,
  siteName,
  inline = false,
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'signin' | 'request'>(initialMode);
  const [role, setRole] = useState<UserRole>(initialRole);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: 'ok' | 'err' | 'warn'; text: string } | null>(null);

  useEffect(() => {
    if (inline || !onClose) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inline, onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    setSubmitting(true);

    try {
      if (mode === 'request') {
        const res = await requestUserAccess({
          name,
          email,
          phone,
          role,
          password,
          site: siteName,
          lang,
        });
        if (!res.ok) {
          setFeedback({ tone: 'err', text: res.error || 'Could not submit request.' });
        } else {
          setFeedback({
            tone: 'ok',
            text: res.message || 'Request submitted. Waiting for admin approval.',
          });
          setPassword('');
        }
      } else {
        const res = await signInWithCredentials({
          identifier: email,
          password,
        });
        if (!res.ok) {
          setFeedback({
            tone: res.status === 'pending' ? 'warn' : 'err',
            text: res.error || 'Sign in failed.',
          });
        } else if (res.account) {
          const targetRole = (ALL_ROLES.includes(res.account.role as UserRole)
            ? res.account.role
            : 'Supervisor') as UserRole;
          const shell: 'user' | 'admin' = ADMIN_ROLES.includes(targetRole) ? 'admin' : 'user';
          onSuccess(targetRole, shell);
        }
      }
    } finally {
      setSubmitting(false);
    }
  };

  const card = (
      <div
        className="w-full max-w-md rounded-3xl p-6 sm:p-7 space-y-5 border shadow-2xl vt-surface"
        style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.16em]" style={{ color: 'var(--vt-brass)' }}>
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>VT BuildOS · Access</span>
            </div>
            <h2
              id="vt-user-login-title"
              className="vt-display text-2xl font-medium mt-1"
              style={{ color: 'var(--vt-ink)' }}
            >
              {mode === 'signin' ? 'Sign In' : 'Sign Up'}
            </h2>
            <p className="text-xs mt-1" style={{ color: 'var(--vt-muted)' }}>
              {mode === 'signin'
                ? 'Sign in with your approved account credentials.'
                : 'Creates your account · Admin approval is required before your first login.'}
            </p>
          </div>
          {!inline && onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="vt-tactile w-8 h-8 rounded-full flex items-center justify-center cursor-pointer border"
              style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Mode Toggle */}
        <div
          className="grid grid-cols-2 p-1 rounded-xl border"
          style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)' }}
        >
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setFeedback(null);
            }}
            className="vt-tactile min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            style={
              mode === 'signin'
                ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                : { color: 'var(--vt-muted)' }
            }
          >
            <LogIn className="w-3.5 h-3.5" />
            <span>Sign In</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('request');
              setFeedback(null);
            }}
            className="vt-tactile min-h-[38px] rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            style={
              mode === 'request'
                ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                : { color: 'var(--vt-muted)' }
            }
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Sign Up</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          {mode === 'request' && (
            <div className="space-y-1">
              <label className="text-[11px] font-medium" style={{ color: 'var(--vt-muted)' }}>
                Requested Role
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as UserRole)}
                className="w-full py-[11px] rounded-xl px-3 text-xs leading-4 border cursor-pointer focus:outline-none"
                style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
              >
                {ALL_ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          )}

          {mode === 'request' && (
            <div className="space-y-1">
              <label className="text-[11px] font-medium" style={{ color: 'var(--vt-muted)' }}>
                Full Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="w-full min-h-[42px] rounded-xl px-3 text-xs border focus:outline-none"
                style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-medium" style={{ color: 'var(--vt-muted)' }}>
              Email
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              className="w-full min-h-[42px] rounded-xl px-3 text-xs border focus:outline-none"
              style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
            />
          </div>

          {mode === 'request' && (
            <div className="space-y-1">
              <label className="text-[11px] font-medium" style={{ color: 'var(--vt-muted)' }}>
                Phone (optional)
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. 9198XXXXX9"
                className="w-full min-h-[42px] rounded-xl px-3 text-xs vt-num border focus:outline-none"
                style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
              />
            </div>
          )}

          <div className="space-y-1">
            <label className="text-[11px] font-medium" style={{ color: 'var(--vt-muted)' }}>
              Password
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="w-full min-h-[42px] rounded-xl px-3 text-xs border focus:outline-none"
              style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
            />
          </div>

          {feedback && (
            <div
              className="rounded-xl px-3 py-2.5 text-xs font-medium border"
              role={feedback.tone === 'err' ? 'alert' : 'status'}
              style={{
                borderColor:
                  feedback.tone === 'err'
                    ? 'var(--vt-danger-border)'
                    : feedback.tone === 'warn'
                    ? 'var(--vt-brass)'
                    : 'var(--vt-ok)',
                color:
                  feedback.tone === 'err'
                    ? 'var(--vt-danger)'
                    : feedback.tone === 'warn'
                    ? 'var(--vt-brass)'
                    : 'var(--vt-ok)',
              }}
            >
              {feedback.text}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="vt-tactile w-full min-h-[44px] rounded-xl text-xs font-semibold cursor-pointer disabled:opacity-60"
            style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
          >
            {submitting
              ? mode === 'signin'
                ? 'Signing in...'
                : 'Creating account...'
              : mode === 'signin'
              ? 'Sign In'
              : 'Sign Up (Pending Approval)'}
          </button>
        </form>
      </div>
  );

  if (inline) return card;
  if (typeof document === 'undefined') return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(0, 0, 0, 0.72)', backdropFilter: 'blur(8px)' }}
      role="dialog"
      aria-modal="true"
      aria-labelledby="vt-user-login-title"
      onClick={onClose}
    >
      {card}
    </div>,
    document.body
  );
};
