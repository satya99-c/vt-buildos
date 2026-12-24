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

  it('clamps stepMaterial closingStock to 0 without throwing and assigns unique IDs in batch addTeamMember', () => {
    const initial = readPersisted();
    const mat = initial.materials[0];
    expect(() => fieldOpsActions.stepMaterial(mat.id, -(mat.closingStock + 999), 'Supervisor')).not.toThrow();
    const afterStep = readPersisted();
    expect(afterStep.materials.find((m) => m.id === mat.id)?.closingStock).toBe(0);

    const beforeIds = new Set(afterStep.team.map((t) => t.id));
    for (let i = 0; i < 5; i += 1) {
      fieldOpsActions.addTeamMember({
        name: `Batch Member ${i}`,
        role: 'Supervisor',
        site: 'Alpha Site',
        lang: 'en',
        easyMode: true,
        contact: `+91 900000000${i}`,
      });
    }
    const afterBatch = readPersisted();
    const addedIds = afterBatch.team.filter((t) => !beforeIds.has(t.id)).map((t) => t.id);
    expect(addedIds).toHaveLength(5);
    expect(new Set(addedIds).size).toBe(5);
  });

  it('persists norms, stilt flag, and custom overrides in saveBOQProposal', () => {
    const saved = fieldOpsActions.saveBOQProposal({
      clientName: 'Sita Rao',
      projectName: 'Kakinada Heights',
      plotWidth: 40,
      plotLength: 60,
      floors: 3,
      builtUpPerFloor: 1172,
      finishQuality: 'Premium',
      contractorMarginPct: 12,
      totalBuiltUpArea: 4161,
      grandTotal: 9500000,
      ratePerSqFt: 2283,
      useGovtNorms: true,
      buildingType: 'apartment',
      floorsAboveGround: 3,
      roadWidthM: 12,
      hasStilt: true,
      customSetbacks: { front: 10, rear: 6 },
      customFloorAreas: { 0: 1100 },
      customRates: { cement: 410, steel: 68000 },
    });

    const persisted = readPersisted();
    const found = persisted.boqProposals.find((p) => p.id === saved.id);
    expect(found).toBeDefined();
    expect(found?.useGovtNorms).toBe(true);
    expect(found?.hasStilt).toBe(true);
    expect(found?.buildingType).toBe('apartment');
    expect(found?.customSetbacks).toEqual({ front: 10, rear: 6 });
    expect(found?.customFloorAreas).toEqual({ 0: 1100 });
    expect(found?.customRates).toEqual({ cement: 410, steel: 68000 });
  });
});
