import React, { useState } from 'react';
import { signOutAll } from '../lib/authService';
import { Sun, Moon } from 'lucide-react';
import { useFieldOps, getSiteMilestoneStats } from '../lib/fieldOpsStore';
import { FieldLang, speakInLanguage } from './VoiceAperture';

interface HomeownerPortalAtelierProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  lang: FieldLang;
  onSelectLang: (lang: FieldLang) => void;
  onSwitchRole: () => void;
  onOpenAdmin: () => void;
}

const STAGES = [
  { en: 'Foundation', te: 'పునాది', hi: 'नींव' },
  { en: 'Structure', te: 'నిర్మాణం', hi: 'ढाँचा' },
  { en: 'Roof Slab', te: 'స్లాబ్', hi: 'छत स्लैब' },
  { en: 'Finishing', te: 'ఫినిషింగ్', hi: 'फ़िनिशिंग' },
  { en: 'Handover', te: 'అప్పగింత', hi: 'हैंडओवर' },
];

export const HomeownerPortalAtelier: React.FC<HomeownerPortalAtelierProps> = ({
  theme,
  onToggleTheme,
  lang,
  onSelectLang,
  onSwitchRole,
  onOpenAdmin,
}) => {
  const ops = useFieldOps();
  const milestoneStats = getSiteMilestoneStats(ops.milestones, ops.siteName);
  const doneCount = milestoneStats.completed;
  const totalCount = milestoneStats.total;
  const pct = milestoneStats.pct;
  const stampedPhotos = ops.approvals.filter((a) => Boolean(a.photoDataUrl)).slice(0, 3);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleShareLink = async () => {
    try {
      const url = `${window.location.origin}/?mode=user&role=Customer&site=${encodeURIComponent(ops.siteName)}`;
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2400);
    } catch {
      // ignore
    }
  };

  const heading =
    lang === 'te' ? 'మీ ఇంటి నిర్మాణ ప్రయాణం.' : lang === 'hi' ? 'आपके घर की निर्माण यात्रा।' : 'Your home, transparently built.';

  return (
    <div className="min-h-screen vt-arch-grid pb-16">
      <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 space-y-6">
        <header className="vt-surface rounded-2xl px-4 sm:px-6 py-3.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <path d="M3 10.5 12 3l9 7.5" />
                <path d="M5 9.5V20h14V9.5" />
                <path d="M9.5 20v-6h5v6" />
              </svg>
            </div>
            <div className="min-w-0">
              <div className="vt-display text-lg font-medium leading-none truncate" style={{ color: 'var(--vt-ink)' }}>
                VT Homeowner
              </div>
              <div className="text-xs mt-1 truncate" style={{ color: 'var(--vt-muted)' }}>
                {ops.siteName}
              </div>
            </div>
          </div>

          <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-2 w-full sm:w-auto">
            <div className="inline-flex rounded-xl p-1 text-xs font-medium" style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}>
              {(['en', 'te', 'hi'] as FieldLang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onSelectLang(code)}
                  className="vt-tactile px-2.5 py-1.5 rounded-lg cursor-pointer"
                  style={lang === code ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' } : { color: 'var(--vt-muted)' }}
                >
                  {code === 'en' ? 'EN' : code === 'te' ? 'తెలుగు' : 'हिन्दी'}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="vt-tactile w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
              style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => void handleShareLink()}
              className="vt-tactile min-h-[40px] px-3.5 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
              style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              {copiedLink ? 'Link Copied' : 'Share Link'}
            </button>
            <button
              type="button"
              onClick={() => { void signOutAll(); onSwitchRole(); }}
              className="vt-tactile min-h-[40px] px-3.5 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
              style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="vt-tactile min-h-[40px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer hidden sm:inline-flex items-center"
              style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
            >
              Command
            </button>
          </div>
        </header>

        {/* Hero Progress Rail */}
        <section className="vt-surface rounded-3xl p-6 sm:p-10 space-y-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <div className="text-xs uppercase tracking-[0.18em]" style={{ color: 'var(--vt-muted)' }}>
                Client Transparency · Issue #10
              </div>
              <div className="flex items-start gap-3">
                <h1 className="vt-display text-3xl sm:text-5xl font-normal leading-[1.08]" style={{ color: 'var(--vt-ink)' }}>
                  {heading}
                </h1>
                <button
                  type="button"
                  onClick={() => speakInLanguage(`${heading} ${pct}% complete.`, lang)}
                  aria-label="Read aloud"
                  className="vt-tactile shrink-0 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
                  style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  </svg>
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <a
                href="tel:+917550372193"
                className="vt-tactile min-h-[48px] px-5 rounded-xl text-xs font-medium flex items-center gap-2 border"
                style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
              >
                Call Engineer
              </a>
              <a
                href="https://wa.me/917550372193"
                target="_blank"
                rel="noreferrer"
                className="vt-tactile min-h-[48px] px-5 rounded-xl text-xs font-semibold flex items-center gap-2"
                style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
              >
                WhatsApp
              </a>
            </div>
          </div>

          <div className="rounded-3xl p-6 space-y-5" style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}>
            <div className="flex items-baseline justify-between">
              <span className="text-xs uppercase tracking-[0.14em]" style={{ color: 'var(--vt-muted)' }}>
                Overall Progress · {doneCount}/{totalCount} milestones verified
              </span>
              <span className="vt-num text-3xl sm:text-4xl font-semibold" style={{ color: 'var(--vt-ink)' }}>
                {pct}%
              </span>
            </div>
            <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--vt-border)' }}>
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${pct}%`, backgroundColor: 'var(--vt-accent)' }}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-3 sm:gap-2 pt-2 text-left sm:text-center">
              {STAGES.map((stage, i) => (
                <div key={stage.en} className="flex sm:flex-col items-center gap-3 sm:gap-2">
                  <div
                    className="w-3 h-3 rounded-full shrink-0 sm:mx-auto"
                    style={{
                      backgroundColor:
                        i < 2 ? 'var(--vt-accent)' : i === 2 ? 'var(--vt-warn)' : 'var(--vt-border-strong)',
                    }}
                  />
                  <div
                    className="text-xs leading-tight"
                    style={{ color: i <= 2 ? 'var(--vt-ink)' : 'var(--vt-muted)', fontWeight: i <= 2 ? 600 : 400 }}
                  >
                    {stage[lang]}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Escrow Financial Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="rounded-2xl p-5 space-y-1" style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}>
              <div className="text-xs uppercase tracking-[0.12em]" style={{ color: 'var(--vt-muted)' }}>
                Total Contract
              </div>
              <div className="vt-num text-2xl font-semibold" style={{ color: 'var(--vt-ink)' }}>
                ₹1.82 Cr
              </div>
            </div>
            <div className="rounded-2xl p-5 space-y-1" style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}>
              <div className="text-xs uppercase tracking-[0.12em]" style={{ color: 'var(--vt-muted)' }}>
                Paid to Date
              </div>
              <div className="vt-num text-2xl font-semibold" style={{ color: 'var(--vt-ok)' }}>
                ₹1.04 Cr
              </div>
            </div>
            <div className="rounded-2xl p-5 space-y-1" style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}>
              <div className="text-xs uppercase tracking-[0.12em] whitespace-nowrap" style={{ color: 'var(--vt-muted)' }}>
                Remaining (Locked)
              </div>
              <div className="vt-num text-2xl font-semibold" style={{ color: 'var(--vt-ink)' }}>
                ₹78.0 L
              </div>
            </div>
          </div>
        </section>

        {/* Verified Stamped Photo Timeline */}
        <section className="vt-surface rounded-3xl p-6 sm:p-8 space-y-4">
          <div className="border-b pb-3" style={{ borderColor: 'var(--vt-border)' }}>
            <div className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
              Verified Field Journal
            </div>
            <h2 className="vt-display text-2xl font-medium mt-0.5" style={{ color: 'var(--vt-ink)' }}>
              Latest Site Proof
            </h2>
          </div>

          {stampedPhotos.length === 0 ? (
            <div
              className="rounded-2xl p-8 text-center text-sm"
              style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-muted)' }}
            >
              Stamped progress photos captured in Field Studio will appear here automatically.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {stampedPhotos.map((p) => (
                <div key={p.id} className="rounded-2xl overflow-hidden border" style={{ borderColor: 'var(--vt-border)', backgroundColor: 'var(--vt-bg)' }}>
                  <img src={p.photoDataUrl} alt={p.title} className="w-full h-44 object-cover" />
                  <div className="p-3 text-xs space-y-0.5">
                    <div className="font-semibold truncate" style={{ color: 'var(--vt-ink)' }}>{p.title}</div>
                    <div className="truncate" style={{ color: 'var(--vt-muted)' }}>{p.gpsLabel || p.site}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
