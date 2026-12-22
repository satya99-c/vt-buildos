import { WorkerAttendance, InventoryItem } from '../types';

export type ParsedVoiceIntent =
  | {
      type: 'crew-roll';
      summary: string;
      updates: Array<{ id: string; name: string; status: 'P' | 'H' | 'A' }>;
    }
  | {
      type: 'material-step';
      summary: string;
      materialId: string;
      materialName: string;
      delta: number;
    }
  | {
      type: 'safety-alert';
      summary: string;
      detail: string;
    }
  | {
      type: 'generic-note';
      summary: string;
      detail: string;
    };

const SAFETY_WORDS = [
  'danger',
  'hazard',
  'wire',
  'shock',
  'leak',
  'crack',
  'fall',
  'helmet',
  'unsafe',
  'broken',
  'accident',
  'pramadam',
  'khatra',
  'problem',
];

const OUT_WORDS = ['used', 'use', 'issued', 'spent', 'gone', 'vaadam', 'vadina', 'ayindi', 'nikala', 'karch'];
const IN_WORDS = ['came', 'arrived', 'received', 'delivered', 'added', 'vachayi', 'vachindi', 'aaya', 'aaye'];
const ALL_WORDS = ['all', 'everyone', 'same', 'yesterday', 'andaruu', 'andaru', 'sab', 'sabhi', 'kal'];
const HALF_WORDS = ['half', 'lunch', 'sagam', 'aadha', 'adha'];
const ABSENT_WORDS = ['absent', 'off', 'leave', 'missing', 'did not come', "didn't come", 'not come', 'raaledu', 'raledu', 'nahi', 'nahin', 'gair'];

