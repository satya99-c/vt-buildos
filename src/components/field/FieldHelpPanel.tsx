import React from 'react';
import { FieldLang } from '../VoiceAperture';
import { FieldStudioCopy } from '../../data/i18n/fieldStudioCopy';

interface FieldHelpPanelProps {
  lang: FieldLang;
  theme: 'dark' | 'light';
  copy: FieldStudioCopy;
  siteGateLocked: boolean;
  activeNav: string;
  onOpenWhatsApp: () => void;
  onSignOut: () => void;
  onOpenAdmin: () => void;
  onSelectNav: (id: string) => void;
}

export const FieldHelpPanel: React.FC<FieldHelpPanelProps> = ({
  lang,
  theme,
  copy: c,
  siteGateLocked,
  activeNav,
  onOpenWhatsApp,
  onSignOut,
  onOpenAdmin,
  onSelectNav,
}) => (
  <>
    {/* Quiet Help Strip */}
    <footer
      id="vt-section-help"
      className="vt-surface rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs"
    >
      <span style={{ color: 'var(--vt-muted)' }}>
        {lang === 'te'
          ? 'సహాయం కావాలా? ఏదైనా సమస్య ఉంటే అలర్ట్ బటన్ నొక్కండి లేదా అడ్మిన్‌ని సంప్రదించండి.'
          : lang === 'hi'
          ? 'मदद चाहिए? किसी भी समस्या पर अलर्ट दबाएँ या एडमिन से संपर्क करें।'
          : 'Need assistance? Tap Alert above or switch back to pick another workspace.'}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={onOpenWhatsApp}
          className="vt-tactile min-h-[40px] px-3.5 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap"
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
              className="vt-tactile min-h-[40px] px-4 rounded-xl font-medium cursor-pointer"
              style={{ border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              {c.switchRole}
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="vt-tactile min-h-[40px] px-4 rounded-xl font-semibold cursor-pointer sm:hidden"
              style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
            >
              {c.commandBtn}
            </button>
          </>
        )}
      </div>
    </footer>

    {/* Thumb-Friendly Mobile Bottom Navigation Bar */}
    <nav
      className="sm:hidden fixed bottom-3 left-3 right-3 z-40 rounded-2xl px-2 py-2 grid grid-cols-4 gap-1 shadow-2xl"
      style={{
        backgroundColor: theme === 'dark' ? 'rgba(14, 14, 12, 0.92)' : 'rgba(244, 241, 236, 0.94)',
        backdropFilter: 'blur(20px)',
        border: '1px solid var(--vt-border-strong)',
      }}
      aria-label="Field navigation"
    >
      {c.nav.map((item) => {
        const active = activeNav === item.id;
        return (
          <button
            key={item.id}
            type="button"
            onClick={() => onSelectNav(item.id)}
            className="vt-tactile min-h-[48px] rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer"
            style={
              active
                ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                : { color: 'var(--vt-muted)' }
            }
          >
            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  </>
);
