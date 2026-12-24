import { describe, it, expect, beforeEach } from 'vitest';
import { fieldOpsActions, getSiteMilestoneStats, type FieldOpsState } from '../fieldOpsStore';

const STORAGE_KEY = 'vt_field_ops_v1';

function readPersisted(): FieldOpsState {
  const raw = window.localStorage.getItem(STORAGE_KEY);
  expect(raw).not.toBeNull();
  return JSON.parse(raw as string) as FieldOpsState;
}

describe('fieldOpsStore', () => {
  beforeEach(() => {
    window.localStorage.clear();
    fieldOpsActions.resetDemoState();
  });

  it('adds a material with non-negative opening stock and persists it', () => {
    const created = fieldOpsActions.addMaterial({
      name: 'OPC 43 Test Cement',
      category: 'Cement',
      unit: 'bags',
      openingStock: 50,
      minSafetyLevel: 15,
      unitRate: 375,
    });
    expect(created).not.toBeNull();
    const persisted = readPersisted();
    const found = persisted.materials.find((m) => m.name === 'OPC 43 Test Cement');
    expect(found).toBeDefined();
    expect(found?.closingStock).toBe(50);
  });

  it('records attendance and updates approval status cleanly', () => {
    const initial = readPersisted();
    const workerId = initial.workers[0].id;
    fieldOpsActions.setWorkerStatus(workerId, 'H', 'Supervisor');

    const afterAtt = readPersisted();
    const updatedWorker = afterAtt.workers.find((w) => w.id === workerId);
    expect(updatedWorker?.status).toBe('H');
    expect(updatedWorker?.toPayToday).toBe(Math.round(initial.workers[0].dailyWage / 2));

    const pending = afterAtt.approvals.find((a) => a.status === 'pending');
    expect(pending).toBeDefined();
    fieldOpsActions.decideApproval(pending!.id, 'approved', 'Looks good', 'Owner');
    const afterDecide = readPersisted();
    expect(afterDecide.approvals.find((a) => a.id === pending!.id)?.status).toBe('approved');
  });

  it('enforces paymentGuard when adding payment claims and journal entries', () => {
    const blockedClaim = fieldOpsActions.addPaymentClaim({
      amount: 10000,
      vendorOrPayee: 'Duplicate Test Vendor',
      requestedBy: 'Supervisor',
      approvedBy: 'Owner',
      hasOrderRef: true,
      hasStampedDeliveryProof: true,
      utrNumber: 'UTR9988776655',
    });
    expect(blockedClaim.check.level).toBe('blocked');

    const blockedJournal = fieldOpsActions.addJournalEntry({
      reference: 'UTR9988776655',
      account: 'Cement Payable',
      description: 'Duplicate bank ref test',
      debit: 5000,
      credit: 0,
    });
    expect(blockedJournal.ok).toBe(false);
    expect(blockedJournal.level).toBe('blocked');
  });

  it('computes site milestone stats accurately', () => {
    const stats = getSiteMilestoneStats(
      [
        {
          id: 'ms-1',
          project: 'Alpha Site',
          task: 'Foundation',
          wbsLevel: '1.1',
          startDate: '2026-01-01',
          endDate: '2026-01-15',
          progress: 100,
          status: 'Completed',
          criticalPath: true,
          assignedEngineer: 'Raju',
        },
        {
          id: 'ms-2',
          project: 'Alpha Site',
          task: 'Plinth',
          wbsLevel: '1.2',
          startDate: '2026-01-16',
          endDate: '2026-01-30',
          progress: 50,
          status: 'In Progress',
          criticalPath: false,
          assignedEngineer: 'Kiran',
        },
      ],
      'Alpha Site'
    );
    expect(stats.total).toBe(2);
    expect(stats.completed).toBe(1);
    expect(stats.pct).toBe(75);
  });
});
