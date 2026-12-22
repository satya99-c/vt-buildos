import React, { useState, useRef, useEffect } from 'react';
import { stampProofPhoto } from '../lib/proofStamper';
import { fieldOpsActions } from '../lib/fieldOpsStore';
import { FieldLang, speakInLanguage } from './VoiceAperture';

interface SafetyReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteName: string;
  reporterLabel: string;
  lang: FieldLang;
  onSubmitted: (msg: string) => void;
}

const HAZARDS = [
  { id: 'helmet', en: 'No Helmet', te: 'హెల్మెట్ లేదు', hi: 'हेलमेट नहीं' },
  { id: 'water', en: 'Water Leak', te: 'నీటి లీక్', hi: 'पानी रिसाव' },
  { id: 'crack', en: 'Wall Crack', te: 'గోడ పగులు', hi: 'दीवार दरार' },
  { id: 'wire', en: 'Wire Risk', te: 'వైర్ ప్రమాదం', hi: 'तार खतरा' },
  { id: 'fall', en: 'Fall Risk', te: 'పడే ప్రమాదం', hi: 'गिरने का खतरा' },
  { id: 'other', en: 'Other Issue', te: 'ఇతర సమస్య', hi: 'अन्य समस्या' },
];

const HazardIcon: React.FC<{ id: string }> = ({ id }) => {
  const p = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 };
  if (id === 'helmet') return <svg {...p}><path d="M4 15a8 8 0 0 1 16 0v2H4v-2Z" /><path d="M2 17h20" /><path d="M12 7V4" /></svg>;
  if (id === 'water') return <svg {...p}><path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" /></svg>;
  if (id === 'crack') return <svg {...p}><path d="M4 4h16v16H4z" /><path d="m12 4-2 5 4 3-3 4 1 4" /></svg>;
  if (id === 'wire') return <svg {...p}><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /></svg>;
  if (id === 'fall') return <svg {...p}><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><path d="M12 9v4M12 17h.01" /></svg>;
  return <svg {...p}><circle cx="12" cy="12" r="9" /><path d="M12 8v4M12 16h.01" /></svg>;
};

