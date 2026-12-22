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

  // Lock 1: Required & unique UTR / transaction reference (case-insensitive, trimmed)
  const normalizedUtr = typeof claim.utrNumber === 'string' ? claim.utrNumber.trim().toUpperCase() : '';
  if (!normalizedUtr) {
    reasons.push('Missing UTR / transaction reference');
    return { valid: false, level: 'review', reasons };
  }
  const normalizedExistingUtrs = new Set<string>();
  existingUtrs.forEach((u) => {
    if (typeof u === 'string' && u.trim()) {
      normalizedExistingUtrs.add(u.trim().toUpperCase());
    }
  });
  if (normalizedExistingUtrs.has(normalizedUtr)) {
    reasons.push(`Duplicate UTR blocked (${normalizedUtr})`);
    return { valid: false, level: 'blocked', reasons };
  }

  // Lock 2: Maker != Checker (approver required and must differ from requester)
  const normalizedRequester = typeof claim.requestedBy === 'string' ? claim.requestedBy.trim().toLowerCase() : '';
  const normalizedApprover = typeof claim.approvedBy === 'string' ? claim.approvedBy.trim().toLowerCase() : '';
  if (!normalizedApprover) {
    reasons.push('Missing independent approver');
    return { valid: false, level: 'review', reasons };
  }
  if (normalizedApprover === normalizedRequester) {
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
  const hasOrderedQty = claim.orderedQty !== undefined;
  const hasReceivedQty = claim.receivedQty !== undefined;
  if (hasOrderedQty || hasReceivedQty) {
    if (
      typeof claim.orderedQty !== 'number' ||
      typeof claim.receivedQty !== 'number' ||
      !Number.isFinite(claim.orderedQty) ||
      !Number.isFinite(claim.receivedQty) ||
      claim.orderedQty <= 0 ||
      claim.receivedQty < 0
    ) {
      reasons.push('Invalid ordered or received quantity for 3-way match');
    } else {
      const variancePct = Math.abs((claim.receivedQty - claim.orderedQty) / claim.orderedQty) * 100;
      if (variancePct > tolerancePct + 1e-9) {
        reasons.push(`Quantity mismatch (${variancePct.toFixed(1)}% variance vs ${tolerancePct}% limit)`);
      }
    }
  }

  if (reasons.length > 0) {
    return { valid: false, level: 'review', reasons };
  }

  return { valid: true, level: 'verified', reasons: ['3-way match & proof verified'] };
}
