import { describe, it, expect } from 'vitest';
import { validatePaymentClaim, type PaymentClaim } from '../paymentGuard';

function makeValidClaim(overrides: Partial<PaymentClaim> = {}): PaymentClaim {
  return {
    id: 'clm-test-1',
    amount: 25000,
    vendorOrPayee: 'UltraTech Cement',
    requestedBy: 'Site Supervisor',
    approvedBy: 'Owner / Admin',
    hasOrderRef: true,
    hasStampedDeliveryProof: true,
    utrNumber: 'UTR20261224001',
    orderedQty: 100,
    receivedQty: 100,
    ...overrides,
  };
}

describe('validatePaymentClaim', () => {
  it('verifies a complete 3-way matched claim with unique UTR and independent approver', () => {
    const res = validatePaymentClaim(makeValidClaim(), new Set(['UTR-OLD-1']));
    expect(res.valid).toBe(true);
    expect(res.level).toBe('verified');
  });

  it('blocks non-positive or non-finite amounts', () => {
    for (const amount of [0, -500, Number.NaN, Number.POSITIVE_INFINITY]) {
      const res = validatePaymentClaim(makeValidClaim({ amount }), new Set());
      expect(res.valid).toBe(false);
      expect(res.level).toBe('blocked');
    }
  });

  it('flags missing UTR for review and blocks duplicate UTR case-insensitively', () => {
    const missing = validatePaymentClaim(makeValidClaim({ utrNumber: '   ' }), new Set());
    expect(missing.valid).toBe(false);
    expect(missing.level).toBe('review');

    const dup = validatePaymentClaim(
      makeValidClaim({ utrNumber: '  utr20261224001 ' }),
      new Set(['UTR20261224001'])
    );
    expect(dup.valid).toBe(false);
    expect(dup.level).toBe('blocked');
  });

  it('enforces Maker != Checker (missing approver -> review, self-approval -> blocked)', () => {
    const noApprover = validatePaymentClaim(makeValidClaim({ approvedBy: undefined }), new Set());
    expect(noApprover.valid).toBe(false);
    expect(noApprover.level).toBe('review');

    const selfApprove = validatePaymentClaim(
      makeValidClaim({ requestedBy: 'Lakshmi', approvedBy: ' lakshmi ' }),
      new Set()
    );
    expect(selfApprove.valid).toBe(false);
    expect(selfApprove.level).toBe('blocked');
  });

  it('flags missing PO reference, missing stamped proof, and quantity variance beyond tolerance', () => {
    const res = validatePaymentClaim(
      makeValidClaim({
        hasOrderRef: false,
        hasStampedDeliveryProof: false,
        orderedQty: 100,
        receivedQty: 95,
      }),
      new Set(),
      2
    );
    expect(res.valid).toBe(false);
    expect(res.level).toBe('review');
    expect(res.reasons.length).toBeGreaterThanOrEqual(3);
  });

  it('allows quantity variance right at the tolerance boundary', () => {
    const res = validatePaymentClaim(
      makeValidClaim({ orderedQty: 100, receivedQty: 98 }),
      new Set(),
      2
    );
    expect(res.valid).toBe(true);
    expect(res.level).toBe('verified');
  });
});
