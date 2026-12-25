import React, { useEffect, useRef, useState } from 'react';
import { Check, Mic, MicOff, RotateCcw, Volume2 } from 'lucide-react';
import { FieldLang, LANG_TO_BCP47, speakInLanguage } from './VoiceAperture';

interface VoiceActionCopy {
  label: string;
  hint: string;
  listening: string;
  confirmPrompt: string;
  yes: string;
  retry: string;
  unsupported: string;
  savedSpoken: string;
  samples: string[];
}

const VOICE_COPY: Record<FieldLang, VoiceActionCopy> = {
  en: {
    label: 'EN',
    hint: 'Tap & speak: "10 cement bags came"',
    listening: 'Listening… tap to stop',
    confirmPrompt: 'Save this update?',
    yes: 'Yes, Save',
    retry: 'Try Again',
    unsupported: "Voice input isn't supported in this browser — type below or tap a sample phrase.",
    savedSpoken: 'Site update saved.',
    samples: [
      '10 cement bags came at Gate 2',
      'Completed 2nd floor column curing',
    ],
  },
  te: {
    label: 'తెలుగు',
    hint: 'నొక్కి మాట్లాడండి: "10 సిమెంట్ బస్తాలు వచ్చాయి"',
    listening: 'వింటోంది… ఆపడానికి నొక్కండి',
    confirmPrompt: 'ఈ అప్‌డేట్ సేవ్ చేయాలా?',
    yes: 'అవును, సేవ్ చేయి',
    retry: 'మళ్లీ ప్రయత్నించు',
    unsupported: 'ఈ బ్రౌజర్‌లో వాయిస్ సపోర్ట్ లేదు — క్రింద టైప్ చేయండి లేదా నమూనా నొక్కండి.',
    savedSpoken: 'సైట్ అప్‌డేట్ సేవ్ అయింది.',
    samples: [
      '10 సిమెంట్ బస్తాలు గేట్ 2 దగ్గర వచ్చాయి',
      '2వ అంతస్తు కాలమ్ క్యూరింగ్ పూర్తయింది',
    ],
  },
  hi: {
    label: 'हिन्दी',
    hint: 'टैप करके बोलें: "10 सीमेंट बैग आए"',
    listening: 'सुन रहा हूँ… रोकने के लिए टैप करें',
    confirmPrompt: 'क्या यह अपडेट सेव करें?',
    yes: 'हाँ, सेव करें',
    retry: 'फिर से बोलें',
    unsupported: 'इस ब्राउज़र में वॉइस सपोर्ट नहीं है — नीचे टाइप करें या नमूना टैप करें।',
    savedSpoken: 'साइट अपडेट सेव हो गया।',
    samples: [
      '10 सीमेंट बैग गेट 2 पर आए',
      'दूसरी मंजिल के कॉलम की क्योरिंग पूरी हुई',
    ],
  },
};

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionConstructor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionConstructor;
    webkitSpeechRecognition?: SpeechRecognitionConstructor;
  };
  return win.SpeechRecognition || win.webkitSpeechRecognition || null;
}

interface VoiceActionBarProps {
  lang: FieldLang;
  onSelectLang: (lang: FieldLang) => void;
  transcript: string;
  onTranscriptChange: (next: string) => void;
  onConfirmSave: (text: string, lang: FieldLang) => void;
}

