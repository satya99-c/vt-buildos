import React, { useState } from 'react';
import { Sun, Moon, CalendarCheck } from 'lucide-react';
import { UserRole } from '../types';
import { FieldLang, speakInLanguage } from './VoiceAperture';
import { BookDemoModal } from './BookDemoModal';

interface SimpleLoginViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  lang: FieldLang;
  onSelectLang: (lang: FieldLang) => void;
  onPickRole: (role: UserRole, shell: 'user' | 'admin') => void;
}

const COPY: Record<
  FieldLang,
  {
    eyebrow: string;
    heading: string;
    sub: string;
    adminLink: string;
    roles: {
      role: UserRole;
      shell: 'user' | 'admin';
      title: string;
      desc: string;
      tag: string;
      icon: string;
    }[];
  }
> = {
  en: {
    eyebrow: 'VT Developers · Atelier Edition',
    heading: 'Select your workspace.',
    sub: 'A calm, voice-first field studio for teams on site — and a complete executive command suite for leadership.',
    adminLink: 'Enter Command Suite (Owner / Admin)',
    roles: [
      {
        role: 'Supervisor',
        shell: 'user',
        title: 'Site Supervisor',
        desc: 'Mark crew attendance, speak updates, capture proof',
        tag: '01 · Field',
        icon: 'crew',
      },
      {
        role: 'Storekeeper',
        shell: 'user',
        title: 'Storekeeper',
        desc: 'Log cement, steel, sand & bricks with one tap',
        tag: '02 · Stock',
        icon: 'stock',
      },
      {
        role: 'Customer',
        shell: 'user',
        title: 'Homeowner',
        desc: 'Track build progress, photos & payment milestones',
        tag: '03 · Client',
        icon: 'home',
      },
      {
        role: 'Supplier',
        shell: 'user',
        title: 'Supplier',
        desc: 'Confirm deliveries and attach site bill photos',
        tag: '04 · Supply',
        icon: 'truck',
      },
    ],
  },
  te: {
    eyebrow: 'VT డెవలపర్స్ · అటెలియర్ ఎడిషన్',
    heading: 'మీ వర్క్‌స్పేస్ ఎంచుకోండి.',
    sub: 'సైట్‌లో పనిచేసే వారి కోసం సులభమైన వాయిస్ స్టూడియో — నాయకత్వం కోసం పూర్తి కమాండ్ సూట్.',
    adminLink: 'అడ్మిన్ కమాండ్ సూట్ తెరవండి (ఓనర్ / అడ్మిన్)',
    roles: [
      {
        role: 'Supervisor',
        shell: 'user',
        title: 'సైట్ సూపర్‌వైజర్',
        desc: 'హాజరు, వాయిస్ అప్‌డేట్, సైట్ ఫోటోలు',
        tag: '01 · సైట్',
        icon: 'crew',
      },
      {
        role: 'Storekeeper',
        shell: 'user',
        title: 'స్టోర్ కీపర్',
        desc: 'సిమెంట్, స్టీల్, ఇసుక, ఇటుకలు నమోదు',
        tag: '02 · స్టాక్',
        icon: 'stock',
      },
      {
        role: 'Customer',
        shell: 'user',
        title: 'ఇంటి యజమాని',
        desc: 'పని పురోగతి, ఫోటోలు, చెల్లింపులు చూడండి',
        tag: '03 · క్లయింట్',
        icon: 'home',
      },
      {
        role: 'Supplier',
        shell: 'user',
        title: 'సప్లయర్',
        desc: 'డెలివరీ నిర్ధారించి బిల్లు ఫోటో పంపండి',
        tag: '04 · సప్లై',
        icon: 'truck',
      },
    ],
  },
  hi: {
    eyebrow: 'VT डेवलपर्स · एटेलियर एडिशन',
    heading: 'अपना कार्यक्षेत्र चुनें।',
    sub: 'साइट टीमों के लिए शांत, वॉइस-फ़र्स्ट फ़ील्ड स्टूडियो — और नेतृत्व के लिए पूरा कमांड सूट।',
    adminLink: 'कमांड सूट खोलें (ओनर / एडमिन)',
    roles: [
      {
        role: 'Supervisor',
        shell: 'user',
        title: 'साइट सुपरवाइज़र',
        desc: 'हाज़िरी, वॉइस अपडेट और साइट फ़ोटो',
        tag: '01 · फ़ील्ड',
        icon: 'crew',
      },
      {
        role: 'Storekeeper',
        shell: 'user',
        title: 'स्टोरकीपर',
        desc: 'सीमेंट, स्टील, रेत और ईंटें दर्ज करें',
        tag: '02 · स्टॉक',
        icon: 'stock',
      },
      {
        role: 'Customer',
        shell: 'user',
        title: 'ग्राहक / मालिक',
        desc: 'काम की प्रगति, फ़ोटो और भुगतान देखें',
        tag: '03 · क्लाइंट',
        icon: 'home',
      },
      {
        role: 'Supplier',
        shell: 'user',
        title: 'सप्लायर',
        desc: 'डिलीवरी पुष्टि और बिल फ़ोटो भेजें',
        tag: '04 · सप्लाई',
        icon: 'truck',
      },
    ],
  },
};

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

