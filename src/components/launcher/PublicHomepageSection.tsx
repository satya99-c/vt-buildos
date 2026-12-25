import React from 'react';
import { CalendarCheck, Lock, LogIn } from 'lucide-react';
import { FieldLang } from '../VoiceAperture';

interface PublicHomepageSectionProps {
  lang: FieldLang;
  onOpenSignIn: () => void;
  onOpenSignUp: () => void;
  onOpenDemo: () => void;
}

export const PublicHomepageSection: React.FC<PublicHomepageSectionProps> = ({
  lang,
  onOpenSignIn,
  onOpenSignUp,
  onOpenDemo,
}) => (
  <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-6 pb-12 sm:pb-16 flex flex-col justify-center gap-8 sm:gap-10">
    <div className="max-w-2xl space-y-4 vt-stagger" style={{ animationDelay: '90ms' }}>
      <div className="flex items-center gap-2">
        <Lock className="w-3.5 h-3.5" style={{ color: 'var(--vt-brass)' }} />
        <span className="vt-eyebrow text-[10px]">
          {lang === 'te'
            ? 'ప్రైవేట్ నిర్మాణ కార్యాలయం'
            : lang === 'hi'
            ? 'निजी निर्माण कार्यस्थल'
            : 'Private Construction Workspace'}
        </span>
      </div>
      <h1
        className="vt-display text-[2.1rem] sm:text-5xl lg:text-6xl font-normal leading-[1.06] text-balance"
        style={{ color: 'var(--vt-ink)' }}
      >
        {lang === 'te'
          ? 'మీ నిర్మాణ పనులను సులభంగా నిర్వహించండి.'
          : lang === 'hi'
          ? 'अपने निर्माण कार्य को सरलता से संभालें।'
          : 'A calmer way to run every construction site.'}
      </h1>
      <p className="text-sm sm:text-base leading-relaxed max-w-xl" style={{ color: 'var(--vt-muted)' }}>
        {lang === 'te'
          ? 'సైట్ కార్యకలాపాలు, చెల్లింపు భద్రత మరియు యజమాని అప్‌డేట్‌లు కేవలం ఆమోదించబడిన సభ్యులకు మాత్రమే అందుబాటులో ఉంటాయి.'
          : lang === 'hi'
          ? 'साइट अपडेट, सुरक्षित भुगतान और क्लाइंट पोर्टल केवल स्वीकृत सदस्यों के लिए उपलब्ध हैं।'
          : 'Voice-first field ops, verified payouts, and client transparency. Sign in with an approved account, or sign up — an admin must approve every new account before access is granted.'}
      </p>
      <div className="flex flex-wrap items-center gap-3 pt-2">
        <button
          type="button"
          onClick={onOpenSignIn}
          className="vt-tactile h-11 px-6 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center gap-2"
          style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
        >
          <LogIn className="w-4 h-4" />
          <span>Sign In</span>
        </button>
        <button
          type="button"
          onClick={onOpenSignUp}
          className="vt-tactile h-11 px-5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer border inline-flex items-center gap-2"
          style={{
            backgroundColor: 'var(--vt-surface)',
            borderColor: 'var(--vt-border-strong)',
            color: 'var(--vt-ink)',
          }}
        >
          <span>Sign Up</span>
        </button>
        <button
          type="button"
          onClick={onOpenDemo}
          className="vt-tactile h-11 px-5 rounded-xl text-xs sm:text-sm font-medium cursor-pointer border inline-flex items-center gap-2"
          style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}
        >
          <CalendarCheck className="w-4 h-4" style={{ color: 'var(--vt-brass)' }} />
          <span>{lang === 'te' ? 'డెమో బుక్ చేయండి' : lang === 'hi' ? 'डेमो बुक करें' : 'Book a Demo'}</span>
        </button>
      </div>
      <p className="text-[11px]" style={{ color: 'var(--vt-muted)' }}>
        Access is invite- and approval-only. New accounts remain <strong>pending</strong> until approved by an administrator.
      </p>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 vt-stagger" style={{ animationDelay: '180ms' }}>
      {[
        {
          title: 'Field Operations',
          desc: 'Simple daily updates for site teams in English, తెలుగు & हिन्दी.',
        },
        {
          title: 'Verified Records',
          desc: 'Photo-backed approvals and controlled vendor workflows.',
        },
        {
          title: 'Client Updates',
          desc: 'Calm, milestone-based visibility for homeowners once invited.',
        },
      ].map((item) => (
        <div key={item.title} className="vt-surface rounded-2xl p-5 space-y-1.5">
          <h2 className="vt-display text-lg font-medium" style={{ color: 'var(--vt-ink)' }}>
            {item.title}
          </h2>
          <p className="text-xs leading-relaxed" style={{ color: 'var(--vt-muted)' }}>
            {item.desc}
          </p>
        </div>
      ))}
    </div>
  </main>
);
