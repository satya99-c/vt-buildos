/**
 * Payment Validity & 3-Way Match Guard (Lean reusable core)
 * Prevents fake bills, duplicate UTR claims, and self-approved payouts.
 */

export interface PaymentClaim {
  id: string;
  amount: number;
  vendorOrPayee: string;
  requestedBy: string;
  approvedBy?: string;
  hasOrderRef: boolean;
  hasStampedDeliveryProof: boolean;
  utrNumber?: string;
  orderedQty?: number;
  receivedQty?: number;
}

export interface PaymentCheckResult {
  valid: boolean;
  level: 'verified' | 'review' | 'blocked';
  reasons: string[];
}

export function validatePaymentClaim(
  claim: PaymentClaim,
  existingUtrs: Set<string>,
  tolerancePct = 2
): PaymentCheckResult {
  const reasons: string[] = [];

  // Lock 0: Positive amount required
  if (!Number.isFinite(claim.amount) || claim.amount <= 0) {
    reasons.push('Amount must be greater than ₹0');
    return { valid: false, level: 'blocked', reasons };
  }

  // Lock 1: Duplicate UTR / transaction reference
  if (claim.utrNumber) {
    const normalized = claim.utrNumber.trim().toUpperCase();
    if (existingUtrs.has(normalized)) {
      reasons.push(`Duplicate UTR blocked (${normalized})`);
      return { valid: false, level: 'blocked', reasons };
    }
  }

  // Lock 2: Maker != Checker (requester can never approve own payout)
  if (
    claim.approvedBy &&
    claim.approvedBy.trim().toLowerCase() === claim.requestedBy.trim().toLowerCase()
  ) {
    reasons.push('Requester cannot approve their own payout');
    return { valid: false, level: 'blocked', reasons };
  }

  // Lock 3: 3-way match (Order + Stamped Delivery Proof + Quantity tolerance)
  if (!claim.hasOrderRef) {
    reasons.push('Missing approved PO / work order reference');
  }
  if (!claim.hasStampedDeliveryProof) {
    reasons.push('Missing GPS-stamped delivery or group proof photo');
  }
  if (
    typeof claim.orderedQty === 'number' &&
    typeof claim.receivedQty === 'number' &&
    claim.orderedQty > 0
  ) {
    const variancePct = Math.abs((claim.receivedQty - claim.orderedQty) / claim.orderedQty) * 100;
    if (variancePct > tolerancePct) {
      reasons.push(`Quantity mismatch (${variancePct.toFixed(1)}% variance vs ${tolerancePct}% limit)`);
    }
  }

  if (reasons.length > 0) {
    return { valid: false, level: 'review', reasons };
  }

  return { valid: true, level: 'verified', reasons: ['3-way match & proof verified'] };
}
