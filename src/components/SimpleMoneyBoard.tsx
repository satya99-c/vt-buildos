import React, { useState } from 'react';
import { PaymentClaim, validatePaymentClaim } from '../lib/paymentGuard';

const SEED_UTRS = new Set<string>(['UTR9988776655', 'IMPS4411223344']);

const SEED_CLAIMS: PaymentClaim[] = [
  {
    id: 'clm-1',
    amount: 192500,
    vendorOrPayee: 'UltraTech Cement Plant',
    requestedBy: 'Lakshmi Devi',
    approvedBy: 'Owner / Admin',
    hasOrderRef: true,
    hasStampedDeliveryProof: true,
    utrNumber: 'UTR20261222001',
    orderedQty: 500,
    receivedQty: 500,
  },
  {
    id: 'clm-2',
    amount: 64500,
    vendorOrPayee: 'Local Sand Contractor',
    requestedBy: 'Raju Narayana',
    hasOrderRef: false,
    hasStampedDeliveryProof: false,
    orderedQty: 10,
    receivedQty: 8,
  },
  {
    id: 'clm-3',
    amount: 42000,
    vendorOrPayee: 'Duplicate Slip Test',
    requestedBy: 'Vendor Portal',
    hasOrderRef: true,
    hasStampedDeliveryProof: true,
    utrNumber: 'UTR9988776655',
  },
];

