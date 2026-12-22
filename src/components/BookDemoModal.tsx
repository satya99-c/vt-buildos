import React, { useState, useEffect, useRef } from 'react';
import { X, ArrowRight, CheckCircle2, MessageCircle } from 'lucide-react';
import { FieldLang } from './VoiceAperture';
import { fieldOpsActions } from '../lib/fieldOpsStore';

// Uses optional env var VITE_ADMIN_WHATSAPP (digits only with country code), defaults to VT Developers admin WhatsApp
const ADMIN_WHATSAPP_NUMBER = (
  import.meta.env.VITE_ADMIN_WHATSAPP || '919848055442'
).replace(/[^0-9]/g, '');

interface BookDemoModalProps {
  lang: FieldLang;
  onClose: () => void;
}

const TEXT: Record<
  FieldLang,
  {
    eyebrow: string;
    title: string;
    subtitle: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    emailLabel: string;
    emailPlaceholder: string;
    submit: string;
    cancel: string;
    invalidPhone: string;
    invalidEmail: string;
    successTitle: string;
    successDesc: string;
    openWaAgain: string;
    done: string;
  }
> = {
  en: {
    eyebrow: 'Book a Live Demo',
    title: 'Request a VT BuildOS Demo',
    subtitle:
      'Share your details below and your inquiry will be sent directly to our WhatsApp admin team.',
    nameLabel: 'Full Name *',
    namePlaceholder: 'Full Name',
    phoneLabel: 'Phone Number *',
    phonePlaceholder: 'e.g. 9198XXXXX9',
    emailLabel: 'Email Address *',
    emailPlaceholder: 'e.g. name@company.com',
    submit: 'Submit & Send on WhatsApp',
    cancel: 'Cancel',
    invalidPhone: 'Please enter a valid phone number (at least 10 digits).',
    invalidEmail: 'Please enter a valid email address.',
    successTitle: 'Demo Request Ready',
    successDesc:
      'Your details have been logged in VT BuildOS and forwarded to our WhatsApp admin.',
    openWaAgain: 'Open WhatsApp Again',
    done: 'Done',
  },
  te: {
    eyebrow: 'లైవ్ డెమో బుక్ చేయండి',
    title: 'VT BuildOS డెమో కోసం అభ్యర్థించండి',
    subtitle:
      'మీ వివరాలు నమోదు చేయండి. మీ అభ్యర్థన నేరుగా మా WhatsApp అడ్మిన్‌కు పంపబడుతుంది.',
    nameLabel: 'పూర్తి పేరు *',
    namePlaceholder: 'పూర్తి పేరు',
    phoneLabel: 'ఫోన్ నంబర్ *',
    phonePlaceholder: 'ఉదా: 9198XXXXX9',
    emailLabel: 'ఈమెయిల్ *',
    emailPlaceholder: 'ఉదా: name@company.com',
    submit: 'సబ్మిట్ & WhatsApp లో పంపండి',
    cancel: 'రద్దు',
    invalidPhone: 'దయచేసి సరైన ఫోన్ నంబర్ (కనీసం 10 అంకెలు) నమోదు చేయండి.',
    invalidEmail: 'దయచేసి సరైన ఈమెయిల్ నమోదు చేయండి.',
    successTitle: 'డెమో అభ్యర్థన సిద్ధంగా ఉంది',
    successDesc:
      'మీ వివరాలు VT BuildOS లో నమోదు చేయబడి, మా WhatsApp అడ్మిన్‌కు పంపబడ్డాయి.',
    openWaAgain: 'WhatsApp మళ్లీ తెరవండి',
    done: 'పూర్తయింది',
  },
  hi: {
    eyebrow: 'लाइव डेमो बुक करें',
    title: 'VT BuildOS डेमो का अनुरोध करें',
    subtitle:
      'अपनी जानकारी नीचे भरें, आपका अनुरोध सीधे हमारे WhatsApp एडमिन को भेजा जाएगा।',
    nameLabel: 'पूरा नाम *',
    namePlaceholder: 'पूरा नाम',
    phoneLabel: 'फ़ोन नंबर *',
    phonePlaceholder: 'उदा: 9198XXXXX9',
    emailLabel: 'ईमेल पता *',
    emailPlaceholder: 'उदा: name@company.com',
    submit: 'सबमिट करें और WhatsApp पर भेजें',
    cancel: 'रद्द करें',
    invalidPhone: 'कृपया सही फ़ोन नंबर (कम से कम 10 अंक) दर्ज करें।',
    invalidEmail: 'कृपया सही ईमेल पता दर्ज करें।',
    successTitle: 'डेमो अनुरोध भेज दिया गया',
    successDesc:
      'आपकी जानकारी VT BuildOS में दर्ज हो गई है और हमारे WhatsApp एडमिन को भेज दी गई है।',
    openWaAgain: 'WhatsApp दोबारा खोलें',
    done: 'हो गया',
  },
};

