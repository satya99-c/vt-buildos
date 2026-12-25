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
    fieldOpsActions.addWorker({
      name: 'Test Mason',
      role: 'Mason',
      category: 'Skilled',
      dailyWage: 800,
      assignedSite: 'Project 5 - Duplex',
      status: 'P',
      mobile: '9999999991',
    });
    const initial = readPersisted();
    const workerId = initial.workers[0].id;
    fieldOpsActions.setWorkerStatus(workerId, 'H', 'Supervisor');

    const afterAtt = readPersisted();
    const updatedWorker = afterAtt.workers.find((w) => w.id === workerId);
    expect(updatedWorker?.status).toBe('H');
    expect(updatedWorker?.toPayToday).toBe(Math.round(initial.workers[0].dailyWage / 2));

    fieldOpsActions.submitApproval({
      kind: 'Material',
      title: 'Test approval request',
      detail: 'Test detail',
      from: 'Supervisor',
    });
    const pending = readPersisted().approvals.find((a) => a.status === 'pending');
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
    fieldOpsActions.addMaterial({
      name: 'Test Cement',
      category: 'Cement',
      unit: 'Qty',
      openingStock: 20,
      minSafetyLevel: 5,
      unitRate: 300,
    });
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

  it('isolates workers, materials, approvals, tasks, photoCount, and auditLog across sites', () => {
    fieldOpsActions.addWorker({
      name: 'Grandeur Mason',
      role: 'Mason',
      category: 'Skilled',
      dailyWage: 750,
      assignedSite: 'Project 5 - Duplex',
      status: 'P',
      mobile: '9999999992',
    });
    fieldOpsActions.addMaterial({
      name: 'Grandeur Cement',
      category: 'Cement',
      unit: 'Qty',
      openingStock: 40,
      minSafetyLevel: 10,
      unitRate: 320,
    });
    const initialGrandeur = readPersisted();
    const grandeurWorkerId = initialGrandeur.workers[0].id;
    const grandeurWorkerStatus = initialGrandeur.workers[0].status;
    const grandeurCement = initialGrandeur.materials[0];
    const grandeurCementStock = grandeurCement.closingStock;
    const grandeurTasksCount = initialGrandeur.tasks.length;
    const grandeurApprovalsCount = initialGrandeur.approvals.length;
    const grandeurAuditCount = initialGrandeur.auditLog.length;

    const created = fieldOpsActions.createSite('Skyline Block B');
    expect(created).not.toBeNull();
    expect(created?.id).toBe('skyline-block-b');

    const skylineInitial = readPersisted();
    expect(skylineInitial.activeSiteId).toBe('skyline-block-b');
    expect(skylineInitial.siteName).toBe('Skyline Block B');
    expect(skylineInitial.tasks).toHaveLength(0);
    expect(skylineInitial.approvals).toHaveLength(0);

    // Seed and mutate attendance, cement stock, tasks, and photo approvals on Skyline Block B
    fieldOpsActions.addWorker({
      name: 'Skyline Mason',
      role: 'Mason',
      category: 'Skilled',
      dailyWage: 800,
      assignedSite: 'Skyline Block B',
      status: 'P',
      mobile: '9999999994',
    });
    fieldOpsActions.addMaterial({
      name: 'Skyline Cement',
      category: 'Cement',
      unit: 'Qty',
      openingStock: 30,
      minSafetyLevel: 5,
      unitRate: 300,
    });
    const skylineSeeded = readPersisted();
    fieldOpsActions.setWorkerStatus(skylineSeeded.workers[0].id, 'A', 'Supervisor');
    fieldOpsActions.stepMaterial(skylineSeeded.materials[0].id, 25, 'Supervisor');
    fieldOpsActions.addTask({ title: 'Pour Block B footing', block: 'B1', bucket: 'today' }, 'Supervisor');
    fieldOpsActions.submitApproval({
      kind: 'Photo',
      title: 'Skyline gate proof',
      detail: 'Morning check-in',
      from: 'Supervisor',
      urgent: false,
      photoDataUrl: 'data:image/png;base64,AAAA',
    });

    const skylineMutated = readPersisted();
    expect(skylineMutated.workers[0].status).toBe('A');
    expect(skylineMutated.materials[0].closingStock).toBe(grandeurCementStock + 25);
    expect(skylineMutated.tasks).toHaveLength(1);
    expect(skylineMutated.approvals).toHaveLength(1);
    expect(skylineMutated.photoCount).toBe(1);

    // Switch back to VT Grandeur Luxury Towers — nothing may be overwritten
    fieldOpsActions.selectSite('VT Grandeur Luxury Towers');
    const backToGrandeur = readPersisted();
    expect(backToGrandeur.siteName).toBe('VT Grandeur Luxury Towers');
    expect(backToGrandeur.workers.find((w) => w.id === grandeurWorkerId)?.status).toBe(grandeurWorkerStatus);
    expect(backToGrandeur.materials.find((m) => m.id === grandeurCement.id)?.closingStock).toBe(grandeurCementStock);
    expect(backToGrandeur.tasks).toHaveLength(grandeurTasksCount);
    expect(backToGrandeur.approvals).toHaveLength(grandeurApprovalsCount);
    expect(backToGrandeur.photoCount).toBe(0);
    expect(backToGrandeur.auditLog).toHaveLength(grandeurAuditCount);

    // Switch back by slug and case-insensitive name — Skyline changes remain intact
    fieldOpsActions.selectSite('skyline-block-b');
    expect(readPersisted().materials[0].closingStock).toBe(grandeurCementStock + 25);

    fieldOpsActions.selectSite('VT Grandeur Luxury Towers');
    fieldOpsActions.selectSite('skyline block b');
    const restoredSkyline = readPersisted();
    expect(restoredSkyline.workers[0].status).toBe('A');
    expect(restoredSkyline.tasks[0]?.title).toBe('Pour Block B footing');
    expect(restoredSkyline.photoCount).toBe(1);
  });

  it('migrates legacy flat vt_field_ops_v1 payloads into the active site bucket', () => {
    const legacyPayload = {
      siteName: 'Legacy Tower',
      workers: [
        {
          id: 'lw-1',
          name: 'Legacy Mason',
          role: 'Mason',
          category: 'Mason',
          dailyWage: 800,
          assignedSite: 'Legacy Tower',
          status: 'H',
          toPayToday: 400,
          mobile: '9999999999',
        },
      ],
      materials: [
        {
          id: 'lm-1',
          name: 'Legacy Cement',
          category: 'Cement',
          unit: 'Bags',
          openingStock: 40,
          purchased: 0,
          issued: 5,
          closingStock: 35,
          minSafetyLevel: 10,
          unitRate: 380,
          lastUpdated: 'Earlier',
        },
      ],
      approvals: [],
      auditLog: [],
      photoCount: 3,
      tasks: [{ id: 'lt-1', title: 'Legacy inspection', block: 'A', bucket: 'today', done: false }],
    };

    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(legacyPayload));
    fieldOpsActions.reloadFromStorage();
    fieldOpsActions.selectSite('VT Grandeur Luxury Towers');

    const atGrandeur = readPersisted();
    expect(atGrandeur.siteData['legacy-tower']).toBeDefined();
    expect(atGrandeur.siteData['legacy-tower'].materials[0].closingStock).toBe(35);
    expect(atGrandeur.siteData['legacy-tower'].tasks[0]?.title).toBe('Legacy inspection');
    expect(atGrandeur.siteData['legacy-tower'].photoCount).toBe(3);

    fieldOpsActions.selectSite('legacy-tower');
    const backToLegacy = readPersisted();
    expect(backToLegacy.activeSiteId).toBe('legacy-tower');
    expect(backToLegacy.siteName).toBe('Legacy Tower');
    expect(backToLegacy.workers[0]?.name).toBe('Legacy Mason');
    expect(backToLegacy.materials[0]?.closingStock).toBe(35);
  });

  it('handles Site Gate QR deep links and prevents duplicate sites on case differences', () => {
    const beforeCount = readPersisted().sites.length;

    // Matching seeded site by slug does not create a duplicate
    const p5 = fieldOpsActions.selectSite('project-5-duplex');
    expect(p5?.name).toBe('Project 5 - Duplex');
    expect(readPersisted().sites).toHaveLength(beforeCount);

    // Unknown QR site name creates and selects an isolated bucket
    const qrSite = fieldOpsActions.selectSite('Gate QR Site X');
    expect(qrSite?.id).toBe('gate-qr-site-x');
    expect(readPersisted().activeSiteId).toBe('gate-qr-site-x');
    expect(readPersisted().sites).toHaveLength(beforeCount + 1);

    // Duplicate create with different casing & whitespace reuses existing site
    const dup = fieldOpsActions.createSite('  gate qr site x  ');
    expect(dup?.id).toBe('gate-qr-site-x');
    expect(readPersisted().sites).toHaveLength(beforeCount + 1);
  });
});
