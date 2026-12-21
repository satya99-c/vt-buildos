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

function extractNumber(text: string): number | null {
  const match = text.match(/\b(\d{1,5})\b/);
  return match ? Number(match[1]) : null;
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

  // 1. Safety / Hazard Alert detection
  if (SAFETY_WORDS.some((w) => lower.includes(w))) {
    return {
      type: 'safety-alert',
      summary: 'Flag priority safety alert',
      detail: text,
    };
  }

  // 2. Crew Roll Call ("all came except Raju half day", "same as yesterday except Kiran absent")
  const hasAll = ALL_WORDS.some((w) => lower.includes(w));
  const mentionedWorkers = workers.filter((w) => {
    const firstName = w.name.toLowerCase().split(' ')[0];
    return lower.includes(firstName) || lower.includes(w.name.toLowerCase());
  });

  if (hasAll || mentionedWorkers.length > 0) {
    const updates: Array<{ id: string; name: string; status: 'P' | 'H' | 'A' }> = [];

    if (hasAll) {
      workers.forEach((w) => {
        updates.push({ id: w.id, name: w.name, status: 'P' });
      });
    }

    // Apply per-worker exception clauses
    mentionedWorkers.forEach((w) => {
      const firstName = w.name.toLowerCase().split(' ')[0];
      const idx = lower.indexOf(firstName);
      const localWindow = lower.slice(Math.max(0, idx - 18), Math.min(lower.length, idx + 36));
      let nextStatus: 'P' | 'H' | 'A' = hasAll ? 'A' : 'P';
      if (HALF_WORDS.some((hw) => localWindow.includes(hw))) {
        nextStatus = 'H';
      } else if (ABSENT_WORDS.some((aw) => localWindow.includes(aw))) {
        nextStatus = 'A';
      } else if (!hasAll) {
        nextStatus = 'P';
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
      const hasExceptionCue = /\b(except|but|only|leave|absent|half|tappa|chhod)\b/i.test(lower);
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
    if (matcher.match.some((kw) => lower.includes(kw))) {
      const item = materials.find((m) => m.category === matcher.category) || materials[0];
      if (item) {
        const qty = extractNumber(lower) ?? matcher.defaultStep;
        const isOut = OUT_WORDS.some((ow) => lower.includes(ow)) && !IN_WORDS.some((iw) => lower.includes(iw));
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
