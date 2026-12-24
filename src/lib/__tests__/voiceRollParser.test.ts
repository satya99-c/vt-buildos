import { describe, it, expect } from 'vitest';
import { parseVoiceCommand } from '../voiceRollParser';
import type { InventoryItem, WorkerAttendance } from '../../types';

const workers: WorkerAttendance[] = [
  { id: 'w-1', name: 'Raju Narayana', role: 'Mason', category: 'Mason', dailyWage: 950, assignedSite: 'Block A', status: 'P', toPayToday: 950, mobile: '9000000001' },
  { id: 'w-2', name: 'Kiran Kumar', role: 'Helper', category: 'Unskilled', dailyWage: 650, assignedSite: 'Block A', status: 'P', toPayToday: 650, mobile: '9000000002' },
  { id: 'w-3', name: 'Suresh Babu', role: 'Bar Bender', category: 'Bar Bender', dailyWage: 900, assignedSite: 'Block A', status: 'P', toPayToday: 900, mobile: '9000000003' },
];

const materials: InventoryItem[] = [
  {
    id: 'm-cement',
    name: 'UltraTech OPC 53 Cement',
    category: 'Cement',
    unit: 'bags',
    openingStock: 100,
    purchased: 50,
    issued: 30,
    closingStock: 120,
    minSafetyLevel: 40,
    unitRate: 385,
    lastUpdated: '2026-12-24',
  },
  {
    id: 'm-steel',
    name: 'Fe-550D TMT Steel Bars',
    category: 'Steel',
    unit: 'tons',
    openingStock: 10,
    purchased: 5,
    issued: 3,
    closingStock: 12,
    minSafetyLevel: 4,
    unitRate: 62000,
    lastUpdated: '2026-12-24',
  },
];

describe('parseVoiceCommand', () => {
  it('flags safety hazards across English, Tenglish, and Hinglish', () => {
    expect(parseVoiceCommand('Exposed live wire near stair', workers, materials).type).toBe('safety-alert');
    expect(parseVoiceCommand('Site lo pedda pramadam undi', workers, materials).type).toBe('safety-alert');
    expect(parseVoiceCommand('Scaffold khatra hai', workers, materials).type).toBe('safety-alert');
  });

  it('does not flag negated "no problem" as a safety alert', () => {
    expect(parseVoiceCommand('All work fine, no problem today', workers, materials).type).not.toBe('safety-alert');
  });

  it('parses bulk crew roll call with half-day and absent exceptions', () => {
    const res = parseVoiceCommand('all came except Raju half day and Kiran absent', workers, materials);
    expect(res.type).toBe('crew-roll');
    if (res.type === 'crew-roll') {
      const byId = Object.fromEntries(res.updates.map((u) => [u.id, u.status]));
      expect(byId['w-1']).toBe('H');
      expect(byId['w-2']).toBe('A');
      expect(byId['w-3']).toBe('P');
    }
  });

  it('parses material usage and delivery while ignoring block/floor numbers', () => {
    const used = parseVoiceCommand('Floor 2 used 25 bags cement', workers, materials);
    expect(used.type).toBe('material-step');
    if (used.type === 'material-step') {
      expect(used.materialId).toBe('m-cement');
      expect(used.delta).toBe(-25);
    }

    const came = parseVoiceCommand('Block 3 received 40 bags cement', workers, materials);
    expect(came.type).toBe('material-step');
    if (came.type === 'material-step') {
      expect(came.materialId).toBe('m-cement');
      expect(came.delta).toBe(40);
    }
  });

  it('falls back to generic-note when no structured intent matches', () => {
    const res = parseVoiceCommand('Meet architect tomorrow morning', workers, materials);
    expect(res.type).toBe('generic-note');
  });
});