export const BookDemoModal: React.FC<BookDemoModalProps> = ({ lang, onClose }) => {
  const t = TEXT[lang];
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [error, setError] = useState('');
  const [submittedUrl, setSubmittedUrl] = useState<string | null>(null);
  const [serverNotice, setServerNotice] = useState<string | null>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    nameRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const phoneDigits = cleanPhone.replace(/[^0-9]/g, '');
    const cleanEmail = email.trim();

    if (!cleanName) return;
    if (phoneDigits.length < 10) {
      setError(t.invalidPhone);
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setError(t.invalidEmail);
      return;
    }

    setError('');

    const waText = [
      'New VT BuildOS Demo Request',
      `Name: ${cleanName}`,
      `Phone: ${cleanPhone}`,
      `Email: ${cleanEmail}`,
    ].join('\n');

    const waUrl = `https://wa.me/${ADMIN_WHATSAPP_NUMBER}?text=${encodeURIComponent(waText)}`;

    // Log into VT BuildOS Command Suite inbox & CRM pipeline so Owner/Admin sees it everywhere
    fieldOpsActions.submitApproval({
      kind: 'Demo',
      title: `Demo request: ${cleanName}`,
      detail: `Phone: ${cleanPhone} · Email: ${cleanEmail}`,
      from: cleanName,
      urgent: false,
    });
    fieldOpsActions.addLead({
      name: cleanName,
      phone: cleanPhone,
      email: cleanEmail,
      location: 'Inbound Web Enquiry',
      buildingType: 'VT BuildOS Demo',
      budget: 0,
      stage: '1. New Enquiries',
      source: 'Book a Demo',
    });

    // Also attempt background notification via server WhatsApp Cloud API if configured
    setServerNotice('Saved to CRM & Approvals');
    void fetch('/api/whatsapp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'demo_request',
        name: cleanName,
        phone: cleanPhone,
        email: cleanEmail,
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.success && data?.id) {
          setServerNotice('Saved to CRM · Server WhatsApp notified');
        }
      })
      .catch(() => {
        // Non-blocking: WhatsApp deep link opens directly for instant delivery
      });

    // Open WhatsApp directly to the admin number
    window.open(waUrl, '_blank', 'noopener,noreferrer');
    setSubmittedUrl(waUrl);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={t.title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="w-full max-w-md rounded-3xl p-6 sm:p-7 space-y-5 shadow-2xl"
        style={{
          backgroundColor: 'var(--vt-surface)',
          border: '1px solid var(--vt-border)',
          color: 'var(--vt-ink)',
        }}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="vt-eyebrow">{t.eyebrow}</div>
            <h2 className="vt-display text-2xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
              {submittedUrl ? t.successTitle : t.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="vt-tactile w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0 border"
            style={{
              backgroundColor: 'var(--vt-bg)',
              borderColor: 'var(--vt-border)',
              color: 'var(--vt-muted)',
            }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {submittedUrl ? (
          <div className="space-y-5">
            <div
              className="rounded-2xl p-4 flex items-start gap-3"
              style={{
                backgroundColor: 'var(--vt-bg)',
                border: '1px solid var(--vt-border)',
              }}
            >
              <CheckCircle2
                className="w-5 h-5 shrink-0 mt-0.5"
                style={{ color: 'var(--vt-ok)' }}
              />
              <div className="space-y-1">
                <div className="text-sm leading-relaxed" style={{ color: 'var(--vt-muted)' }}>
                  {t.successDesc}
                </div>
                {serverNotice && (
                  <div className="text-[11px] font-medium" style={{ color: 'var(--vt-ok)' }}>
                    {serverNotice}
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <a
                href={submittedUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="vt-tactile flex-1 min-h-[46px] px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2"
                style={{
                  backgroundColor: 'var(--vt-accent)',
                  color: 'var(--vt-accent-ink)',
                }}
              >
                <MessageCircle className="w-4 h-4" />
                <span>{t.openWaAgain}</span>
              </a>
              <button
                type="button"
                onClick={onClose}
                className="vt-tactile min-h-[46px] px-5 rounded-xl text-xs font-semibold cursor-pointer border"
                style={{
                  backgroundColor: 'var(--vt-bg)',
                  borderColor: 'var(--vt-border)',
                  color: 'var(--vt-ink)',
                }}
              >
                {t.done}
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <p className="text-xs leading-relaxed" style={{ color: 'var(--vt-muted)' }}>
              {t.subtitle}
            </p>

            <div className="space-y-3">
              <div>
                <label
                  htmlFor="vt-demo-name"
                  className="block text-[11px] uppercase tracking-[0.12em] font-medium mb-1.5"
                  style={{ color: 'var(--vt-muted)' }}
                >
                  {t.nameLabel}
                </label>
                <input
                  ref={nameRef}
                  id="vt-demo-name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t.namePlaceholder}
                  className="w-full min-h-[46px] px-3.5 rounded-xl text-sm border focus:outline-none"
                  style={{
                    backgroundColor: 'var(--vt-bg)',
                    borderColor: 'var(--vt-border)',
                    color: 'var(--vt-ink)',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="vt-demo-phone"
                  className="block text-[11px] uppercase tracking-[0.12em] font-medium mb-1.5"
                  style={{ color: 'var(--vt-muted)' }}
                >
                  {t.phoneLabel}
                </label>
                <input
                  id="vt-demo-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder={t.phonePlaceholder}
                  className="w-full min-h-[46px] px-3.5 rounded-xl text-sm border focus:outline-none"
                  style={{
                    backgroundColor: 'var(--vt-bg)',
                    borderColor: 'var(--vt-border)',
                    color: 'var(--vt-ink)',
                  }}
                />
              </div>

              <div>
                <label
                  htmlFor="vt-demo-email"
                  className="block text-[11px] uppercase tracking-[0.12em] font-medium mb-1.5"
                  style={{ color: 'var(--vt-muted)' }}
                >
                  {t.emailLabel}
                </label>
                <input
                  id="vt-demo-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={t.emailPlaceholder}
                  className="w-full min-h-[46px] px-3.5 rounded-xl text-sm border focus:outline-none"
                  style={{
                    backgroundColor: 'var(--vt-bg)',
                    borderColor: 'var(--vt-border)',
                    color: 'var(--vt-ink)',
                  }}
                />
              </div>
            </div>

            {error && (
              <div className="text-xs font-medium" style={{ color: 'var(--vt-danger)' }}>
                {error}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="vt-tactile min-h-[46px] px-4 rounded-xl text-xs font-medium cursor-pointer border"
                style={{
                  backgroundColor: 'var(--vt-bg)',
                  borderColor: 'var(--vt-border)',
                  color: 'var(--vt-muted)',
                }}
              >
                {t.cancel}
              </button>
              <button
                type="submit"
                className="vt-tactile flex-1 min-h-[46px] px-5 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
                style={{
                  backgroundColor: 'var(--vt-accent)',
                  color: 'var(--vt-accent-ink)',
                }}
              >
                <span>{t.submit}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
