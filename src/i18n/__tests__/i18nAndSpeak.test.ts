import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  en,
  te,
  hi,
  LANG_STORAGE_KEY,
  LanguageProvider,
  useLanguage,
} from '../index';
import { SpeakButton, isSpeechSynthesisSupported } from '../../components/SpeakButton';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function shapeOf(obj: Record<string, unknown>, prefix = ''): string[] {
  return Object.entries(obj)
    .flatMap(([k, v]) => {
      const path = prefix ? `${prefix}.${k}` : k;
      if (v && typeof v === 'object') {
        return shapeOf(v as Record<string, unknown>, path);
      }
      return [`${path}:${typeof v}`];
    })
    .sort();
}

describe('i18n message packs', () => {
  it('keeps identical key shapes across en, te, and hi', () => {
    const enShape = shapeOf(en as unknown as Record<string, unknown>);
    expect(shapeOf(te as unknown as Record<string, unknown>)).toEqual(enShape);
    expect(shapeOf(hi as unknown as Record<string, unknown>)).toEqual(enShape);
  });

  it('uses native Telugu and Hindi scripts and working speech formatters', () => {
    expect(te.langName).toBe('తెలుగు');
    expect(hi.langName).toBe('हिन्दी');
    expect(te.nav.work).toMatch(/[\u0C00-\u0C7F]/);
    expect(hi.nav.work).toMatch(/[\u0900-\u097F]/);

    expect(en.dashboard.summarySpeech('VT', 4, 12)).toContain('4');
    expect(te.dashboard.summarySpeech('VT', 4, 12)).toContain('12');
    expect(hi.workforce.wagesSpeech(5, 2, 4200)).toContain('4200');
    expect(en.audio.listenTo('Workers')).toBe('Listen to Workers');
  });
});

describe('LanguageProvider & SpeakButton', () => {
  let container: HTMLDivElement;
  let root: Root;

  beforeEach(() => {
    localStorage.clear();
    container = document.createElement('div');
    document.body.appendChild(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(async () => {
      root.unmount();
    });
    container.remove();
    vi.restoreAllMocks();
    delete (window as unknown as Record<string, unknown>).speechSynthesis;
    delete (globalThis as unknown as Record<string, unknown>).SpeechSynthesisUtterance;
  });

  it('reads initial language from localStorage and persists updates', async () => {
    localStorage.setItem(LANG_STORAGE_KEY, 'te');

    const Probe: React.FC = () => {
      const { lang, setLang, t } = useLanguage();
      return React.createElement(
        'div',
        null,
        React.createElement('span', { 'data-testid': 'lang' }, lang),
        React.createElement('span', { 'data-testid': 'work' }, t.nav.work),
        React.createElement(
          'button',
          { type: 'button', 'data-testid': 'to-hi', onClick: () => setLang('hi') },
          'HI'
        ),
        React.createElement(
          'button',
          { type: 'button', 'data-testid': 'to-en', onClick: () => setLang('en') },
          'EN'
        )
      );
    };

    await act(async () => {
      root.render(React.createElement(LanguageProvider, null, React.createElement(Probe)));
    });

    expect(container.querySelector('[data-testid="lang"]')?.textContent).toBe('te');
    expect(container.querySelector('[data-testid="work"]')?.textContent).toBe('పనులు');
    expect(document.documentElement.lang).toBe('te');
    expect(document.documentElement.getAttribute('data-lang')).toBe('te');

    await act(async () => {
      (container.querySelector('[data-testid="to-hi"]') as HTMLButtonElement).click();
    });
    expect(container.querySelector('[data-testid="lang"]')?.textContent).toBe('hi');
    expect(container.querySelector('[data-testid="work"]')?.textContent).toBe('काम');
    expect(document.documentElement.lang).toBe('hi');
    expect(document.documentElement.getAttribute('data-lang')).toBe('hi');
    expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('hi');

    await act(async () => {
      (container.querySelector('[data-testid="to-en"]') as HTMLButtonElement).click();
    });
    expect(document.documentElement.lang).toBe('en');
    expect(document.documentElement.getAttribute('data-lang')).toBe('en');
    expect(localStorage.getItem(LANG_STORAGE_KEY)).toBe('en');
  });

  it('hides SpeakButton gracefully when speechSynthesis is unavailable', async () => {
    expect(isSpeechSynthesisSupported()).toBe(false);

    await act(async () => {
      root.render(
        React.createElement(
          LanguageProvider,
          null,
          React.createElement(SpeakButton, { text: 'Hello site', label: 'Listen' })
        )
      );
    });

    expect(container.querySelector('button')).toBeNull();
  });

  it('speaks using the active language BCP-47 tag when supported', async () => {
    const spoken: Array<{ text: string; lang: string }> = [];
    const speakMock = vi.fn((u: { text: string; lang: string }) => {
      spoken.push({ text: u.text, lang: u.lang });
    });

    class MockUtterance {
      text: string;
      lang = '';
      rate = 1;
      voice: unknown = null;
      constructor(text: string) {
        this.text = text;
      }
    }

    (globalThis as unknown as Record<string, unknown>).SpeechSynthesisUtterance = MockUtterance;
    (window as unknown as Record<string, unknown>).speechSynthesis = {
      cancel: vi.fn(),
      speak: speakMock,
      getVoices: () => [{ lang: 'te-IN' }, { lang: 'hi-IN' }, { lang: 'en-IN' }],
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      speaking: false,
    };

    expect(isSpeechSynthesisSupported()).toBe(true);

    await act(async () => {
      root.render(
        React.createElement(
          LanguageProvider,
          { lang: 'te' },
          React.createElement(SpeakButton, { text: 'కూలీలు', label: 'Listen to workers' })
        )
      );
    });

    const btn = container.querySelector('button') as HTMLButtonElement;
    expect(btn).not.toBeNull();

    await act(async () => {
      btn.click();
    });

    expect(speakMock).toHaveBeenCalledTimes(1);
    expect(spoken[0]).toEqual({ text: 'కూలీలు', lang: 'te-IN' });
  });
});