export const SimpleLoginView: React.FC<SimpleLoginViewProps> = ({
  theme,
  onToggleTheme,
  lang,
  onSelectLang,
  onPickRole,
}) => {
  const c = COPY[lang];
  const [showDemoModal, setShowDemoModal] = useState(false);

  return (
    <div className="min-h-screen vt-arch-grid flex flex-col">
      {/* Minimal Editorial Header */}
      <header className="max-w-6xl w-full mx-auto px-5 sm:px-8 py-4 sm:py-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
              <path d="M4 20V7l8-4 8 4v13" />
              <path d="M4 20h16" />
              <path d="M9 20v-7h6v7" />
              <path d="M12 3v10" />
            </svg>
          </div>
          <div>
            <div className="vt-display text-lg font-medium leading-none" style={{ color: 'var(--vt-ink)' }}>
              VT BuildOS
            </div>
            <div
              className="text-[11px] uppercase tracking-[0.16em] mt-1"
              style={{ color: 'var(--vt-muted)' }}
            >
              Construction OS
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2.5">
          {/* Book a Demo Button */}
          <button
            type="button"
            onClick={() => setShowDemoModal(true)}
            className="vt-tactile inline-flex items-center gap-1.5 h-10 px-3.5 rounded-xl text-xs font-semibold cursor-pointer border"
            style={{
              backgroundColor: 'var(--vt-accent)',
              borderColor: 'var(--vt-accent)',
              color: 'var(--vt-accent-ink)',
            }}
          >
            <CalendarCheck className="w-3.5 h-3.5" />
            <span>
              {lang === 'te' ? 'డెమో బుక్ చేయండి' : lang === 'hi' ? 'डेमो बुक करें' : 'Book a Demo'}
            </span>
          </button>

          {/* Language Picker */}
          <div
            className="inline-flex items-center rounded-xl p-1 text-xs font-medium"
            style={{ backgroundColor: 'var(--vt-surface)', border: '1px solid var(--vt-border)' }}
            role="group"
            aria-label="Language"
          >
            {(['en', 'te', 'hi'] as FieldLang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onSelectLang(code)}
                className="vt-tactile px-2.5 py-1.5 rounded-lg cursor-pointer"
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
            className="vt-tactile w-10 h-10 rounded-xl flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: 'var(--vt-surface)',
              border: '1px solid var(--vt-border)',
              color: 'var(--vt-ink)',
            }}
          >
            {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* Main Selection Canvas */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-5 sm:px-8 pb-8 pt-2 flex flex-col justify-center gap-6 sm:gap-7">
        <div className="max-w-2xl space-y-3 vt-reveal">
          <div className="flex flex-wrap items-center gap-3">
            <span className="vt-eyebrow">
              {c.eyebrow}
            </span>
            <span className="h-px w-10" style={{ backgroundColor: 'var(--vt-brass)', opacity: 0.55 }} />
            <span
              className="inline-flex items-center gap-1.5 text-[11px] font-medium"
              style={{ color: 'var(--vt-muted)' }}
            >
              <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--vt-ok)' }} />
              <span>{lang === 'te' ? '3 సైట్లు · వాయిస్ & WhatsApp సిద్ధం' : lang === 'hi' ? '3 साइटें · वॉइस और WhatsApp तैयार' : '3 Active Sites · Voice & WhatsApp Ready'}</span>
            </span>
          </div>

          <div className="flex items-start gap-4">
            <h1
              className="vt-display text-4xl sm:text-5xl font-normal leading-[1.06]"
              style={{ color: 'var(--vt-ink)' }}
            >
              {c.heading}
            </h1>
            <button
              type="button"
              onClick={() => speakInLanguage(`${c.heading} ${c.sub}`, lang)}
              aria-label="Read aloud"
              className="vt-tactile shrink-0 mt-1 w-11 h-11 rounded-full flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: 'var(--vt-surface)',
                border: '1px solid var(--vt-border)',
                color: 'var(--vt-ink)',
              }}
            >
              <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6">
                <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </svg>
            </button>
          </div>

          <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--vt-muted)' }}>
            {c.sub}
          </p>
        </div>

        {/* Role Grid — Generous, Architectural, Zero Emojis */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4 vt-reveal">
          {c.roles.map((r) => (
            <button
              key={r.role}
              type="button"
              onClick={() => onPickRole(r.role, r.shell)}
              className="group vt-tile rounded-3xl p-5 sm:p-6 min-h-[164px] flex flex-col justify-between text-left cursor-pointer relative overflow-hidden"
            >
              <div className="flex items-center justify-between w-full">
                <div
                  className="w-11 h-11 rounded-2xl flex items-center justify-center transition-transform duration-200 group-hover:scale-105"
                  style={{
                    backgroundColor: 'var(--vt-surface-soft)',
                    border: '1px solid var(--vt-border)',
                    color: 'var(--vt-ink)',
                  }}
                >
                  <RoleIcon name={r.icon} />
                </div>
                <span
                  className="vt-num text-[11px] uppercase tracking-[0.14em]"
                  style={{ color: 'var(--vt-muted)' }}
                >
                  {r.tag}
                </span>
              </div>

              <div className="mt-5 flex items-end justify-between gap-2">
                <div className="space-y-1 flex flex-col justify-start min-h-[64px]">
                  <div className="vt-display text-xl sm:text-[22px] font-medium leading-tight" style={{ color: 'var(--vt-ink)' }}>
                    {r.title}
                  </div>
                  <div className="text-xs leading-relaxed" style={{ color: 'var(--vt-muted)' }}>
                    {r.desc}
                  </div>
                </div>
                <span
                  className="shrink-0 mb-0.5 text-sm transition-transform duration-200 group-hover:translate-x-1"
                  style={{ color: 'var(--vt-brass)' }}
                  aria-hidden="true"
                >
                  →
                </span>
              </div>
            </button>
          ))}
        </div>

        {/* Subtle Executive Command Entry */}
        <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t" style={{ borderColor: 'var(--vt-border)' }}>
          <span className="text-xs" style={{ color: 'var(--vt-muted)' }}>
            {lang === 'te'
              ? 'ప్రారంభించడానికి మీ కార్డుపై ఒకసారి నొక్కండి.'
              : lang === 'hi'
              ? 'शुरू करने के लिए अपने कार्ड पर एक बार टैप करें।'
              : 'Tap your role card once to begin — no passwords or jargon menus.'}
          </span>
          <button
            type="button"
            onClick={() => onPickRole('Owner', 'admin')}
            className="vt-tactile min-h-[48px] px-6 rounded-xl font-semibold text-xs uppercase tracking-[0.14em] cursor-pointer flex items-center gap-2.5"
            style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
          >
            <span>{c.adminLink}</span>
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
              <path d="M5 12h14M13 5l7 7-7 7" />
            </svg>
          </button>
        </div>
      </main>

      {showDemoModal && (
        <BookDemoModal lang={lang} onClose={() => setShowDemoModal(false)} />
      )}
    </div>
  );
};
