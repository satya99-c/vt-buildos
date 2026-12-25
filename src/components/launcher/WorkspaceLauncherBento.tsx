import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { UserRole } from '../../types';
import { FieldLang, speakInLanguage } from '../VoiceAperture';
import { InteractiveCard } from '../InteractiveCard';
import { ApprovalItem, AuditEntry } from '../../lib/fieldOpsStore';
import { LAUNCHER_PREVIEW_MAP, LAUNCHER_UI, LauncherCopy } from '../../data/i18n/launcherCopy';

const RoleIcon: React.FC<{ name: string }> = ({ name }) => {
  const props = {
    width: 24,
    height: 24,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  if (name === 'crew') {
    return (
      <svg {...props}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }
  if (name === 'stock') {
    return (
      <svg {...props}>
        <path d="m12 2 9 5-9 5-9-5 9-5z" />
        <path d="m3 12 9 5 9-5" />
        <path d="m3 17 9 5 9-5" />
      </svg>
    );
  }
  if (name === 'home') {
    return (
      <svg {...props}>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20h14V9.5" />
        <path d="M9.5 20v-6h5v6" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <rect x="2" y="6" width="13" height="10" rx="1" />
      <path d="M15 9h4l3 3v4h-7Z" />
      <circle cx="6.5" cy="18" r="2" />
      <circle cx="18.5" cy="18" r="2" />
    </svg>
  );
};

interface WorkspaceLauncherBentoProps {
  lang: FieldLang;
  copy: LauncherCopy;
  siteName: string;
  presentCrew: number;
  totalCrew: number;
  crewPct: number;
  cementBags: number;
  isLowCement: boolean;
  pendingApprovals: number;
  pendingDeliveries: number;
  topUrgent?: ApprovalItem;
  taskPct: number;
  photoCount: number;
  latestLogs: AuditEntry[];
  requiresAdminAuth: boolean;
  onPickRole: (role: UserRole, shell: 'user' | 'admin') => void;
  onQuickJump: (
    role: UserRole,
    shell: 'user' | 'admin',
    action: 'overview' | 'crew' | 'materials' | 'deliveries' | 'safety'
  ) => void;
}

const timeAgo = (iso: string) => {
  const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
  if (mins < 60) return `${mins}m`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h`;
  return `${Math.round(hrs / 24)}d`;
};

export const WorkspaceLauncherBento: React.FC<WorkspaceLauncherBentoProps> = ({
  lang,
  copy: c,
  siteName,
  presentCrew,
  totalCrew,
  crewPct,
  cementBags,
  isLowCement,
  pendingApprovals,
  pendingDeliveries,
  topUrgent,
  taskPct,
  photoCount,
  latestLogs,
  requiresAdminAuth,
  onPickRole,
  onQuickJump,
}) => {
  const [hoveredRole, setHoveredRole] = useState<string | null>(null);
  const ui = LAUNCHER_UI[lang];

  const spokeSummary =
    lang === 'te'
      ? `${siteName}. ${presentCrew} మంది పనిలో ఉన్నారు. ${cementBags} సిమెంట్ బస్తాలు. ${pendingDeliveries} డెలివరీలు పెండింగ్‌లో ఉన్నాయి.`
      : lang === 'hi'
      ? `${siteName}. ${presentCrew} मज़दूर साइट पर हैं। ${cementBags} सीमेंट बैग हैं। ${pendingDeliveries} डिलीवरी बाकी हैं।`
      : `${siteName}. ${presentCrew} of ${totalCrew} crew on site. ${cementBags} cement bags in stock. ${pendingDeliveries} deliveries waiting. Tap any action or role to begin.`;

  const quickActions: {
    id: 'overview' | 'crew' | 'deliveries' | 'safety';
    label: string;
    role: UserRole;
    shell: 'user' | 'admin';
    danger?: boolean;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'overview',
      label: lang === 'te' ? 'వాయిస్' : lang === 'hi' ? 'वॉइस' : 'Voice Log',
      role: 'Supervisor',
      shell: 'user',
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" x2="12" y1="19" y2="22" />
        </svg>
      ),
    },
    {
      id: 'crew',
      label: lang === 'te' ? 'హాజరు' : lang === 'hi' ? 'हाज़िरी' : 'Attendance',
      role: 'Supervisor',
      shell: 'user',
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <polyline points="9 11 12 14 22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      ),
    },
    {
      id: 'deliveries',
      label: lang === 'te' ? 'డెలివరీ' : lang === 'hi' ? 'डिलीवरी' : 'Deliveries',
      role: 'Supplier',
      shell: 'user',
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="2" y="7" width="13" height="9" rx="1" />
          <path d="M15 10h4l3 3v3h-7Z" />
          <circle cx="6.5" cy="18" r="2" />
          <circle cx="18.5" cy="18" r="2" />
        </svg>
      ),
    },
    {
      id: 'safety',
      label: lang === 'te' ? 'హెచ్చరిక' : lang === 'hi' ? 'अलर्ट' : 'Safety Flag',
      role: 'Supervisor',
      shell: 'user',
      danger: true,
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
          <path d="M12 9v4M12 17h.01" />
        </svg>
      ),
    },
  ];

  const supervisor = c.roles[0];
  const homeowner = c.roles[1];
  const supplier = c.roles[2];

  return (
    <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-6 pb-8 sm:pb-12 flex flex-col justify-center gap-4 sm:gap-6">
      {/* Hero + Live Site Pulse Strip */}
      <div className="space-y-3 vt-stagger" style={{ animationDelay: '110ms' }}>
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <span className="vt-live-dot shrink-0" aria-hidden="true" />
              <span className="vt-eyebrow text-[10px]">{c.eyebrow}</span>
            </div>
            <div className="flex items-center gap-2.5">
              <h1
                className="vt-display text-[1.7rem] sm:text-5xl font-normal leading-[1.06] text-balance"
                style={{ color: 'var(--vt-ink)' }}
              >
                {c.heading}
              </h1>
              <button
                type="button"
                onClick={() => speakInLanguage(spokeSummary, lang)}
                aria-label="Read live site summary aloud"
                title="Read live site summary"
                className="vt-tactile shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: 'var(--vt-surface)',
                  border: '1px solid var(--vt-border)',
                  color: 'var(--vt-brass)',
                }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="sm:w-[15px] sm:h-[15px]">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              </button>
            </div>
          </div>

          <div
            className="vt-surface inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full text-[11px] max-w-full"
            style={{ color: 'var(--vt-muted)' }}
          >
            <span className="truncate max-w-[148px] sm:max-w-[200px] font-medium" style={{ color: 'var(--vt-ink)' }}>
              {siteName}
            </span>
            <span className="h-3 w-px shrink-0" style={{ backgroundColor: 'var(--vt-border-strong)' }} />
            <span className="vt-num shrink-0" style={{ color: 'var(--vt-brass)' }}>
              {presentCrew}/{totalCrew} {ui.crew}
            </span>
            {pendingApprovals > 0 && (
              <>
                <span className="hidden sm:inline-block h-3 w-px shrink-0" style={{ backgroundColor: 'var(--vt-border-strong)' }} />
                <span className="hidden sm:inline vt-num shrink-0" style={{ color: 'var(--vt-ok)' }}>
                  {pendingApprovals} {ui.open}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* One-Tap Urgent Alert Banner */}
      {topUrgent && (
        <button
          type="button"
          onClick={() => onPickRole('Owner', 'admin')}
          className="vt-tactile vt-stagger w-full rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
          style={{
            animationDelay: '145ms',
            backgroundColor: 'var(--vt-danger-bg)',
            border: '1px solid var(--vt-danger-border)',
            backdropFilter: 'blur(14px)',
          }}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="w-2 h-2 rounded-full animate-pulse shrink-0" style={{ backgroundColor: 'var(--vt-danger)' }} />
            <span className="text-[10px] font-bold uppercase tracking-[0.12em] shrink-0" style={{ color: 'var(--vt-danger)' }}>
              {lang === 'te' ? 'అత్యవసరం' : lang === 'hi' ? 'ज़रूरी' : 'Urgent'}
            </span>
            <span className="text-xs truncate" style={{ color: 'var(--vt-ink)' }}>
              {topUrgent.title}
            </span>
          </div>
          <span className="vt-num text-[10px] shrink-0 inline-flex items-center gap-1" style={{ color: 'var(--vt-danger)' }}>
            {timeAgo(topUrgent.createdAt)}
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M5 12h14M13 5l7 7-7 7" />
            </svg>
          </span>
        </button>
      )}

      {/* Instant 1-Tap Quick-Action Rail */}
      <div className="grid grid-cols-4 gap-2 vt-stagger" style={{ animationDelay: '165ms' }}>
        {quickActions.map((qa) => (
          <button
            key={qa.id}
            type="button"
            onClick={() => onQuickJump(qa.role, qa.shell, qa.id)}
            className="vt-tactile vt-surface rounded-xl px-2 py-2.5 flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 cursor-pointer"
            style={
              qa.danger
                ? {
                    backgroundColor: 'var(--vt-danger-bg)',
                    borderColor: 'var(--vt-danger-border)',
                    color: 'var(--vt-danger)',
                  }
                : { color: 'var(--vt-ink)' }
            }
          >
            <span className="shrink-0" style={{ color: qa.danger ? 'var(--vt-danger)' : 'var(--vt-brass)' }}>
              {qa.icon}
            </span>
            <span className="text-[10px] sm:text-xs font-semibold truncate max-w-full">
              {qa.label}
            </span>
          </button>
        ))}
      </div>

      {/* Asymmetric Editorial Bento */}
      <div className="grid grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3 w-full">
        <div className="col-span-2 lg:col-span-12 vt-stagger" style={{ animationDelay: '180ms' }}>
          <InteractiveCard
            onClick={() => onPickRole(supervisor.role, supervisor.shell)}
            onMouseEnter={() => setHoveredRole(supervisor.role)}
            onMouseLeave={() => setHoveredRole(null)}
            className="w-full h-full rounded-2xl p-4 sm:p-5 min-h-[108px] sm:min-h-[136px] text-left"
            accentBorder="var(--vt-brass)"
          >
            <div className="flex items-start justify-between gap-3 w-full">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105"
                  style={{
                    backgroundColor: 'var(--vt-brass-soft)',
                    border: '1px solid rgba(201, 169, 116, 0.28)',
                    color: 'var(--vt-brass)',
                  }}
                >
                  <RoleIcon name={supervisor.icon} />
                </div>
                <div className="min-w-0">
                  <div className="text-[10px] uppercase tracking-[0.14em] font-semibold" style={{ color: 'var(--vt-brass)' }}>
                    {supervisor.tag}
                  </div>
                  <div className="vt-display text-lg sm:text-2xl font-medium leading-tight truncate" style={{ color: 'var(--vt-ink)' }}>
                    {supervisor.title}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <span
                  className="hidden sm:inline-flex vt-num shrink-0 px-2.5 py-1 rounded-full text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--vt-surface-soft)',
                    border: '1px solid var(--vt-border)',
                    color: isLowCement ? 'var(--vt-warn)' : 'var(--vt-brass)',
                  }}
                >
                  {cementBags} {isLowCement ? ui.low : ui.bags}
                </span>
                <span
                  className="vt-num shrink-0 px-2.5 py-1 rounded-full text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--vt-surface-soft)',
                    border: '1px solid var(--vt-border)',
                    color: 'var(--vt-ok)',
                  }}
                >
                  {String(presentCrew).padStart(2, '0')}/{String(totalCrew).padStart(2, '0')} {ui.live}
                </span>
              </div>
            </div>

            <div className="mt-3 sm:mt-4 flex items-center justify-between gap-2">
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] sm:text-xs truncate" style={{ color: 'var(--vt-muted)' }}>
                    {supervisor.desc}
                  </span>
                  <span className="vt-num text-[10px] shrink-0" style={{ color: 'var(--vt-ok)' }}>
                    {crewPct}%
                  </span>
                </div>
                <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--vt-surface-soft)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(10, crewPct)}%`, backgroundColor: 'var(--vt-ok)' }}
                  />
                </div>
              </div>
              <span
                className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold transition-transform duration-200 group-hover:translate-x-1"
                style={{ color: 'var(--vt-brass)' }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                  <path d="M5 12h14M13 5l7 7-7 7" />
                </svg>
              </span>
            </div>
          </InteractiveCard>
        </div>

        <div className="col-span-1 lg:col-span-6 vt-stagger" style={{ animationDelay: '260ms' }}>
          <InteractiveCard
            onClick={() => onPickRole(homeowner.role, homeowner.shell)}
            onMouseEnter={() => setHoveredRole(homeowner.role)}
            onMouseLeave={() => setHoveredRole(null)}
            className="w-full h-full rounded-2xl p-3.5 sm:p-5 min-h-[126px] sm:min-h-[136px] text-left"
          >
            <div className="flex items-start justify-between w-full gap-2">
              <div
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-300 group-hover:text-[var(--vt-brass)]"
                style={{
                  backgroundColor: 'var(--vt-surface-soft)',
                  border: '1px solid var(--vt-border)',
                  color: 'var(--vt-ink)',
                }}
              >
                <RoleIcon name={homeowner.icon} />
              </div>
              <span className="vt-num text-[11px] font-semibold" style={{ color: 'var(--vt-ok)' }}>
                {taskPct}%
              </span>
            </div>

            <div className="mt-3 sm:mt-4 space-y-1.5">
              <div>
                <div className="vt-display text-[1rem] sm:text-xl font-medium leading-tight" style={{ color: 'var(--vt-ink)' }}>
                  {homeowner.title}
                </div>
                <div className="text-[11px] leading-snug" style={{ color: 'var(--vt-muted)' }}>
                  {homeowner.desc}
                </div>
              </div>
              <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--vt-surface-soft)' }}>
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${Math.max(12, taskPct)}%`, backgroundColor: 'var(--vt-brass)' }}
                />
              </div>
            </div>
          </InteractiveCard>
        </div>

        <div className="col-span-1 lg:col-span-6 vt-stagger" style={{ animationDelay: '320ms' }}>
          <InteractiveCard
            onClick={() => onPickRole(supplier.role, supplier.shell)}
            onMouseEnter={() => setHoveredRole(supplier.role)}
            onMouseLeave={() => setHoveredRole(null)}
            className="w-full h-full rounded-2xl p-3.5 sm:p-5 min-h-[126px] sm:min-h-[136px] text-left"
          >
            <div className="flex items-start justify-between w-full gap-2">
              <div
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-300 group-hover:text-[var(--vt-brass)]"
                style={{
                  backgroundColor: 'var(--vt-surface-soft)',
                  border: '1px solid var(--vt-border)',
                  color: 'var(--vt-ink)',
                }}
              >
                <RoleIcon name={supplier.icon} />
              </div>
              <span
                className="vt-num px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full text-[10px] font-semibold whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--vt-surface-soft)',
                  border: '1px solid var(--vt-border)',
                  color: pendingDeliveries > 0 ? 'var(--vt-warn)' : 'var(--vt-muted)',
                }}
              >
                {pendingDeliveries > 0 ? `${pendingDeliveries} ${ui.due}` : ui.gateOpen}
              </span>
            </div>

            <div className="mt-3 sm:mt-4 space-y-1">
              <div className="vt-display text-[1rem] sm:text-xl font-medium leading-tight" style={{ color: 'var(--vt-ink)' }}>
                {supplier.title}
              </div>
              <div className="text-[11px] leading-snug" style={{ color: 'var(--vt-muted)' }}>
                {supplier.desc}
              </div>
            </div>

            <div className="hidden sm:flex items-center gap-3 mt-3 pt-2.5 border-t text-[11px]" style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}>
              <span className="vt-num">{photoCount} {ui.proofPhotos}</span>
              <span>·</span>
              <span className="truncate">{ui.supplierHint}</span>
            </div>
          </InteractiveCard>
        </div>
      </div>

      {/* Executive Command Entry */}
      <div
        className="pt-2.5 sm:pt-3.5 w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 sm:border-t vt-stagger"
        style={{ borderColor: 'var(--vt-border)', animationDelay: '430ms' }}
      >
        <span
          key={hoveredRole || 'idle'}
          className="hidden sm:inline text-xs text-left transition-all duration-300 vt-reveal"
          style={{ color: hoveredRole ? 'var(--vt-brass)' : 'var(--vt-muted)' }}
        >
          {hoveredRole ? LAUNCHER_PREVIEW_MAP[lang][hoveredRole] : ui.idleHint}
        </span>
        <button
          type="button"
          onClick={() => onPickRole('Owner', 'admin')}
          className="group vt-tactile w-full sm:w-auto min-h-[42px] px-5 rounded-xl font-semibold text-[11px] uppercase tracking-[0.12em] cursor-pointer flex items-center justify-center gap-2.5 whitespace-nowrap hover:shadow-lg"
          style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
        >
          <span>
            <span className="sm:hidden">
              {lang === 'te' ? 'కమాండ్ సూట్' : lang === 'hi' ? 'कमांड सूट' : 'Command Suite'}
            </span>
            <span className="hidden sm:inline">{c.adminLink}</span>
          </span>
          {requiresAdminAuth && (
            <Lock className="w-3.5 h-3.5 shrink-0 opacity-85" aria-label="Protected by sign-in or PIN" />
          )}
          {pendingApprovals > 0 && (
            <span
              className="vt-num px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none"
              style={{ backgroundColor: 'var(--vt-brass)', color: '#080808' }}
            >
              {pendingApprovals}
            </span>
          )}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="shrink-0 transition-transform duration-200 group-hover:translate-x-1">
            <path d="M5 12h14M13 5l7 7-7 7" />
          </svg>
        </button>
      </div>

      {/* Live Site Activity Pulse Ticker */}
      {latestLogs.length > 0 && (
        <div
          className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[10px] sm:text-[11px] px-1 vt-stagger"
          style={{ color: 'var(--vt-muted)', animationDelay: '480ms' }}
        >
          <div className="flex items-center gap-2 min-w-0 truncate">
            <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--vt-brass)' }} />
            <span className="truncate">
              <strong className="font-semibold" style={{ color: 'var(--vt-ink)' }}>{latestLogs[0].actor}</strong> · {latestLogs[0].action}
            </span>
            <span className="vt-num shrink-0 opacity-70">{timeAgo(latestLogs[0].at)}</span>
          </div>
          {latestLogs[1] && (
            <div className="hidden sm:flex items-center gap-2 min-w-0 truncate opacity-75">
              <span className="truncate">
                {latestLogs[1].actor} · {latestLogs[1].action}
              </span>
              <span className="vt-num shrink-0">{timeAgo(latestLogs[1].at)}</span>
            </div>
          )}
        </div>
      )}
    </main>
  );
};
