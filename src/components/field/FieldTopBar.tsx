import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { UserRole } from '../../types';
import { FieldLang } from '../VoiceAperture';
import { FieldStudioCopy } from '../../data/i18n/fieldStudioCopy';
import type { SiteRecord } from '../../lib/fieldOpsStore';
import { SiteSwitcher } from '../SiteSwitcher';

export type FieldSectionId = 'overview' | 'crew' | 'materials' | 'deliveries' | 'tasks';

interface FieldTopBarProps {
  role: UserRole;
  activeSiteId: string;
  activeSiteName: string;
  sites: SiteRecord[];
  isOnline: boolean;
  theme: 'dark' | 'light';
  lang: FieldLang;
  copy: FieldStudioCopy;
  siteGateLocked: boolean;
  pendingCount: number;
  fieldSection: FieldSectionId;
  onSelectSite: (siteIdOrName: string) => void;
  onCreateSite: (name: string) => SiteRecord | null;
  onToggleTheme: () => void;
  onSelectLang: (lang: FieldLang) => void;
  onOpenWhatsApp: () => void;
  onSignOut: () => void;
  onOpenAdmin: () => void;
  onSelectSection: (section: FieldSectionId) => void;
}

const SECTION_TABS: ReadonlyArray<{ id: FieldSectionId; en: string; te: string; hi: string }> = [
  { id: 'overview', en: 'Overview', te: 'సారాంశం', hi: 'सारांश' },
  { id: 'crew', en: 'Crew', te: 'సిబ్బంది', hi: 'टीम' },
  { id: 'materials', en: 'Materials', te: 'సామగ్రి', hi: 'सामग्री' },
  { id: 'deliveries', en: 'Deliveries', te: 'డెలివరీలు', hi: 'डिलीवरी' },
  { id: 'tasks', en: 'My Work', te: 'నా పనులు', hi: 'मेरे काम' },
];