export const SimpleMoneyBoard: React.FC = () => {
  const [claims, setClaims] = useState<PaymentClaim[]>(SEED_CLAIMS);
  const [payee, setPayee] = useState('');
  const [amount, setAmount] = useState('25000');
  const [utr, setUtr] = useState('');
  const [hasProof, setHasProof] = useState(true);
  const [hasPo, setHasPo] = useState(true);
  const [formError, setFormError] = useState('');

  const moneyIn = 10400000;
  const moneyOut = claims.reduce((sum, c) => {
    const check = validatePaymentClaim(c, SEED_UTRS);
    return check.level === 'verified' ? sum + c.amount : sum;
  }, 0);

  const handleAddClaim = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!payee.trim()) {
      setFormError('Enter a vendor or payee name.');
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('Amount must be greater than ₹0.');
      return;
    }
    setFormError('');
    const next: PaymentClaim = {
      id: `clm-${Date.now()}`,
      amount: numericAmount,
      vendorOrPayee: payee.trim(),
      requestedBy: 'Storekeeper',
      hasOrderRef: hasPo,
      hasStampedDeliveryProof: hasProof,
      utrNumber: utr.trim() || undefined,
    };
    setClaims((prev) => [next, ...prev]);
    setPayee('');
    setUtr('');
  };

  return (
    <section className="vt-surface rounded-3xl p-6 space-y-6">
      <div className="border-b pb-4" style={{ borderColor: 'var(--vt-border)' }}>
        <div className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
          Simple Ledger &amp; 4-Lock Guard · Issue #9
        </div>
        <h2 className="vt-display text-2xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
          Money In / Out &amp; Payout Verification
        </h2>
        <p className="text-xs mt-1" style={{ color: 'var(--vt-muted)' }}>
          No GAAP debit/credit jargon. Every payout runs through duplicate-UTR blocking, Maker ≠ Checker, PO match, and stamped proof checks.
        </p>
      </div>

      {/* Plain In / Out Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div
          className="rounded-2xl p-5 space-y-1.5 border"
          style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', borderTopWidth: '2px', borderTopColor: 'var(--vt-ok)' }}
        >
          <div className="text-[11px] uppercase tracking-[0.14em] font-semibold" style={{ color: 'var(--vt-ok)' }}>
            ↓ Money In (Verified Client Receipts)
          </div>
          <div className="vt-num text-3xl font-semibold" style={{ color: 'var(--vt-ink)' }}>
            ₹{(moneyIn / 10000000).toFixed(2)} Cr
          </div>
        </div>
        <div
          className="rounded-2xl p-5 space-y-1.5 border"
          style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', borderTopWidth: '2px', borderTopColor: 'var(--vt-brass)' }}
        >
          <div className="text-[11px] uppercase tracking-[0.14em] font-semibold" style={{ color: 'var(--vt-brass)' }}>
            ↑ Verified Payouts Ready
          </div>
          <div className="vt-num text-3xl font-semibold" style={{ color: 'var(--vt-ink)' }}>
            ₹{moneyOut.toLocaleString('en-IN')}
          </div>
        </div>
      </div>

      {/* Add Claim Tester */}
      <form
        onSubmit={handleAddClaim}
        className="rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-12 gap-2.5 border"
        style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)' }}
      >
        <input
          type="text"
          value={payee}
          onChange={(e) => setPayee(e.target.value)}
          placeholder="Vendor / payee name"
          className="sm:col-span-4 min-h-[42px] rounded-xl px-3 text-xs focus:outline-none border"
          style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
        />
        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          placeholder="Amount ₹"
          className="sm:col-span-2 min-h-[42px] rounded-xl px-3 text-xs vt-num focus:outline-none border"
          style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
        />
        <input
          type="text"
          value={utr}
          onChange={(e) => setUtr(e.target.value)}
          placeholder="UTR (optional)"
          className="sm:col-span-3 min-h-[42px] rounded-xl px-3 text-xs vt-num focus:outline-none border"
          style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
        />
        <button
          type="submit"
          className="sm:col-span-3 min-h-[42px] rounded-xl text-xs font-semibold cursor-pointer vt-tactile"
          style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
        >
          Check Claim
        </button>
        <div className="sm:col-span-12 flex flex-wrap gap-4 pt-1 text-xs" style={{ color: 'var(--vt-muted)' }}>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={hasPo} onChange={(e) => setHasPo(e.target.checked)} />
            <span>PO Reference Attached</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input type="checkbox" checked={hasProof} onChange={(e) => setHasProof(e.target.checked)} />
            <span>GPS-Stamped Proof Photo</span>
          </label>
          {formError && (
            <span className="font-semibold" style={{ color: 'var(--vt-danger)' }}>
              {formError}
            </span>
          )}
        </div>
      </form>

      {/* Guarded Claims List */}
      <div className="space-y-3">
        {claims.map((claim) => {
          const check = validatePaymentClaim(claim, SEED_UTRS);
          const tone =
            check.level === 'verified'
              ? 'var(--vt-ok)'
              : check.level === 'review'
              ? 'var(--vt-warn)'
              : 'var(--vt-danger)';
          const label =
            check.level === 'verified' ? 'Verified Match' : check.level === 'review' ? 'Needs Proof' : 'Blocked';

          return (
            <div
              key={claim.id}
              className="rounded-2xl p-4 flex flex-wrap items-center justify-between gap-4 border"
              style={{
                backgroundColor: 'var(--vt-bg)',
                borderColor: check.level === 'blocked' ? 'var(--vt-danger)' : 'var(--vt-border)',
              }}
            >
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="w-2 h-2 rounded-full" style={{ backgroundColor: tone }} />
                  <span className="text-[11px] uppercase tracking-[0.12em] font-semibold" style={{ color: tone }}>
                    {label}
                  </span>
                  {claim.utrNumber && (
                    <span className="vt-num text-[11px]" style={{ color: 'var(--vt-muted)' }}>
                      · {claim.utrNumber}
                    </span>
                  )}
                </div>
                <div className="font-semibold text-sm" style={{ color: 'var(--vt-ink)' }}>
                  {claim.vendorOrPayee}
                </div>
                <div className="text-xs" style={{ color: 'var(--vt-muted)' }}>
                  {check.reasons.join(' · ')}
                </div>
              </div>
              <div className="vt-num text-xl font-semibold" style={{ color: 'var(--vt-ink)' }}>
                ₹{claim.amount.toLocaleString('en-IN')}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};
