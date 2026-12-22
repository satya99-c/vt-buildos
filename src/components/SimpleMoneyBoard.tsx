import React, { useState } from 'react';
import { validatePaymentClaim } from '../lib/paymentGuard';
import { useFieldOps, fieldOpsActions, KNOWN_BANK_UTRS } from '../lib/fieldOpsStore';

export const SimpleMoneyBoard: React.FC = () => {
  const ops = useFieldOps();
  const claims = ops.paymentClaims;
  const [payee, setPayee] = useState('');
  const [amount, setAmount] = useState('25000');
  const [utr, setUtr] = useState('');
  const [hasProof, setHasProof] = useState(true);
  const [hasPo, setHasPo] = useState(true);
  const [formError, setFormError] = useState('');
  const [formNotice, setFormNotice] = useState<{ level: 'verified' | 'review' | 'blocked'; text: string } | null>(null);

  const getPriorUtrs = (index: number) => {
    const set = new Set<string>(KNOWN_BANK_UTRS.map((u) => u.toUpperCase()));
    // claims are ordered newest-first; only prior (older) claims count as existing UTRs
    for (let i = index + 1; i < claims.length; i += 1) {
      const u = claims[i].utrNumber;
      if (u) set.add(u.trim().toUpperCase());
    }
    return set;
  };

  const moneyIn = 10400000;
  const moneyOut = claims.reduce((sum, c, idx) => {
    const check = validatePaymentClaim(c, getPriorUtrs(idx));
    return check.level === 'verified' ? sum + c.amount : sum;
  }, 0);

  const handleAddClaim = (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!payee.trim()) {
      setFormError('Enter a vendor or payee name.');
      setFormNotice(null);
      return;
    }
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setFormError('Amount must be greater than ₹0.');
      setFormNotice(null);
      return;
    }
    setFormError('');
    const { claim, check } = fieldOpsActions.addPaymentClaim({
      amount: numericAmount,
      vendorOrPayee: payee.trim(),
      requestedBy: 'Storekeeper',
      hasOrderRef: hasPo,
      hasStampedDeliveryProof: hasProof,
      utrNumber: utr.trim() || undefined,
    });
    const label =
      check.level === 'verified' ? 'Verified & logged to Approvals' : check.level === 'review' ? 'Saved · Needs Proof in Approvals' : `Blocked & flagged: ${check.reasons[0]}`;
    setFormNotice({ level: check.level, text: `${claim.vendorOrPayee}: ${label}` });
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
          {!formError && formNotice && (
            <span
              className="font-semibold"
              style={{
                color:
                  formNotice.level === 'verified'
                    ? 'var(--vt-ok)'
                    : formNotice.level === 'review'
                    ? 'var(--vt-warn)'
                    : 'var(--vt-danger)',
              }}
            >
              {formNotice.text}
            </span>
          )}
        </div>
      </form>

      {/* Guarded Claims List */}
      <div className="space-y-3">
        {claims.map((claim, idx) => {
          const check = validatePaymentClaim(claim, getPriorUtrs(idx));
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