export const VoiceActionBar: React.FC<VoiceActionBarProps> = ({
  lang,
  onSelectLang,
  transcript,
  onTranscriptChange,
  onConfirmSave,
}) => {
  const copy = VOICE_COPY[lang];
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const [speechSupported] = useState<boolean>(() => Boolean(getSpeechRecognitionCtor()));
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  useEffect(() => {
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;

    const recognition = new Ctor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = LANG_TO_BCP47[lang];

    recognition.onresult = (event: SpeechRecognitionEventLike) => {
      let combined = '';
      for (let i = 0; i < event.results.length; i += 1) {
        combined += `${event.results[i][0].transcript} `;
      }
      onTranscriptChange(combined.trim());
    };

    recognition.onerror = (event: { error: string }) => {
      setIsRecording(false);
      stopTimer();
      setMicError(event.error === 'not-allowed' ? 'Microphone access blocked. Allow mic or type below.' : null);
    };

    recognition.onend = () => {
      setIsRecording(false);
      stopTimer();
    };

    recognitionRef.current = recognition;

    return () => {
      stopTimer();
      try {
        recognition.stop();
      } catch {
        // ignore InvalidStateError if already stopped
      }
      recognitionRef.current = null;
    };
  }, [lang, onTranscriptChange]);

  const handleToggleMic = () => {
    setMicError(null);
    if (isRecording) {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      setIsRecording(false);
      stopTimer();
      return;
    }

    if (!recognitionRef.current) {
      return;
    }

    try {
      recognitionRef.current.lang = LANG_TO_BCP47[lang];
      setRecordingSeconds(0);
      recognitionRef.current.start();
      setIsRecording(true);
      timerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => prev + 1);
      }, 1000);
    } catch {
      setIsRecording(false);
      stopTimer();
      setMicError('Could not start microphone — try a sample phrase or type below.');
    }
  };

  const handleConfirm = () => {
    const clean = transcript.trim();
    if (!clean) return;
    onConfirmSave(clean, lang);
    speakInLanguage(copy.savedSpoken, lang);
  };

  const handleRetry = () => {
    setMicError(null);
    onTranscriptChange('');
  };

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-[#090D16] border border-cyan-400/25 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-xl p-1 bg-[#0E1424] border border-white/10 text-xs font-semibold"
          role="group"
          aria-label="Voice language"
        >
          {(['en', 'te', 'hi'] as FieldLang[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => onSelectLang(code)}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition whitespace-nowrap ${
                lang === code
                  ? 'bg-cyan-400 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {VOICE_COPY[code].label}
            </button>
          ))}
        </div>

        <span className="text-[11px] font-mono text-cyan-300 bg-[#0E1424] border border-cyan-400/30 px-2.5 py-1 rounded-full">
          {LANG_TO_BCP47[lang]}
        </span>
      </div>

      <div className="flex flex-col sm:flex-row items-center gap-4">
        <button
          type="button"
          onClick={handleToggleMic}
          disabled={!speechSupported}
          aria-label={isRecording ? 'Stop voice recording' : 'Start voice recording'}
          className={`relative w-16 h-16 rounded-full flex items-center justify-center shrink-0 transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
            isRecording
              ? 'bg-rose-500 text-white shadow-lg shadow-rose-500/40 animate-pulse'
              : 'bg-cyan-400 text-slate-950 hover:bg-cyan-300 shadow-lg shadow-cyan-500/20'
          }`}
        >
          {isRecording ? <MicOff className="w-7 h-7" /> : <Mic className="w-7 h-7" />}
        </button>

        <div className="flex-1 min-w-0 text-center sm:text-left space-y-2">
          <div className="text-sm font-bold text-white">
            {isRecording
              ? `${copy.listening} (00:${recordingSeconds < 10 ? `0${recordingSeconds}` : recordingSeconds})`
              : copy.hint}
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            {copy.samples.map((phrase) => (
              <button
                key={phrase}
                type="button"
                onClick={() => {
                  setMicError(null);
                  onTranscriptChange(phrase);
                }}
                className="px-3 py-1.5 rounded-full bg-[#0E1424] border border-white/10 hover:border-cyan-400/60 text-[11px] font-medium text-slate-200 cursor-pointer transition"
              >
                &ldquo;{phrase}&rdquo;
              </button>
            ))}
          </div>
        </div>
      </div>

      {!speechSupported && (
        <div className="px-3.5 py-2.5 rounded-xl bg-amber-500/15 border border-amber-400/40 text-amber-200 text-xs">
          {copy.unsupported}
        </div>
      )}

      {micError && (
        <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-rose-200 text-xs">
          {micError}
        </div>
      )}

      {transcript.trim().length > 0 && !isRecording && (
        <div className="p-4 rounded-2xl bg-[#0E1424] border border-emerald-500/40 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div className="space-y-1 min-w-0">
              <div className="text-[11px] uppercase tracking-wider font-semibold text-emerald-400">
                {copy.confirmPrompt}
              </div>
              <p className="text-sm font-medium text-white break-words">
                &ldquo;{transcript}&rdquo;
              </p>
            </div>
            <button
              type="button"
              onClick={() => speakInLanguage(transcript, lang)}
              aria-label="Read captured update aloud"
              className="p-2 rounded-xl bg-[#090D16] border border-white/10 text-cyan-300 hover:border-cyan-400 cursor-pointer shrink-0"
            >
              <Volume2 className="w-4 h-4" />
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleConfirm}
              className="min-h-[44px] px-5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition"
            >
              <Check className="w-4 h-4 stroke-[2.5]" />
              <span>{copy.yes}</span>
            </button>
            <button
              type="button"
              onClick={handleRetry}
              className="min-h-[44px] px-4 rounded-xl bg-[#090D16] border border-white/15 text-slate-200 hover:text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{copy.retry}</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
