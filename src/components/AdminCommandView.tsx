import React, { useState } from 'react';
import { Sun, Moon, Lock } from 'lucide-react';
import { useFieldOps, fieldOpsActions, ApprovalItem } from '../lib/fieldOpsStore';
import { useAuthStatus } from '../lib/authService';
import { AdminAccessPanel } from './AdminAccessPanel';
import { SimpleMoneyBoard } from './SimpleMoneyBoard';
import { AdminOpsHealthBar } from './AdminOpsHealthBar';
import { WhatsAppFlexibleDrawer } from './WhatsAppFlexibleDrawer';

interface AdminCommandViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onOpenFieldStudio: () => void;
  onOpenFullErp: () => void;
  onSwitchRole: () => void;
  onLock?: () => void;
}

function formatTimeAgo(iso: string): string {
  const diffMin = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const hrs = Math.floor(diffMin / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export const AdminCommandView: React.FC<AdminCommandViewProps> = ({
  theme,
  onToggleTheme,
  onOpenFieldStudio,
  onOpenFullErp,
  onSwitchRole,
  onLock,
}) => {
  const ops = useFieldOps();
  const auth = useAuthStatus();
  const [section, setSection] = useState<'approvals' | 'money' | 'access'>('approvals');
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const [filter, setFilter] = useState<'pending' | 'all' | 'urgent'>('pending');
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [lightbox, setLightbox] = useState<ApprovalItem | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);
  const [qrLang, setQrLang] = useState<'en' | 'te' | 'hi'>('te');
  const [qrRole, setQrRole] = useState<'Supervisor' | 'Storekeeper' | 'Supplier'>('Supervisor');

  const pendingApprovals = ops.approvals.filter((a) => a.status === 'pending');
  const urgentCount = pendingApprovals.filter((a) => a.urgent).length;
  const totalPayroll = ops.workers.reduce((sum, w) => sum + w.toPayToday, 0);
  const presentCount = ops.workers.filter((w) => w.status !== 'A').length;
  const lowStockItems = ops.materials.filter((m) => m.closingStock <= m.minSafetyLevel);

  const visibleApprovals = ops.approvals.filter((a) => {
    if (filter === 'pending') return a.status === 'pending';
    if (filter === 'urgent') return a.status === 'pending' && a.urgent;
    return true;
  });

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://vt-buildos.vercel.app';
  const gateUrl = `${origin}/?mode=user&role=${encodeURIComponent(qrRole)}&site=${encodeURIComponent(ops.siteName)}&lang=${qrLang}`;

  const handleCopyGateUrl = async () => {
    try {
      await navigator.clipboard.writeText(gateUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      // Fallback ignored cleanly
    }
  };

  return (
    <div className="min-h-screen vt-arch-grid pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-5 sm:py-7 space-y-6">
        {/* Editorial Command Header */}
        <header className="vt-surface rounded-2xl px-4 sm:px-6 py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <rect x="3" y="3" width="7" height="7" rx="1" />
                <rect x="14" y="3" width="7" height="7" rx="1" />
                <rect x="3" y="14" width="7" height="7" rx="1" />
                <rect x="14" y="14" width="7" height="7" rx="1" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2.5">
                <span className="vt-display text-lg font-medium leading-none truncate" style={{ color: 'var(--vt-ink)' }}>
                  VT Command
                </span>
                <span className="hidden sm:inline-block h-3.5 w-px" style={{ backgroundColor: 'var(--vt-border)' }} />
                <span className="hidden sm:inline-block text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--vt-muted)' }}>
                  Owner Brief
                </span>
              </div>
              <div className="flex items-center gap-2 mt-1 text-xs truncate" style={{ color: 'var(--vt-muted)' }}>
                <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--vt-ok)' }} />
                <span className="truncate">{ops.siteName} · Live Field Sync</span>
              </div>
            </div>
          </div>

          <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-2 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => setShowWhatsApp(true)}
              className="vt-tactile min-h-[40px] px-3.5 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              WhatsApp
            </button>
            <button
              type="button"
              onClick={onOpenFieldStudio}
              className="vt-tactile min-h-[40px] px-3.5 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              Field Studio
            </button>
            <button
              type="button"
              onClick={onOpenFullErp}
              className="vt-tactile min-h-[40px] px-3.5 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              Full ERP (16 Modules)
            </button>
            <button
              type="button"
              onClick={onSwitchRole}
              className="vt-tactile min-h-[40px] px-3.5 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap"
              style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              Roles
            </button>
            {onLock && (auth.lockEnabled || auth.supabaseSignedIn) && (
              <button
                type="button"
                onClick={onLock}
                title={auth.supabaseSignedIn ? 'Sign out & lock' : 'Lock Command Suite'}
                className="vt-tactile min-h-[40px] px-3 rounded-xl text-xs font-medium cursor-pointer inline-flex items-center gap-1.5 whitespace-nowrap"
                style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
              >
                <Lock className="w-3.5 h-3.5" />
                <span>{auth.supabaseSignedIn ? 'Sign Out' : 'Lock'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="vt-tactile w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
              style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>
        </header>

        {/* 7 AM Money & Leak Brief */}
        <section className="vt-surface rounded-3xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-5" style={{ borderColor: 'var(--vt-border)' }}>
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <span className="vt-eyebrow">
                  7:00 AM Brief · Money &amp; Risk
                </span>
                <span className="h-px w-10" style={{ backgroundColor: 'var(--vt-brass)', opacity: 0.55 }} />
              </div>
              <h1 className="vt-display text-3xl sm:text-4xl font-normal" style={{ color: 'var(--vt-ink)' }}>
                {urgentCount > 0
                  ? `${urgentCount} urgent ${urgentCount === 1 ? 'flag needs' : 'flags need'} your eyes.`
                  : 'All sites running clean today.'}
              </h1>
            </div>
            <div className="vt-num text-xs" style={{ color: 'var(--vt-muted)' }}>
              {ops.photoCount} stamped {ops.photoCount === 1 ? 'proof' : 'proofs'} today
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="rounded-2xl p-5 space-y-2" style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}>
              <div className="text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--vt-muted)' }}>
                Live Payroll Today
              </div>
              <div className="vt-num text-3xl font-semibold" style={{ color: 'var(--vt-ink)' }}>
                ₹{totalPayroll.toLocaleString('en-IN')}
              </div>
              <div className="text-xs" style={{ color: 'var(--vt-ok)' }}>
                ● {presentCount} of {ops.workers.length} crew working
              </div>
            </div>

            <div className="rounded-2xl p-5 space-y-2" style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}>
              <div className="text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--vt-muted)' }}>
                Pending Review
              </div>
              <div className="vt-num text-3xl font-semibold" style={{ color: 'var(--vt-ink)' }}>
                {pendingApprovals.length}
              </div>
              <div className="text-xs" style={{ color: pendingApprovals.length > 0 ? 'var(--vt-warn)' : 'var(--vt-ok)' }}>
                ● {pendingApprovals.length > 0 ? 'Waiting for 1-click sign-off' : 'Inbox completely clear'}
              </div>
            </div>

            <div className="rounded-2xl p-5 space-y-2" style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}>
              <div className="text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--vt-muted)' }}>
                Safety Escalations
              </div>
              <div className="vt-num text-3xl font-semibold" style={{ color: urgentCount > 0 ? 'var(--vt-danger)' : 'var(--vt-ink)' }}>
                {urgentCount}
              </div>
              <div className="text-xs" style={{ color: urgentCount > 0 ? 'var(--vt-danger)' : 'var(--vt-ok)' }}>
                ● {urgentCount > 0 ? 'Action required immediately' : 'Zero open hazards'}
              </div>
            </div>

            <div className="rounded-2xl p-5 space-y-2" style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}>
              <div className="text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--vt-muted)' }}>
                Stock / Leak Radar
              </div>
              <div className="vt-num text-3xl font-semibold" style={{ color: lowStockItems.length > 0 ? 'var(--vt-warn)' : 'var(--vt-ink)' }}>
                {lowStockItems.length}
              </div>
              <div className="text-xs" style={{ color: lowStockItems.length > 0 ? 'var(--vt-warn)' : 'var(--vt-ok)' }}>
                ● {lowStockItems.length > 0 ? `${lowStockItems[0].category} below reserve` : 'All reserves healthy'}
              </div>
            </div>
          </div>
        </section>

        {/* System Health Strip (Issue #18) */}
        <AdminOpsHealthBar />

        {/* Command Section Switcher */}
        <div
          className="inline-flex flex-wrap rounded-xl p-1 text-xs font-semibold"
          style={{ backgroundColor: 'var(--vt-surface)', border: '1px solid var(--vt-border)' }}
        >
          <button
            type="button"
            onClick={() => setSection('approvals')}
            className="vt-tactile px-4 py-2 rounded-lg cursor-pointer"
            style={
              section === 'approvals'
                ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                : { color: 'var(--vt-muted)' }
            }
          >
            Approvals Inbox ({pendingApprovals.length})
          </button>
          <button
            type="button"
            onClick={() => setSection('money')}
            className="vt-tactile px-4 py-2 rounded-lg cursor-pointer"
            style={
              section === 'money'
                ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                : { color: 'var(--vt-muted)' }
            }
          >
            Money &amp; Claims
          </button>
          <button
            type="button"
            onClick={() => setSection('access')}
            className="vt-tactile px-4 py-2 rounded-lg cursor-pointer"
            style={
              section === 'access'
                ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                : { color: 'var(--vt-muted)' }
            }
          >
            Access Matrix ({ops.team.length})
          </button>
        </div>

        {section === 'access' ? (
          <AdminAccessPanel />
        ) : section === 'money' ? (
          <SimpleMoneyBoard />
        ) : (
        /* Main 2-Column Workspace: Approvals Inbox + Site Gate QR & Audit */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Unified Approvals Inbox */}
          <section className="lg:col-span-8 vt-surface rounded-3xl p-6 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--vt-border)' }}>
              <div>
                <div className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
                  Executive Review · Issue #16
                </div>
                <h2 className="vt-display text-2xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
                  Approvals Inbox
                </h2>
              </div>

              <div
                className="inline-flex rounded-xl p-1 text-xs font-semibold"
                style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}
              >
                {(['pending', 'urgent', 'all'] as const).map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setFilter(tab)}
                    className="vt-tactile px-3 py-1.5 rounded-lg capitalize cursor-pointer"
                    style={
                      filter === tab
                        ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                        : { color: 'var(--vt-muted)' }
                    }
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {visibleApprovals.length === 0 ? (
              <div
                className="rounded-2xl p-10 text-center space-y-2"
                style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}
              >
                <div className="vt-display text-xl" style={{ color: 'var(--vt-ink)' }}>
                  Nothing waiting here
                </div>
                <p className="text-xs" style={{ color: 'var(--vt-muted)' }}>
                  Any voice log, crew roll, stamped photo, or hazard alert from Field Studio lands here instantly.
                </p>
              </div>
            ) : (
              <div className="space-y-3.5">
                {visibleApprovals.map((item) => {
                  const isPending = item.status === 'pending';
                  return (
                    <article
                      key={item.id}
                      className="vt-reveal rounded-2xl p-4 sm:p-5 space-y-4"
                      style={{
                        backgroundColor: 'var(--vt-bg)',
                        border: `1px solid ${item.urgent && isPending ? 'var(--vt-danger)' : 'var(--vt-border)'}`,
                      }}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="space-y-1 min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-[0.12em]">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{
                                backgroundColor:
                                  item.status === 'approved'
                                    ? 'var(--vt-ok)'
                                    : item.status === 'returned'
                                    ? 'var(--vt-warn)'
                                    : item.urgent
                                    ? 'var(--vt-danger)'
                                    : 'var(--vt-ok)',
                              }}
                            />
                            <span className="font-semibold" style={{ color: 'var(--vt-muted)' }}>
                              {item.kind}
                            </span>
                            <span style={{ color: 'var(--vt-muted)' }}>· {formatTimeAgo(item.createdAt)}</span>
                            {item.gpsLabel && (
                              <span className="vt-num" style={{ color: 'var(--vt-muted)' }}>
                                · {item.gpsLabel}
                              </span>
                            )}
                          </div>
                          <h3 className="font-semibold text-sm sm:text-base" style={{ color: 'var(--vt-ink)' }}>
                            {item.title}
                          </h3>
                          <p className="text-xs leading-relaxed" style={{ color: 'var(--vt-muted)' }}>
                            {item.detail}
                          </p>
                          <div className="text-[11px]" style={{ color: 'var(--vt-muted)' }}>
                            From: {item.from}
                          </div>
                        </div>

                        {item.photoDataUrl && (
                          <button
                            type="button"
                            onClick={() => setLightbox(item)}
                            className="vt-tactile shrink-0 rounded-xl overflow-hidden cursor-pointer border"
                            style={{ borderColor: 'var(--vt-border)' }}
                            title="Inspect stamped proof photo"
                          >
                            <img
                              src={item.photoDataUrl}
                              alt="Stamped field proof"
                              className="w-24 h-20 object-cover block"
                            />
                          </button>
                        )}
                      </div>

                      {isPending ? (
                        <div className="flex flex-wrap items-center gap-2 pt-2 border-t" style={{ borderColor: 'var(--vt-border)' }}>
                          <input
                            type="text"
                            value={noteById[item.id] || ''}
                            onChange={(e) => setNoteById((prev) => ({ ...prev, [item.id]: e.target.value }))}
                            placeholder="Optional decision note…"
                            className="flex-1 min-w-[180px] rounded-xl px-3.5 py-2.5 text-xs focus:outline-none"
                            style={{
                              backgroundColor: 'var(--vt-surface)',
                              border: '1px solid var(--vt-border)',
                              color: 'var(--vt-ink)',
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => fieldOpsActions.decideApproval(item.id, 'returned', noteById[item.id] || '')}
                            className="vt-tactile min-h-[42px] px-4 rounded-xl text-xs font-medium cursor-pointer"
                            style={{
                              backgroundColor: 'var(--vt-surface)',
                              border: '1px solid var(--vt-border)',
                              color: 'var(--vt-ink)',
                            }}
                          >
                            Return
                          </button>
                          <button
                            type="button"
                            onClick={() => fieldOpsActions.decideApproval(item.id, 'approved', noteById[item.id] || '')}
                            className="vt-tactile min-h-[42px] px-5 rounded-xl text-xs font-semibold cursor-pointer"
                            style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
                          >
                            Approve
                          </button>
                        </div>
                      ) : (
                        <div className="text-xs font-medium pt-2 border-t flex items-center justify-between" style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}>
                          <span className="capitalize">Status: {item.status}</span>
                          {item.decisionNote && <span>Note: {item.decisionNote}</span>}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* Right Rail: Site Gate QR + Immutable Audit Trail */}
          <aside className="lg:col-span-4 space-y-5">
            {/* Site Gate Zero-Login Deep Link Card */}
            <section className="vt-surface rounded-3xl p-6 space-y-4">
              <div className="border-b pb-3" style={{ borderColor: 'var(--vt-border)' }}>
                <div className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
                  Zero-Install Gate Entry
                </div>
                <h2 className="vt-display text-xl font-medium mt-0.5" style={{ color: 'var(--vt-ink)' }}>
                  Site Gate Link
                </h2>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <select
                  value={qrRole}
                  onChange={(e) => setQrRole(e.target.value as 'Supervisor' | 'Storekeeper' | 'Supplier')}
                  className="rounded-xl px-3 py-2 focus:outline-none cursor-pointer"
                  style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
                >
                  <option value="Supervisor">Supervisor</option>
                  <option value="Storekeeper">Storekeeper</option>
                  <option value="Supplier">Supplier</option>
                </select>
                <select
                  value={qrLang}
                  onChange={(e) => setQrLang(e.target.value as 'en' | 'te' | 'hi')}
                  className="rounded-xl px-3 py-2 focus:outline-none cursor-pointer"
                  style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
                >
                  <option value="te">తెలుగు (TE)</option>
                  <option value="hi">हिन्दी (HI)</option>
                  <option value="en">English (EN)</option>
                </select>
              </div>

              <div
                className="rounded-xl p-3 text-[11px] vt-num break-all leading-relaxed"
                style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-muted)' }}
              >
                {gateUrl}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyGateUrl}
                  className="vt-tactile min-h-[42px] px-3 rounded-xl text-xs font-semibold cursor-pointer"
                  style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
                >
                  {copiedLink ? 'Copied' : 'Copy Link'}
                </button>
                <a
                  href={gateUrl}
                  className="vt-tactile min-h-[42px] px-3 rounded-xl text-xs font-medium flex items-center justify-center"
                  style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
                >
                  Test Gate
                </a>
              </div>
              <p className="text-[11px] leading-relaxed" style={{ color: 'var(--vt-muted)' }}>
                Paste this URL into any free QR generator, laminate it, and mount it at the site gate for 1-scan Telugu access with zero password friction.
              </p>
            </section>

            {/* Audit Trail */}
            <section className="vt-surface rounded-3xl p-6 space-y-4">
              <div className="flex items-end justify-between border-b pb-3" style={{ borderColor: 'var(--vt-border)' }}>
                <h2 className="vt-display text-xl font-medium" style={{ color: 'var(--vt-ink)' }}>
                  Audit Trail
                </h2>
                <span className="vt-num text-[11px]" style={{ color: 'var(--vt-muted)' }}>
                  {ops.auditLog.length} {ops.auditLog.length === 1 ? 'event' : 'events'}
                </span>
              </div>

              <div className="space-y-3 max-h-[320px] overflow-y-auto pr-1">
                {ops.auditLog.slice(0, 12).map((entry) => (
                  <div key={entry.id} className="text-xs pb-2.5 border-b last:border-b-0" style={{ borderColor: 'var(--vt-border)' }}>
                    <div className="font-medium leading-snug" style={{ color: 'var(--vt-ink)' }}>
                      {entry.action}
                    </div>
                    <div className="text-[11px] mt-0.5 flex items-center justify-between gap-2" style={{ color: 'var(--vt-muted)' }}>
                      <span className="truncate">{entry.actor}</span>
                      <span className="vt-num shrink-0">{formatTimeAgo(entry.at)}</span>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </aside>
        </div>
        )}
      </div>

      {/* Stamped Proof Photo Lightbox */}
      {lightbox && lightbox.photoDataUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/80 p-4 flex items-center justify-center"
          onClick={() => setLightbox(null)}
        >
          <div
            className="vt-surface max-w-3xl w-full rounded-3xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <img src={lightbox.photoDataUrl} alt="Verified field proof" className="w-full max-h-[75vh] object-contain bg-black" />
            <div className="p-4 flex items-center justify-between gap-4 text-xs">
              <div>
                <div className="font-semibold" style={{ color: 'var(--vt-ink)' }}>
                  {lightbox.title}
                </div>
                <div style={{ color: 'var(--vt-muted)' }}>
                  {lightbox.from} · {lightbox.gpsLabel || 'Verified stamp'}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="vt-tactile px-4 py-2 rounded-xl font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      <WhatsAppFlexibleDrawer
        isOpen={showWhatsApp}
        onClose={() => setShowWhatsApp(false)}
        actorLabel="Owner / Admin"
      />
    </div>
  );
};