function hasWord(text: string, words: string[]): boolean {
  return words.some((w) => {
    const escaped = w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(?:^|[^a-z0-9])${escaped}(?:$|[^a-z0-9])`, 'i').test(text);
  });
}

function extractNumber(text: string): number | null {
  // Strip block/floor identifiers like "block 2" before extracting quantity
  const cleaned = text.replace(/\b(?:block|floor|level|phase)\s*\d+\b/gi, '');
  const match = cleaned.match(/(-?\d+(?:\.\d+)?)/);
  if (!match) return null;
  const num = Number(match[1]);
  return Number.isFinite(num) && num > 0 ? Math.min(num, 99999) : null;
}

/**
 * Parses natural English, Tenglish, or Hinglish field speech into structured,
 * previewable ERP actions before anything is saved.
 */
export function parseVoiceCommand(
  rawTranscript: string,
  workers: WorkerAttendance[],
  materials: InventoryItem[]
): ParsedVoiceIntent {
  const text = rawTranscript.trim();
  const lower = text.toLowerCase();

  // 1. Safety / Hazard Alert detection (ignore negated phrases like "no problem")
  const hasNegatedProblem = /\bno\s+problem\b/i.test(lower);
  const safetyMatched = hasWord(lower, SAFETY_WORDS.filter((w) => !(w === 'problem' && hasNegatedProblem)));
  if (safetyMatched) {
    return {
      type: 'safety-alert',
      summary: 'Flag priority safety alert',
      detail: text,
    };
  }

  // 2. Crew Roll Call ("all came except Raju half day", "same as yesterday except Kiran absent")
  const hasAll = hasWord(lower, ALL_WORDS);
  const hasExceptionCue = /\b(except|but|leave|absent|half|tappa|chhod)\b/i.test(lower);
  const mentionedWorkers = workers.filter((w) => {
    const firstName = w.name.toLowerCase().split(' ')[0];
    return hasWord(lower, [firstName, w.name.toLowerCase()]);
  });

  if (hasAll || mentionedWorkers.length > 0) {
    const updates: Array<{ id: string; name: string; status: 'P' | 'H' | 'A' }> = [];

    if (hasAll) {
      workers.forEach((w) => {
        updates.push({ id: w.id, name: w.name, status: 'P' });
      });
    }

    // Apply per-worker exception clauses scoped to each worker's local phrase
    mentionedWorkers.forEach((w) => {
      const firstName = w.name.toLowerCase().split(' ')[0];
      const idx = lower.indexOf(firstName);
      const afterText = lower.slice(idx, Math.min(lower.length, idx + 28)).split(/[,.;]/)[0];
      let nextStatus: 'P' | 'H' | 'A' = 'P';
      if (hasWord(afterText, HALF_WORDS)) {
        nextStatus = 'H';
      } else if (hasWord(afterText, ABSENT_WORDS)) {
        nextStatus = 'A';
      } else if (hasAll && hasExceptionCue && !hasWord(afterText, IN_WORDS) && !/\bincluding\b/i.test(lower)) {
        nextStatus = 'A';
      }

      const existing = updates.find((u) => u.id === w.id);
      if (existing) {
        existing.status = nextStatus;
      } else {
        updates.push({ id: w.id, name: w.name, status: nextStatus });
      }
    });

    if (updates.length > 0) {
      const fullCount = updates.filter((u) => u.status === 'P').length;
      const halfCount = updates.filter((u) => u.status === 'H').length;
      const offCount = updates.filter((u) => u.status === 'A').length;
      const parts = [
        fullCount > 0 ? `${fullCount} Full` : '',
        halfCount > 0 ? `${halfCount} Half` : '',
        offCount > 0 ? `${offCount} Off` : '',
      ].filter(Boolean);
      const unmatchedWarning =
        hasExceptionCue && mentionedWorkers.length === 0 ? ' (check spelling — name not found)' : '';
      return {
        type: 'crew-roll',
        summary: `Crew roll: ${parts.join(', ')}${unmatchedWarning}`,
        updates,
      };
    }
  }

  // 3. Material Movement ("10 cement bags came", "used 2 loads sand")
  const matMatchers: Array<{ match: string[]; category: InventoryItem['category']; defaultStep: number }> = [
    { match: ['cement', 'bag', 'bags', 'simment', 'basta'], category: 'Cement', defaultStep: 10 },
    { match: ['steel', 'rod', 'rods', 'rebar', 'sariya', 'tmt'], category: 'Steel', defaultStep: 1 },
    { match: ['sand', 'isuka', 'ret', 'load', 'loads'], category: 'Aggregates', defaultStep: 1 },
    { match: ['brick', 'bricks', 'ituka', 'eent'], category: 'Masonry', defaultStep: 500 },
  ];

  for (const matcher of matMatchers) {
    if (hasWord(lower, matcher.match)) {
      const candidates = materials.filter((m) => m.category === matcher.category);
      let item = candidates[0];
      if (matcher.category === 'Steel' && lower.includes('12mm')) {
        item = candidates.find((m) => m.name.includes('12mm')) || item;
      } else if (matcher.category === 'Steel' && lower.includes('16mm')) {
        item = candidates.find((m) => m.name.includes('16mm')) || item;
      }
      if (item) {
        const qty = extractNumber(lower) ?? matcher.defaultStep;
        const isOut = hasWord(lower, OUT_WORDS);
        const delta = isOut ? -qty : qty;
        const shortName =
          item.category === 'Cement'
            ? 'Cement'
            : item.category === 'Steel'
            ? item.name.includes('12mm')
              ? 'Steel 12mm'
              : 'Steel 16mm'
            : item.category === 'Aggregates'
            ? 'River Sand'
            : 'Red Bricks';
        return {
          type: 'material-step',
          summary: `${delta > 0 ? `+${delta}` : delta} ${shortName}`,
          materialId: item.id,
          materialName: shortName,
          delta,
        };
      }
    }
  }

  // 4. Fallback: structured field voice log routed to Admin Inbox
  return {
    type: 'generic-note',
    summary: 'Log voice note to Admin Inbox',
    detail: text,
  };
}
