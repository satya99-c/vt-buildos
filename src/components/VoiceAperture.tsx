import React, { useState, useRef, useEffect, useCallback } from 'react';

export type FieldLang = 'en' | 'te' | 'hi';

export const LANG_TO_BCP47: Record<FieldLang, string> = {
  en: 'en-IN',
  te: 'te-IN',
  hi: 'hi-IN',
};

/** Safe Text-to-Speech helper honoring Android Chrome async voice loading */
export function speakInLanguage(text: string, lang: FieldLang): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const synth = window.speechSynthesis;
    synth.cancel();
    const targetLang = LANG_TO_BCP47[lang];
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = targetLang;
    utterance.rate = 0.96;

    const assignVoice = () => {
      const voices = synth.getVoices();
      const match =
        voices.find((v) => v.lang.toLowerCase() === targetLang.toLowerCase()) ||
        voices.find((v) => v.lang.toLowerCase().startsWith(lang));
      if (match) utterance.voice = match;
      synth.speak(utterance);
    };

    if (synth.getVoices().length > 0) {
      assignVoice();
    } else {
      let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
      const onReady = () => {
        if (fallbackTimer) {
          clearTimeout(fallbackTimer);
          fallbackTimer = null;
        }
        synth.removeEventListener('voiceschanged', onReady);
        assignVoice();
      };
      synth.addEventListener('voiceschanged', onReady);
      // Fallback in case browser never fires voiceschanged
      fallbackTimer = setTimeout(() => {
        fallbackTimer = null;
        if (!synth.speaking) {
          synth.removeEventListener('voiceschanged', onReady);
          synth.speak(utterance);
        }
      }, 300);
    }
  } catch {
    // Gracefully ignore speech synthesis failures on restricted browsers
  }
}

interface VoiceApertureProps {
  lang: FieldLang;
  label: string;
  listeningText: string;
  confirmText: string;
  retryText: string;
  sampleTranscript: string;
  helperText: string;
  previewIntent?: (transcript: string) => string;
  onConfirm: (transcript: string) => void;
}

