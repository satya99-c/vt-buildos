import React, { useEffect, useRef, useState } from 'react';
import { Volume2 } from 'lucide-react';
import { speakInLanguage, type FieldLang } from './VoiceAperture';
import { useLanguage } from '../i18n';

export function isSpeechSynthesisSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    'speechSynthesis' in window &&
    typeof window.speechSynthesis?.speak === 'function' &&
    typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export interface SpeakButtonProps {
  text: string;
  lang?: FieldLang;
  label?: string;
  size?: 'sm' | 'md';
  className?: string;
  stopPropagation?: boolean;
  disabled?: boolean;
}

export const SpeakButton: React.FC<SpeakButtonProps> = ({
  text,
  lang,
  label,
  size = 'sm',
  className = '',
  stopPropagation = false,
  disabled = false,
}) => {
  const { lang: ctxLang, t } = useLanguage();
  const activeLang = lang ?? ctxLang;
  const [speaking, setSpeaking] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, []);

  if (!isSpeechSynthesisSupported()) {
    return null;
  }

  const resolvedLabel = label ?? t.audio.listen;

  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (stopPropagation) {
      e.stopPropagation();
    }
    if (disabled || !text.trim()) return;
    speakInLanguage(text, activeLang);
    setSpeaking(true);
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setSpeaking(false);
      timerRef.current = null;
    }, 1200);
  };

  const sizeClass =
    size === 'md'
      ? 'min-h-[38px] px-2.5 gap-1.5 rounded-xl text-xs font-semibold'
      : 'w-8 h-8 rounded-lg';

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled}
      aria-label={resolvedLabel}
      title={resolvedLabel}
      data-speaking={speaking ? 'true' : 'false'}
      className={`inline-flex items-center justify-center shrink-0 border transition cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        speaking
          ? 'bg-emerald-600 border-emerald-500 text-white'
          : 'bg-[#0E1424] border-white/10 text-cyan-400 hover:border-cyan-400/50 hover:text-cyan-300'
      } ${sizeClass} ${className}`}
    >
      <Volume2 className={`${size === 'md' ? 'w-4 h-4' : 'w-3.5 h-3.5'} ${speaking ? 'animate-pulse' : ''}`} />
      {size === 'md' && <span>{t.audio.listen}</span>}
    </button>
  );
};