export const SafetyReportModal: React.FC<SafetyReportModalProps> = ({
  isOpen,
  onClose,
  siteName,
  reporterLabel,
  lang,
  onSubmitted,
}) => {
  const [selected, setSelected] = useState('wire');
  const [note, setNote] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>();
  const [gpsLabel, setGpsLabel] = useState<string | undefined>();
  const [stamping, setStamping] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const chosen = HAZARDS.find((h) => h.id === selected) || HAZARDS[0];

  const handlePhoto = async (file: File) => {
    setStamping(true);
    try {
      const stamped = await stampProofPhoto(file, siteName);
      setPhotoDataUrl(stamped.dataUrl);
      setGpsLabel(stamped.gpsLabel);
    } catch {
      onSubmitted(lang === 'te' ? 'ఫోటో చదవడం విఫలమైంది' : lang === 'hi' ? 'फ़ोटो पढ़ा नहीं जा सका' : 'Could not read photo — try JPG/PNG');
    } finally {
      setStamping(false);
    }
  };

  const handleSubmit = () => {
    if (stamping) return;
    const label = chosen.en;
    fieldOpsActions.submitApproval({
      kind: 'Safety',
      title: `Hazard: ${label}${note.trim() ? ` — ${note.trim()}` : ''}`,
      detail: `3-tap safety report from ${siteName}${gpsLabel ? ` · ${gpsLabel}` : ''}`,
      from: `${reporterLabel} · Safety Reporter`,
      urgent: true,
      photoDataUrl,
      gpsLabel,
    });
    const confirmMsg =
      lang === 'te'
        ? 'భద్రతా హెచ్చరిక పంపబడింది'
        : lang === 'hi'
        ? 'सुरक्षा अलर्ट भेज दिया गया'
        : `Safety alert dispatched: ${label}`;
    speakInLanguage(confirmMsg, lang);
    onSubmitted(confirmMsg);
    setSelected('wire');
    setNote('');
    setPhotoDataUrl(undefined);
    setGpsLabel(undefined);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs p-4 flex items-center justify-center"
      onClick={() => {
        if (!stamping) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        className="vt-surface vt-reveal max-w-2xl w-full rounded-3xl p-6 sm:p-8 space-y-6 max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handlePhoto(file);
            e.target.value = '';
          }}
        />

        <div className="flex items-start justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--vt-border)' }}>
          <div>
            <div className="text-[11px] uppercase tracking-[0.16em] font-semibold" style={{ color: 'var(--vt-danger)' }}>
              {lang === 'te' ? '3 ట్యాప్స్ · భద్రతా రిపోర్ట్' : lang === 'hi' ? '3 टैप · सुरक्षा रिपोर्ट' : '3-Tap Flow · Safety Report'}
            </div>
            <h2 className="vt-display text-2xl sm:text-3xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
              {lang === 'te' ? 'సైట్ సమస్యను తెలియజేయండి.' : lang === 'hi' ? 'साइट पर खतरा बताएँ।' : 'Report a site hazard.'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="vt-tactile w-10 h-10 rounded-full flex items-center justify-center cursor-pointer shrink-0"
            style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>

        {/* Step 1: Hazard Icon Grid */}
        <div className="space-y-2.5">
          <div className="text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--vt-muted)' }}>
            Step 01 · Choose hazard
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {HAZARDS.map((h) => {
              const active = selected === h.id;
              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => setSelected(h.id)}
                  className="vt-tactile min-h-[96px] rounded-2xl p-4 flex flex-col items-center justify-center gap-2.5 cursor-pointer border"
                  style={
                    active
                      ? { backgroundColor: 'var(--vt-danger)', color: '#ffffff', borderColor: 'transparent' }
                      : { backgroundColor: 'var(--vt-bg)', color: 'var(--vt-ink)', borderColor: 'var(--vt-border)' }
                  }
                >
                  <HazardIcon id={h.id} />
                  <span className="text-xs font-semibold text-center">{h[lang]}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Optional Stamped Proof Photo + Note */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="vt-tactile min-h-[60px] rounded-2xl px-4 py-3 flex items-center justify-between gap-3 cursor-pointer border"
            style={{
              backgroundColor: 'var(--vt-bg)',
              borderColor: photoDataUrl ? 'var(--vt-ok)' : 'var(--vt-border)',
              color: 'var(--vt-ink)',
            }}
          >
            <span className="text-xs font-semibold">
              {stamping ? 'Stamping GPS…' : photoDataUrl ? 'Stamped proof attached' : 'Attach GPS photo (optional)'}
            </span>
            <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: photoDataUrl ? 'var(--vt-ok)' : 'var(--vt-border-strong)' }} />
          </button>

          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={lang === 'te' ? 'చిన్న వివరణ (ఐచ్ఛికం)' : lang === 'hi' ? 'संक्षिप्त विवरण (वैकल्पिक)' : 'Short location note (optional)'}
            className="min-h-[60px] rounded-2xl px-4 text-xs focus:outline-none border"
            style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
          />
        </div>

        {photoDataUrl && (
          <img src={photoDataUrl} alt="Stamped hazard proof" className="w-full max-h-48 object-cover rounded-2xl border" style={{ borderColor: 'var(--vt-border)' }} />
        )}

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t" style={{ borderColor: 'var(--vt-border)' }}>
          <button
            type="button"
            onClick={onClose}
            className="vt-tactile min-h-[48px] px-5 rounded-xl text-xs font-medium cursor-pointer border"
            style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleSubmit}
            className="vt-tactile min-h-[48px] px-7 rounded-xl text-xs font-semibold uppercase tracking-[0.14em] cursor-pointer"
            style={{ backgroundColor: 'var(--vt-danger)', color: '#ffffff' }}
          >
            {lang === 'te' ? 'అలర్ట్ పంపండి' : lang === 'hi' ? 'अलर्ट भेजें' : 'Dispatch Alert'}
          </button>
        </div>
      </div>
    </div>
  );
};
