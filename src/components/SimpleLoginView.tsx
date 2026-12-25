import React, { useState } from 'react';
import { Sun, Moon, CalendarCheck, LogIn } from 'lucide-react';
import { UserRole } from '../types';
import { FieldLang } from './VoiceAperture';
import { useFieldOps, getSiteMilestoneStats } from '../lib/fieldOpsStore';
import { useAuthStatus } from '../lib/authService';
import { BookDemoModal } from './BookDemoModal';
import { UserLoginModal } from './UserLoginModal';
import { LAUNCHER_COPY } from '../data/i18n/launcherCopy';
import { PublicHomepageSection } from './launcher/PublicHomepageSection';
import { WorkspaceLauncherBento } from './launcher/WorkspaceLauncherBento';

interface SimpleLoginViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  lang: FieldLang;
  onSelectLang: (lang: FieldLang) => void;
  onPickRole: (role: UserRole, shell: 'user' | 'admin') => void;
  onQuickJump?: (
    role: UserRole,
    shell: 'user' | 'admin',
    action: 'overview' | 'crew' | 'materials' | 'deliveries' | 'safety'
  ) => void;
}

export const SimpleLoginView: React.FC<SimpleLoginViewProps> = ({
  theme,
  onToggleTheme,
  lang,
  onSelectLang,
  onPickRole,
  onQuickJump,
}) => {
  const c = LAUNCHER_COPY[lang];
  const ops = useFieldOps();
  const auth = useAuthStatus();
  const privateGateActive = auth.privateMode && !auth.approvedUser;
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginMode, setLoginMode] = useState<'signin' | 'request'>('signin');
  const [loginRole, setLoginRole] = useState<UserRole>('Supervisor');

  const presentCrew = ops.workers.filter((w) => w.status !== 'A').length;
  const totalCrew = ops.workers.length;
  const crewPct = totalCrew > 0 ? Math.round((presentCrew / totalCrew) * 100) : 0;
  const cementBags = ops.materials[0]?.closingStock ?? 0;
  const isLowCement = cementBags < 50;
  const pendingItems = ops.approvals.filter((a) => a.status === 'pending');
  const pendingApprovals = pendingItems.length;
  const topUrgent = pendingItems.find((a) => a.urgent);
  const pendingDeliveries = pendingItems.filter((a) => a.kind === 'Delivery').length;
  const milestoneStats = getSiteMilestoneStats(ops.milestones, ops.siteName);
  const doneTasks = ops.tasks.filter((t) => t.done).length;
  const taskPct =
    milestoneStats.total > 0
      ? milestoneStats.pct
      : ops.tasks.length > 0
      ? Math.round((doneTasks / ops.tasks.length) * 100)
      : 0;
  const latestLogs = ops.auditLog.slice(0, 2);

  const jump = (
    role: UserRole,
    shell: 'user' | 'admin',
    action: 'overview' | 'crew' | 'materials' | 'deliveries' | 'safety'
  ) => {
    if (onQuickJump) onQuickJump(role, shell, action);
    else onPickRole(role, shell);
  };

  return (
    <div className="min-h-screen vt-arch-grid flex flex-col">
      {/* Minimal Editorial Header — single crisp row on both phone and desktop */}
      <header
        className="max-w-4xl w-full mx-auto px-5 sm:px-6 pt-5 pb-2 sm:py-6 flex items-center justify-between gap-2 vt-stagger"
        style={{ animationDelay: '40ms' }}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="sm:w-[18px] sm:h-[18px]">
              <path d="M4 20V7l8-4 8 4v13" />
              <path d="M4 20h16" />
              <path d="M9 20v-7h6v7" />
              <path d="M12 3v10" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="vt-display text-[15px] sm:text-base font-medium leading-none truncate" style={{ color: 'var(--vt-ink)' }}>
              VT BuildOS
            </div>
            <div className="hidden sm:block text-[10px] uppercase tracking-[0.16em] mt-1" style={{ color: 'var(--vt-muted)' }}>
              Construction OS
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setLoginRole('Supervisor');
              setLoginMode('signin');
              setShowLoginModal(true);
            }}
            aria-label="Sign In"
            className="vt-tactile inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
          >
            <LogIn className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Sign In</span>
          </button>

          <button
            type="button"
            onClick={() => setShowDemoModal(true)}
            aria-label={lang === 'te' ? 'డెమో బుక్ చేయండి' : lang === 'hi' ? 'डेमो बुक करें' : 'Book a Demo'}
            className="vt-tactile inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl text-[11px] font-semibold cursor-pointer border whitespace-nowrap"
            style={{
              backgroundColor: 'var(--vt-surface)',
              borderColor: 'var(--vt-border-strong)',
              color: 'var(--vt-ink)',
            }}
          >
            <CalendarCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--vt-brass)' }} />
            <span className="hidden sm:inline">
              {lang === 'te' ? 'డెమో బుక్ చేయండి' : lang === 'hi' ? 'डेमो बुक करें' : 'Book a Demo'}
            </span>
          </button>

          <div
            className="inline-flex items-stretch h-8 sm:h-9 rounded-xl p-0.5 sm:p-1 text-[10px] sm:text-[11px] font-medium"
            style={{ backgroundColor: 'var(--vt-surface)', border: '1px solid var(--vt-border)' }}
            role="group"
            aria-label="Language"
          >
            {(['en', 'te', 'hi'] as FieldLang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onSelectLang(code)}
                className="vt-tactile h-full px-2 sm:px-2.5 rounded-lg cursor-pointer flex items-center justify-center"
                style={
                  lang === code
                    ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                    : { color: 'var(--vt-muted)' }
                }
              >
                <span className="sm:hidden">{code === 'en' ? 'EN' : code === 'te' ? 'తె' : 'हि'}</span>
                <span className="hidden sm:inline">{code === 'en' ? 'EN' : code === 'te' ? 'తెలుగు' : 'हिन्दी'}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="vt-tactile w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--vt-surface)',
              border: '1px solid var(--vt-border)',
              color: 'var(--vt-ink)',
            }}
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>
        </div>
      </header>

      {privateGateActive ? (
        <PublicHomepageSection
          lang={lang}
          onOpenSignIn={() => {
            setLoginMode('signin');
            setShowLoginModal(true);
          }}
          onOpenSignUp={() => {
            setLoginMode('request');
            setShowLoginModal(true);
          }}
          onOpenDemo={() => setShowDemoModal(true)}
        />
      ) : (
        <WorkspaceLauncherBento
          lang={lang}
          copy={c}
          siteName={ops.siteName}
          presentCrew={presentCrew}
          totalCrew={totalCrew}
          crewPct={crewPct}
          cementBags={cementBags}
          isLowCement={isLowCement}
          pendingApprovals={pendingApprovals}
          pendingDeliveries={pendingDeliveries}
          topUrgent={topUrgent}
          taskPct={taskPct}
          photoCount={ops.photoCount}
          latestLogs={latestLogs}
          requiresAdminAuth={auth.requiresAdminAuth}
          onPickRole={onPickRole}
          onQuickJump={jump}
        />
      )}

      {showDemoModal && <BookDemoModal lang={lang} onClose={() => setShowDemoModal(false)} />}
      {showLoginModal && (
        <UserLoginModal
          initialRole={loginRole}
          initialMode={loginMode}
          lang={lang}
          siteName={ops.siteName}
          onClose={() => setShowLoginModal(false)}
          onSuccess={(role, shell) => {
            setShowLoginModal(false);
            onPickRole(role, shell);
          }}
        />
      )}
    </div>
  );
};
