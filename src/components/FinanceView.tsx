import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ReceiptIndianRupee,
  ShieldCheck,
  ShieldAlert,
  Plus,
  X,
} from 'lucide-react';
import { useFieldOps, fieldOpsActions, KNOWN_BANK_UTRS } from '../lib/fieldOpsStore';
import { validatePaymentClaim } from '../lib/paymentGuard';
import {
  extractDueBalanceFromText,
  type PaymentReceiptData,
} from '../lib/paymentReceipt';
import { PaymentReceiptModal } from './PaymentReceiptModal';

interface FinanceViewProps {
  autoOpenCreateModal?: boolean;
  onModalConsumed?: () => void;
}

export const FinanceView: React.FC<FinanceViewProps> = ({
  autoOpenCreateModal,
  onModalConsumed,
}) => {
  const ops = useFieldOps();
  const entries = ops.journalEntries;
  const claims = ops.paymentClaims;
  const [showNewEntryModal, setShowNewEntryModal] = useState(false);

  useEffect(() => {
    if (autoOpenCreateModal) {
      setShowNewEntryModal(true);
      if (onModalConsumed) onModalConsumed();
    }
  }, [autoOpenCreateModal, onModalConsumed]);

  useEffect(() => {
    if (!showNewEntryModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowNewEntryModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showNewEntryModal]);

  // Form states
  const [accountHead, setAccountHead] = useState('HDFC Bank Operative A/c');
  const [entryType, setEntryType] = useState<'debit' | 'credit'>('debit');
  const [amount, setAmount] = useState<number>(0);
  const [description, setDescription] = useState('');
  const [voucherRef, setVoucherRef] = useState('');
  const [utrNumber, setUtrNumber] = useState('');
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [remainingDue, setRemainingDue] = useState<number>(0);
  const [hasOrderRef, setHasOrderRef] = useState(true);
  const [hasProof, setHasProof] = useState(true);
  const [formError, setFormError] = useState('');
  const [receiptMetaByRef, setReceiptMetaByRef] = useState<
    Record<string, { receiverName?: string; receiverPhone?: string; dueBalance?: number; utrNumber?: string }>
  >({});
  const [activeReceipt, setActiveReceipt] = useState<PaymentReceiptData | null>(null);
  const [bannerNotice, setBannerNotice] = useState<{
    tone: 'ok' | 'warn';
    text: string;
    receipt?: PaymentReceiptData;
  } | null>(null);

  const getPriorUtrs = (index: number) => {
    const set = new Set<string>(KNOWN_BANK_UTRS.map((u) => u.toUpperCase()));
    for (let i = index + 1; i < claims.length; i += 1) {
      const u = claims[i].utrNumber;
      if (u) set.add(u.trim().toUpperCase());
    }
    return set;
  };

  const totalDebit = entries.reduce((sum, e) => sum + (e.debit ?? 0), 0);
  const totalCredit = entries.reduce((sum, e) => sum + (e.credit ?? 0), 0);
  const isLedgerBalanced = Math.abs(totalDebit - totalCredit) < 0.01;
  const verifiedClaimTotal = claims.reduce((sum, c, idx) => {
    const check = validatePaymentClaim(c, getPriorUtrs(idx));
    return check.level === 'verified' ? sum + c.amount : sum;
  }, 0);
  const blockedClaimCount = claims.filter((c, idx) => validatePaymentClaim(c, getPriorUtrs(idx)).level === 'blocked').length;

  const handlePostEntry = () => {
    if (!description.trim() || amount <= 0) {
      setFormError('Enter a description and an amount greater than ₹0.');
      return;
    }
    setFormError('');

    const refCode = voucherRef.trim() || `JV-2026-${(entries.length + 101).toString()}`;
    const res = fieldOpsActions.addJournalEntry({
      reference: refCode,
      account: accountHead,
      description: description.trim(),
      debit: entryType === 'debit' ? Number(amount) : 0,
      credit: entryType === 'credit' ? Number(amount) : 0,
      postedBy: 'Finance Controller',
      utrNumber: utrNumber.trim() || undefined,
      hasOrderRef,
      hasStampedDeliveryProof: hasProof,
    });

    if (!res.ok) {
      setFormError(res.error || 'Entry blocked by payment guard.');
      return;
    }

    const savedRef = res.entry?.reference || refCode;
    const trimmedReceiver = receiverName.trim();
    const trimmedPhone = receiverPhone.trim();
    const parsedDue = Number.isFinite(remainingDue) && remainingDue > 0 ? remainingDue : 0;
    const trimmedUtr = utrNumber.trim() || undefined;
    const receiptPayload: PaymentReceiptData = {
      receiptRef: savedRef,
      utrNumber: trimmedUtr,
      date: res.entry?.date || new Date().toISOString().slice(0, 10),
      amount: Number(amount),
      project: res.entry?.project || ops.siteName,
      category: accountHead,
      receiverName: trimmedReceiver || accountHead,
      receiverPhone: trimmedPhone || undefined,
      paidTotal: Number(amount),
      dueBalance: parsedDue,
      statusLabel: res.level === 'review' ? 'Needs Proof' : 'Verified',
      note: description.trim(),
    };

    setReceiptMetaByRef((prev) => ({
      ...prev,
      [savedRef]: {
        receiverName: trimmedReceiver || undefined,
        receiverPhone: trimmedPhone || undefined,
        dueBalance: parsedDue,
        utrNumber: trimmedUtr,
      },
    }));

    setBannerNotice({
      tone: res.level === 'review' ? 'warn' : 'ok',
      text:
        res.level === 'review'
          ? `Posted ${savedRef} — flagged "Needs Proof" in Command Suite Approvals.`
          : `Posted ${savedRef} & saved to shared ledger.`,
      receipt: receiptPayload,
    });
    setDescription('');
    setAmount(0);
    setVoucherRef('');
    setUtrNumber('');
    setReceiverName('');
    setReceiverPhone('');
    setRemainingDue(0);
    setShowNewEntryModal(false);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2.5 rounded-2xl bg-[#0E1424] border border-cyan-400/40 text-cyan-400">
              <ReceiptIndianRupee className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white">Finance & Audited Accounting Ledger</h1>
              <p className="text-xs text-slate-400">
                Double-entry GAAP compliant ledger with strict reversal-only audit protections
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Auditable Ledger Active</span>
          </div>

          {/* Post Journal Entry Modal Button */}
          <button
            onClick={() => setShowNewEntryModal(true)}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs transition cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Post Journal Entry</span>
          </button>
        </div>
      </div>

      {/* Financial Health Overview */}
      {bannerNotice && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-2xl border text-xs font-semibold flex flex-wrap items-center justify-between gap-2 ${
            bannerNotice.tone === 'warn'
              ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
          }`}
        >
          <span>{bannerNotice.text}</span>
          <div className="flex items-center gap-2">
            {bannerNotice.receipt && (
              <button
                type="button"
                onClick={() => setActiveReceipt(bannerNotice.receipt || null)}
                className="px-3 py-1 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold transition cursor-pointer whitespace-nowrap"
              >
                View / Send Receipt
              </button>
            )}
            <button
              type="button"
              onClick={() => setBannerNotice(null)}
              className="text-slate-400 hover:text-white cursor-pointer"
              aria-label="Dismiss notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 rounded-3xl bg-[#0E1424] border border-white/5">
          <div className="text-xs text-slate-400 font-medium">Total Ledger Debits</div>
          <div className="text-2xl font-bold text-emerald-400 mt-1 font-mono-numbers">
            ₹{totalDebit.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Cash disbursements & assets</div>
        </div>

        <div className="p-5 rounded-3xl bg-[#0E1424] border border-white/5">
          <div className="text-xs text-slate-400 font-medium">Total Ledger Credits</div>
          <div className="text-2xl font-bold text-cyan-300 mt-1 font-mono-numbers">
            ₹{totalCredit.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Revenues & liabilities</div>
        </div>

        <div className="p-5 rounded-3xl bg-[#0E1424] border border-white/5">
          <div className="text-xs text-slate-400 font-medium">Ledger Audit Balance</div>
          <div className="text-2xl font-bold text-slate-200 mt-1 font-mono-numbers">
            {isLedgerBalanced ? 'Balanced' : 'Audit Variance'}
          </div>
          <div className="text-[11px] text-emerald-400 mt-1">Strict double-entry check</div>
        </div>

        <div className="p-5 rounded-3xl bg-[#0E1424] border border-white/5">
          <div className="text-xs text-slate-400 font-medium">Permanent Vouchers</div>
          <div className="text-2xl font-bold text-white mt-1 font-mono-numbers">{entries.length} Entries</div>
          <div className="text-[11px] text-slate-500 mt-1">Tamper-evident logs</div>
        </div>
      </div>

      {/* Synced Guarded Payout Claims (shared with SimpleMoneyBoard & Command Suite) */}
      <div className="rounded-3xl border border-white/5 bg-[#0E1424] overflow-hidden">
        <div className="p-4 border-b border-white/5 bg-[#090D16] flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              Guarded Payout Claims (Synced with Money Board)
            </h3>
            <p className="text-xs text-slate-400">
              Verified: ₹{verifiedClaimTotal.toLocaleString('en-IN')} · Blocked duplicate/invalid: {blockedClaimCount}
            </p>
          </div>
          <span className="text-[11px] font-mono font-bold text-cyan-300 bg-cyan-500/10 px-3 py-1 rounded-full border border-cyan-500/30">
            {claims.length} Claims
          </span>
        </div>
        <div className="divide-y divide-white/5">
          {claims.map((claim, idx) => {
            const check = validatePaymentClaim(claim, getPriorUtrs(idx));
            const badgeClass =
              check.level === 'verified'
                ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                : check.level === 'review'
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                : 'bg-rose-500/15 text-rose-300 border-rose-500/30';
            const label =
              check.level === 'verified' ? 'Verified' : check.level === 'review' ? 'Needs Proof' : 'Blocked';
            return (
              <div key={claim.id} className="px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${badgeClass}`}>
                      {label}
                    </span>
                    <span className="font-bold text-white">{claim.vendorOrPayee}</span>
                    {claim.utrNumber && <span className="font-mono text-slate-400">{claim.utrNumber}</span>}
                  </div>
                  <div className="text-slate-400">{check.reasons.join(' · ')}</div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="font-mono font-bold text-white">₹{claim.amount.toLocaleString('en-IN')}</div>
                  <button
                    type="button"
                    onClick={() => {
                      const matchedPaidTotal = entries
                        .filter(
                          (je) =>
                            (je.debit ?? 0) > 0 &&
                            je.description.toLowerCase().includes(claim.vendorOrPayee.toLowerCase())
                        )
                        .reduce((sum, je) => sum + (je.debit ?? 0), 0);
                      setActiveReceipt({
                        receiptRef: claim.utrNumber || claim.id.toUpperCase(),
                        utrNumber: claim.utrNumber,
                        date: new Date().toISOString().slice(0, 10),
                        amount: claim.amount,
                        project: ops.siteName,
                        category: 'Guarded Payout Claim',
                        receiverName: claim.vendorOrPayee,
                        paidTotal: matchedPaidTotal > 0 ? matchedPaidTotal : claim.amount,
                        dueBalance: check.level === 'verified' ? 0 : undefined,
                        statusLabel: label,
                        note: check.reasons.join(' · '),
                      });
                    }}
                    className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 whitespace-nowrap transition-colors cursor-pointer"
                    title="Preview, download PDF/PNG, or send payment receipt via WhatsApp"
                  >
                    Send Receipt
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Immutable General Ledger Table */}
      <div className="rounded-3xl border border-white/5 bg-[#0E1424] overflow-hidden">
        <div className="p-4 border-b border-white/5 bg-[#090D16] flex items-center justify-between">
          <div>
            <h3 className="text-sm font-bold text-white">Permanent Audited Journal Ledger</h3>
            <p className="text-xs text-slate-400">All debits and credits recorded with transaction references and site tags</p>
          </div>
          <div className="text-xs font-mono font-bold text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/30">
            Debits: ₹{totalDebit.toLocaleString()} | Credits: ₹{totalCredit.toLocaleString()}
          </div>
        </div>

        {entries.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <ReceiptIndianRupee className="w-10 h-10 text-slate-600 mx-auto" />
            <div className="text-sm font-semibold text-slate-300">No Journal Entries Posted Yet</div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              When client advances, vendor invoices, or wage payments are made, auditable double-entry records will appear here. Click "+ Post Journal Entry" to post.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-white/5 bg-[#070B14] text-slate-400 font-semibold">
                  <th className="p-4">Date</th>
                  <th className="p-4">Voucher Ref</th>
                  <th className="p-4">Account Head</th>
                  <th className="p-4">Description</th>
                  <th className="p-4 text-right font-mono text-emerald-400">Debit (₹)</th>
                  <th className="p-4 text-right font-mono text-cyan-300">Credit (₹)</th>
                  <th className="p-4 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/5 font-medium">
                {entries.map((e) => {
                  const refKey = e.reference || e.referenceNo || e.id;
                  const meta = receiptMetaByRef[refKey];
                  const rowAmount = (e.debit ?? 0) > 0 ? (e.debit ?? 0) : (e.credit ?? 0);
                  const categoryLabel = e.account || e.debitAccount || 'Site Expense';
                  const matchingPaidTotal = entries
                    .filter((item) => (item.account || item.debitAccount) === categoryLabel)
                    .reduce((sum, item) => sum + (item.debit ?? 0), 0);
                  const dueBalance =
                    meta?.dueBalance !== undefined
                      ? meta.dueBalance
                      : extractDueBalanceFromText(e.description);

                  return (
                    <tr key={e.id} className="hover:bg-white/[0.02] transition">
                      <td className="p-4 font-mono text-slate-400">{e.date}</td>
                      <td className="p-4 font-mono text-cyan-400 font-bold">{refKey}</td>
                      <td className="p-4 text-white font-bold">{categoryLabel}</td>
                      <td className="p-4 text-slate-300">{e.description}</td>
                      <td className="p-4 text-right font-mono text-emerald-400 font-semibold">
                        {(e.debit ?? 0) > 0 ? `₹${(e.debit ?? 0).toLocaleString('en-IN')}` : '—'}
                      </td>
                      <td className="p-4 text-right font-mono text-cyan-300 font-semibold">
                        {(e.credit ?? 0) > 0 ? `₹${(e.credit ?? 0).toLocaleString('en-IN')}` : '—'}
                      </td>
                      <td className="p-4 text-right">
                        <button
                          type="button"
                          onClick={() =>
                            setActiveReceipt({
                              receiptRef: refKey,
                              utrNumber: meta?.utrNumber,
                              date: e.date,
                              amount: rowAmount,
                              project: e.project || ops.siteName,
                              category: categoryLabel,
                              receiverName: meta?.receiverName || categoryLabel,
                              receiverPhone: meta?.receiverPhone,
                              paidTotal: matchingPaidTotal > 0 ? matchingPaidTotal : rowAmount,
                              dueBalance,
                              statusLabel: 'Recorded',
                              note: e.description,
                            })
                          }
                          className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 whitespace-nowrap transition-colors cursor-pointer"
                        >
                          Receipt
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Post Journal Entry Modal Dialog (portaled above Sidebar stacking context) */}
      {showNewEntryModal &&
        typeof document !== 'undefined' &&
        createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="post-je-title"
          onClick={() => setShowNewEntryModal(false)}
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#090D16] border border-white/10 rounded-3xl w-full max-w-lg p-6 space-y-4 shadow-2xl"
          >
            <div className="flex justify-between items-center border-b border-white/5 pb-3">
              <div className="flex items-center gap-2">
                <ReceiptIndianRupee className="w-5 h-5 text-cyan-400" />
                <h3 id="post-je-title" className="text-base font-bold text-white">Post Double-Entry Journal Voucher</h3>
              </div>
              <button
                onClick={() => setShowNewEntryModal(false)}
                aria-label="Close voucher modal"
                className="p-1.5 rounded-full bg-slate-900 border border-white/10 text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Voucher Reference / ID</label>
                  <input
                    type="text"
                    value={voucherRef}
                    onChange={(e) => setVoucherRef(e.target.value)}
                    placeholder="e.g. JV-2026-092"
                    className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Account Head</label>
                  <select
                    value={accountHead}
                    onChange={(e) => setAccountHead(e.target.value)}
                    className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-400 cursor-pointer"
                  >
                    <option value="HDFC Bank Operative A/c">HDFC Bank Operative A/c</option>
                    <option value="Client Advance Escrow A/c">Client Advance Escrow A/c</option>
                    <option value="UltraTech Cement Supplier A/c">UltraTech Cement Supplier A/c</option>
                    <option value="Tata Steel Vendor A/c">Tata Steel Vendor A/c</option>
                    <option value="Site Labour Muster Wages">Site Labour Muster Wages</option>
                    <option value="Machinery & Crane Rental">Machinery & Crane Rental</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Entry Type</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setEntryType('debit')}
                      className={`p-2.5 rounded-xl border text-center font-bold transition cursor-pointer ${
                        entryType === 'debit'
                          ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-400'
                          : 'bg-[#0E1424] border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      DEBIT (+)
                    </button>
                    <button
                      type="button"
                      onClick={() => setEntryType('credit')}
                      className={`p-2.5 rounded-xl border text-center font-bold transition cursor-pointer ${
                        entryType === 'credit'
                          ? 'bg-cyan-500/20 border-cyan-500/50 text-cyan-300'
                          : 'bg-[#0E1424] border-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      CREDIT (−)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Voucher Amount (₹) *</label>
                  <input
                    type="number"
                    value={amount === 0 ? '' : amount}
                    placeholder="0"
                    onChange={(e) => setAmount(e.target.value === '' ? 0 : Number(e.target.value))}
                    className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Description / Transaction Narration *</label>
                <input
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g. Advance payment received for Skyline Villa Phase 2 foundation"
                  className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Bank UTR / Transaction Reference (optional — checked for duplicates)</label>
                <input
                  type="text"
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="e.g. UTR20261222099"
                  className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Receiver Name (optional)</label>
                  <input
                    type="text"
                    value={receiverName}
                    onChange={(e) => setReceiverName(e.target.value)}
                    placeholder="e.g. Raju Mason"
                    className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">WhatsApp Phone (optional)</label>
                  <input
                    type="tel"
                    value={receiverPhone}
                    onChange={(e) => setReceiverPhone(e.target.value)}
                    placeholder="e.g. 9876543210"
                    className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-cyan-400"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Due Balance (₹)</label>
                  <input
                    type="number"
                    min={0}
                    value={remainingDue === 0 ? '' : remainingDue}
                    placeholder="0"
                    onChange={(e) => setRemainingDue(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
                    className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              {entryType === 'debit' && (
                <div className="flex flex-wrap gap-4 pt-1 text-slate-300">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={hasOrderRef} onChange={(e) => setHasOrderRef(e.target.checked)} />
                    <span>PO Reference Attached</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={hasProof} onChange={(e) => setHasProof(e.target.checked)} />
                    <span>GPS-Stamped Proof Photo</span>
                  </label>
                </div>
              )}

              {formError && (
                <div role="alert" className="rounded-xl px-3 py-2 bg-rose-500/10 border border-rose-500/30 text-rose-300 font-semibold">
                  {formError}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/5 text-xs">
              <button
                onClick={() => setShowNewEntryModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-white/10 text-slate-300 hover:text-white transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handlePostEntry}
                disabled={!description.trim() || amount <= 0}
                className="px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 font-bold text-slate-950 transition cursor-pointer disabled:opacity-50"
              >
                Post to Audited Ledger
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      <PaymentReceiptModal receipt={activeReceipt} onClose={() => setActiveReceipt(null)} />
    </div>
  );
};