export const FieldTopBar: React.FC<FieldTopBarProps> = ({
  role,
  activeSiteId,
  activeSiteName,
  sites,
  isOnline,
  theme,
  lang,
  copy: c,
  siteGateLocked,
  pendingCount,
  fieldSection,
  onSelectSite,
  onCreateSite,
  onToggleTheme,
  onSelectLang,
  onOpenWhatsApp,
  onSignOut,
  onOpenAdmin,
  onSelectSection,
}) => (
  <>
    {/* Minimal Editorial Top Bar — zero admin dropdowns or jargon */}
    <header className="relative z-30 vt-surface rounded-2xl px-3.5 sm:px-6 py-3 sm:py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 lg:gap-4">
      <div className="flex items-center justify-between lg:justify-start gap-3 min-w-0">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="sm:w-5 sm:h-5">
              <path d="M4 20V7l8-4 8 4v13" />
              <path d="M4 20h16" />
              <path d="M9 20v-7h6v7" />
              <path d="M12 3v10" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 whitespace-nowrap">
              <span className="vt-display text-base sm:text-lg font-medium leading-none" style={{ color: 'var(--vt-ink)' }}>
                VT BuildOS
              </span>
              <span className="hidden lg:inline-block h-3.5 w-px" style={{ backgroundColor: 'var(--vt-border)' }} />
              <span className="hidden lg:inline-block text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--vt-muted)' }}>
                {role}
              </span>
            </div>
            <SiteSwitcher
              compact
              locked={siteGateLocked}
              statusOnline={isOnline}
              activeSiteId={activeSiteId}
              activeSiteName={activeSiteName}
              sites={sites}
              onSelectSite={onSelectSite}
              onCreateSite={onCreateSite}
              suffixLabel={!isOnline ? ' · Offline' : undefined}
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="lg:hidden vt-tactile w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--vt-bg)',
            border: '1px solid var(--vt-border)',
            color: 'var(--vt-ink)',
          }}
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>
      </div>

      <div className="flex items-center gap-2 w-full lg:w-auto">
        <div
          className="grid grid-cols-3 lg:inline-flex items-stretch h-9 lg:h-10 flex-1 lg:flex-none rounded-xl p-1 text-[11px] lg:text-xs font-medium"
          style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}
          role="group"
          aria-label="Language"
        >
          {(['en', 'te', 'hi'] as FieldLang[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onSelectLang(code)}
              className="vt-tactile h-full px-2 lg:px-2.5 rounded-lg cursor-pointer flex items-center justify-center whitespace-nowrap"
              style={
                lang === code
                  ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                  : { color: 'var(--vt-muted)' }
              }
            >
              {code === 'en' ? 'EN' : code === 'te' ? 'తెలుగు' : 'हिन्दी'}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          aria-label="Toggle theme"
          className="hidden lg:flex vt-tactile w-10 h-10 rounded-xl items-center justify-center cursor-pointer shrink-0"
          style={{
            backgroundColor: 'var(--vt-bg)',
            border: '1px solid var(--vt-border)',
            color: 'var(--vt-ink)',
          }}
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>

        <button
          type="button"
          onClick={onOpenWhatsApp}
          className="vt-tactile h-9 lg:h-10 px-2.5 lg:px-3.5 rounded-xl text-[11px] lg:text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
          style={{
            backgroundColor: 'var(--vt-bg)',
            border: '1px solid var(--vt-border)',
            color: 'var(--vt-ink)',
          }}
        >
          WhatsApp
        </button>

        {!siteGateLocked && (
          <>
            <button
              type="button"
              onClick={onSignOut}
              className="vt-tactile h-9 lg:h-10 px-2.5 lg:px-3.5 rounded-xl text-[11px] lg:text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--vt-bg)',
                border: '1px solid var(--vt-border)',
                color: 'var(--vt-ink)',
              }}
            >
              <span className="sm:hidden">Sign Out</span>
              <span className="hidden sm:inline">{c.switchRole}</span>
            </button>

            <button
              type="button"
              onClick={onOpenAdmin}
              className="vt-tactile min-h-[40px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer hidden sm:inline-flex items-center gap-2 whitespace-nowrap shrink-0"
              style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
            >
              <span>{c.commandBtn}</span>
              {pendingCount > 0 && (
                <span
                  className="vt-num px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none"
                  style={{ backgroundColor: 'var(--vt-danger)', color: '#ffffff' }}
                >
                  {pendingCount}
                </span>
              )}
            </button>
          </>
        )}
      </div>
    </header>

    {/* Role-Focused Section Switcher — single swipeable row on mobile */}
    <div className="relative sm:inline-block w-full sm:w-auto">
      <div
        className="flex sm:inline-flex flex-nowrap overflow-x-auto no-scrollbar rounded-xl p-1 pr-6 sm:pr-1 text-xs font-semibold w-full sm:w-auto gap-0.5"
        style={{
          backgroundColor: theme === 'dark' ? 'rgba(14, 14, 12, 0.92)' : 'rgba(244, 241, 236, 0.94)',
          backdropFilter: 'blur(20px)',
          border: '1px solid var(--vt-border-strong)',
        }}
        role="tablist"
        aria-label="Field Studio sections"
      >
        {SECTION_TABS.map((tab) => {
          const active = fieldSection === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onSelectSection(tab.id)}
              className="vt-tactile px-2.5 sm:px-4 py-2 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              style={
                active
                  ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                  : { color: 'var(--vt-muted)' }
              }
            >
              {tab[lang]}
            </button>
          );
        })}
      </div>
      <div
        aria-hidden="true"
        className="sm:hidden pointer-events-none absolute right-px top-1 bottom-1 w-7 rounded-r-xl"
        style={{
          background:
            theme === 'dark'
              ? 'linear-gradient(to right, rgba(14, 14, 12, 0), rgba(14, 14, 12, 0.94))'
              : 'linear-gradient(to right, rgba(244, 241, 236, 0), rgba(244, 241, 236, 0.96))',
        }}
      />
    </div>
  </>
);
