import React from 'react';
import { FieldLang, VoiceAperture, speakInLanguage } from '../VoiceAperture';
import { InteractiveCard } from '../InteractiveCard';
import { parseVoiceCommand } from '../../lib/voiceRollParser';
import { WorkerAttendance, InventoryItem } from '../../types';
import { FieldStudioCopy } from '../../data/i18n/fieldStudioCopy';

interface FieldHeroAndPillarsProps {
  lang: FieldLang;
  copy: FieldStudioCopy;
  showHero: boolean;
  workers: WorkerAttendance[];
  materials: InventoryItem[];
  presentCount: number;
  cementStock: number;
  photoCount: number;
  stamping: boolean;
  onExecutePhrase: (phrase: string) => void;
  onVoiceConfirm: (transcript: string) => void;
  onOpenCrew: () => void;
  onOpenMaterials: () => void;
  onOpenCapture: () => void;
  onOpenSafety: () => void;
}

export const FieldHeroAndPillars: React.FC<FieldHeroAndPillarsProps> = ({
  lang,
  copy: c,
  showHero,
  workers,
  materials,
  presentCount,
  cementStock,
  photoCount,
  stamping,
  onExecutePhrase,
  onVoiceConfirm,
  onOpenCrew,
  onOpenMaterials,
  onOpenCapture,
  onOpenSafety,
}) => (
  <>
    {showHero && (
      <section className="vt-surface rounded-2xl sm:rounded-3xl p-4 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-center relative overflow-hidden">
        <div className="hidden sm:block absolute top-4 left-4 w-3 h-3 border-t border-l opacity-30" style={{ borderColor: 'var(--vt-muted)' }} />
        <div className="hidden sm:block absolute top-4 right-4 w-3 h-3 border-t border-r opacity-30" style={{ borderColor: 'var(--vt-muted)' }} />
        <div className="hidden sm:block absolute bottom-4 left-4 w-3 h-3 border-b border-l opacity-30" style={{ borderColor: 'var(--vt-muted)' }} />
        <div className="hidden sm:block absolute bottom-4 right-4 w-3 h-3 border-b border-r opacity-30" style={{ borderColor: 'var(--vt-muted)' }} />

        <div className="md:col-span-7 space-y-2.5 sm:space-y-5">
          <div className="flex items-center gap-3">
            <span className="vt-eyebrow text-[10px] sm:text-[11px]">{c.eyebrow}</span>
            <span className="h-px w-10 sm:w-12" style={{ backgroundColor: 'var(--vt-brass)', opacity: 0.55 }} />
          </div>

          <div className="flex items-start justify-between gap-3 sm:gap-4">
            <h1 className="vt-display text-[1.55rem] sm:text-4xl font-normal leading-[1.08] text-balance" style={{ color: 'var(--vt-ink)' }}>
              {c.greeting}
            </h1>
            <button
              type="button"
              onClick={() => speakInLanguage(c.greeting, lang)}
              aria-label="Read aloud"
              className="vt-tactile shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: 'var(--vt-bg)',
                border: '1px solid var(--vt-border)',
                color: 'var(--vt-ink)',
              }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="sm:w-[18px] sm:h-[18px]">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            </button>
          </div>

          <p className="text-[13px] sm:text-base max-w-md leading-relaxed text-pretty" style={{ color: 'var(--vt-muted)' }}>
            {c.voiceHint}
          </p>

          <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar gap-2 pt-0.5 sm:pt-1 -mx-1 px-1">
            {[
              'All came except Raju half day',
              '10 cement bags came',
              'Loose wire danger 2nd floor',
            ].map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => onExecutePhrase(phrase)}
                className="vt-tactile px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                style={{
                  backgroundColor: 'var(--vt-bg)',
                  border: '1px solid var(--vt-border)',
                  color: 'var(--vt-ink)',
                }}
              >
                “{phrase}”
              </button>
            ))}
          </div>
        </div>

        <div className="md:col-span-5 vt-spotlight rounded-full p-1 sm:p-2">
          <VoiceAperture
            lang={lang}
            label={c.speak}
            listeningText={c.listening}
            confirmText={c.confirm}
            retryText={c.retry}
            sampleTranscript={c.sampleTranscript}
            helperText={c.helper}
            previewIntent={(tr) => parseVoiceCommand(tr, workers, materials).summary}
            onConfirm={onVoiceConfirm}
          />
        </div>
      </section>
    )}

    <section className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
      <InteractiveCard onClick={onOpenCrew} className="rounded-2xl p-4 min-h-[104px] sm:min-h-[114px] text-left">
        <div className="flex items-center justify-between w-full">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="transition-colors duration-300 group-hover:text-[var(--vt-brass)]">
            <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
            <circle cx="9" cy="7" r="4" />
            <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
            <path d="M16 3.13a4 4 0 0 1 0 7.75" />
          </svg>
          <span className="vt-num text-xs" style={{ color: 'var(--vt-muted)' }}>
            {String(presentCount).padStart(2, '0')} / {String(workers.length).padStart(2, '0')}
          </span>
        </div>
        <div>
          <div className="vt-display text-xl font-medium" style={{ color: 'var(--vt-ink)' }}>
            {c.cards.crew}
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--vt-muted)' }}>
            {c.cards.crewSub}
          </div>
        </div>
      </InteractiveCard>

      <InteractiveCard onClick={onOpenMaterials} className="rounded-2xl p-4 min-h-[104px] sm:min-h-[114px] text-left">
        <div className="flex items-center justify-between w-full">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="transition-colors duration-300 group-hover:text-[var(--vt-brass)]">
            <path d="m12 2 9 5-9 5-9-5 9-5z" />
            <path d="m3 12 9 5 9-5" />
            <path d="m3 17 9 5 9-5" />
          </svg>
          <span className="vt-num text-xs" style={{ color: 'var(--vt-muted)' }}>
            {cementStock} {lang === 'te' ? 'బస్తాలు' : lang === 'hi' ? 'बैग' : 'bags'}
          </span>
        </div>
        <div>
          <div className="vt-display text-xl font-medium" style={{ color: 'var(--vt-ink)' }}>
            {c.cards.materials}
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--vt-muted)' }}>
            {c.cards.materialsSub}
          </div>
        </div>
      </InteractiveCard>

      <InteractiveCard onClick={onOpenCapture} className="rounded-2xl p-4 min-h-[104px] sm:min-h-[114px] text-left">
        <div className="flex items-center justify-between w-full">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="transition-colors duration-300 group-hover:text-[var(--vt-brass)]">
            <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
            <circle cx="12" cy="13" r="3" />
          </svg>
          <span className="vt-num text-xs" style={{ color: 'var(--vt-muted)' }}>
            {stamping ? 'Stamping…' : photoCount > 0 ? `${photoCount}` : lang === 'te' ? '1 ట్యాప్' : lang === 'hi' ? '1 टैप' : 'GPS Proof'}
          </span>
        </div>
        <div>
          <div className="vt-display text-xl font-medium" style={{ color: 'var(--vt-ink)' }}>
            {c.cards.capture}
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--vt-muted)' }}>
            {c.cards.captureSub}
          </div>
        </div>
      </InteractiveCard>

      <InteractiveCard
        onClick={onOpenSafety}
        className="rounded-2xl p-4 min-h-[104px] sm:min-h-[114px] text-left"
        style={{ borderColor: 'var(--vt-danger)' }}
        accentBorder="var(--vt-danger)"
      >
        <div className="flex items-center justify-between w-full">
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" style={{ color: 'var(--vt-danger)' }}>
            <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
            <path d="M12 9v4M12 17h.01" />
          </svg>
          <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: 'var(--vt-danger)' }} />
        </div>
        <div>
          <div className="vt-display text-xl font-medium" style={{ color: 'var(--vt-danger)' }}>
            {c.cards.alert}
          </div>
          <div className="text-xs mt-0.5" style={{ color: 'var(--vt-muted)' }}>
            {c.cards.alertSub}
          </div>
        </div>
      </InteractiveCard>
    </section>
  </>
);