export const VoiceAperture: React.FC<VoiceApertureProps> = ({
  lang,
  label,
  listeningText,
  confirmText,
  retryText,
  sampleTranscript,
  helperText,
  previewIntent,
  onConfirm,
}) => {
  const [status, setStatus] = useState<'idle' | 'listening' | 'captured' | 'error'>('idle');
  const [transcript, setTranscript] = useState('');
  const recognitionRef = useRef<any>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const stopSession = useCallback(() => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (recognitionRef.current) {
      const rec = recognitionRef.current;
      recognitionRef.current = null;
      rec.onresult = null;
      rec.onerror = null;
      rec.onend = null;
      try {
        rec.abort();
      } catch {
        // ignore
      }
    }
  }, []);

  useEffect(() => () => stopSession(), [stopSession]);

  const startListening = () => {
    if (status === 'listening') {
      stopSession();
      setStatus(transcript.trim() ? 'captured' : 'idle');
      return;
    }

    setTranscript('');
    setStatus('listening');

    const SpeechRecognitionCtor =
      typeof window !== 'undefined'
        ? (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        : null;

    if (!SpeechRecognitionCtor) {
      // Graceful interactive preview when Web Speech API is unavailable
      timerRef.current = setTimeout(() => {
        setTranscript(sampleTranscript);
        setStatus('captured');
        speakInLanguage(sampleTranscript, lang);
      }, 1400);
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.lang = LANG_TO_BCP47[lang];
      recognition.interimResults = true;
      recognition.continuous = false; // Android Chrome stability best practice
      recognitionRef.current = recognition;

      let latest = '';
      let hadError = false;

      recognition.onresult = (event: any) => {
        let combined = '';
        for (let i = 0; i < event.results.length; i += 1) {
          combined += `${event.results[i][0].transcript} `;
        }
        latest = combined.trim();
        setTranscript(latest);
      };

      recognition.onerror = () => {
        hadError = true;
        setStatus('error');
        recognitionRef.current = null;
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        if (hadError) return;
        if (latest) {
          setStatus('captured');
        } else {
          setStatus((prev) => (prev === 'listening' ? 'idle' : prev));
        }
      };

      recognition.start();
    } catch {
      setStatus('error');
    }
  };

  const handleConfirm = () => {
    const finalText = transcript.trim();
    if (!finalText || status === 'error') return;
    onConfirm(finalText);
    setTranscript('');
    setStatus('idle');
  };

  const handleCancel = () => {
    stopSession();
    setTranscript('');
    setStatus('idle');
  };

  return (
    <div className="flex flex-col items-center gap-5 w-full">
      {/* Precision Acoustic Dial */}
      <button
        type="button"
        onClick={startListening}
        aria-label={label}
        aria-pressed={status === 'listening'}
        className="vt-tactile relative w-44 h-44 sm:w-48 sm:h-48 rounded-full flex items-center justify-center cursor-pointer group focus:outline-none"
      >
        {status === 'listening' && (
          <span
            className="absolute inset-0 rounded-full border vt-aperture-pulse"
            style={{ borderColor: 'var(--vt-ink)' }}
          />
        )}

        <svg
          className={`absolute inset-0 w-full h-full ${
            status === 'listening' ? 'vt-ring-spin-fast' : 'vt-ring-spin'
          }`}
          style={{ color: 'var(--vt-muted)', opacity: status === 'listening' ? 0.8 : 0.45 }}
          viewBox="0 0 180 180"
        >
          <circle
            cx="90"
            cy="90"
            r="84"
            fill="none"
            stroke="currentColor"
            strokeWidth="0.9"
            strokeDasharray="1 7.2"
          />
          <circle cx="90" cy="90" r="74" fill="none" stroke="currentColor" strokeWidth="0.6" />
        </svg>

        <span
          className="relative w-32 h-32 sm:w-36 sm:h-36 rounded-full flex flex-col items-center justify-center gap-2 transition-transform duration-300 group-hover:scale-[1.03]"
          style={{
            backgroundColor: 'var(--vt-accent)',
            color: 'var(--vt-accent-ink)',
            boxShadow: 'var(--vt-shadow)',
          }}
        >
          {status === 'listening' ? (
            <span className="flex items-center gap-1 h-7">
              {[0, 0.12, 0.24, 0.36, 0.48].map((delay) => (
                <span
                  key={delay}
                  className="w-[3px] h-6 rounded-full vt-eq-bar"
                  style={{ backgroundColor: 'var(--vt-accent-ink)', animationDelay: `${delay}s` }}
                />
              ))}
            </span>
          ) : (
            <svg
              width="30"
              height="30"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0" />
              <line x1="12" y1="18" x2="12" y2="21" />
              <line x1="9" y1="21" x2="15" y2="21" />
            </svg>
          )}
          <span className="text-[11px] uppercase tracking-[0.2em] font-semibold">
            {status === 'listening' ? 'Stop' : label}
          </span>
        </span>
      </button>

      {status === 'idle' && (
        <p
          className="text-xs uppercase tracking-[0.14em] text-center"
          style={{ color: 'var(--vt-muted)' }}
        >
          {helperText}
        </p>
      )}

      {(status === 'listening' || status === 'captured' || status === 'error') && (
        <div
          className="vt-reveal w-full rounded-2xl p-4 space-y-4"
          style={{
            backgroundColor: 'var(--vt-bg)',
            border: '1px solid var(--vt-border)',
          }}
        >
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium leading-snug" style={{ color: 'var(--vt-ink)' }}>
                {status === 'listening'
                  ? transcript || listeningText
                  : status === 'error'
                  ? (lang === 'te' ? 'మైక్ అనుమతి లేదా నెట్‌వర్క్ సమస్య. మళ్ళీ ప్రయత్నించండి.' : lang === 'hi' ? 'माइक या नेटवर्क की समस्या। फिर से प्रयास करें।' : 'Microphone unavailable — tap Speak Again to retry.')
                  : `“${transcript}”`}
              </span>
              <span
                className="vt-num text-[11px] uppercase tracking-wider shrink-0"
                style={{ color: status === 'error' ? 'var(--vt-warn)' : 'var(--vt-muted)' }}
              >
                {status === 'listening' ? 'Live' : status === 'error' ? 'Error' : 'Captured'}
              </span>
            </div>
            {status === 'captured' && previewIntent && transcript.trim() && (
              <div
                className="text-xs font-semibold px-2.5 py-1.5 rounded-lg inline-flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--vt-surface)', border: '1px solid var(--vt-border)', color: 'var(--vt-ok)' }}
              >
                <span>→</span>
                <span>{previewIntent(transcript.trim())}</span>
              </div>
            )}
          </div>

          {(status === 'captured' || status === 'error') && (
            <div className="flex flex-wrap sm:flex-nowrap gap-2.5 pt-1">
              {status === 'captured' && (
              <button
                type="button"
                onClick={handleConfirm}
                className="vt-tactile flex-1 min-h-[48px] px-4 rounded-xl font-semibold text-xs whitespace-nowrap cursor-pointer flex items-center justify-center gap-2"
                style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
              >
                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  className="shrink-0"
                >
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                <span>{confirmText}</span>
              </button>
              )}
              <button
                type="button"
                onClick={handleCancel}
                className="vt-tactile flex-1 min-h-[48px] px-4 rounded-xl font-medium text-xs whitespace-nowrap cursor-pointer flex items-center justify-center gap-1.5"
                style={{
                  backgroundColor: 'var(--vt-surface)',
                  color: 'var(--vt-ink)',
                  border: '1px solid var(--vt-border)',
                }}
              >
                <svg
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.9"
                  className="shrink-0"
                >
                  <path d="M18 6 6 18M6 6l12 12" />
                </svg>
                <span>{retryText}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
