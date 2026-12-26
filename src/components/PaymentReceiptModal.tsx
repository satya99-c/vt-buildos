import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Copy,
  FileDown,
  ImageDown,
  MessageCircle,
  ReceiptIndianRupee,
  X,
} from 'lucide-react';
import {
  buildPaymentReceiptText,
  buildPaymentReceiptWhatsAppUrl,
  downloadPaymentReceiptPdf,
  downloadPaymentReceiptPng,
  formatInrAmount,
  type PaymentReceiptData,
} from '../lib/paymentReceipt';

interface PaymentReceiptModalProps {
  receipt: PaymentReceiptData | null;
  onClose: () => void;
}

export const PaymentReceiptModal: React.FC<PaymentReceiptModalProps> = ({
  receipt,
  onClose,
}) => {
  const [receiverName, setReceiverName] = useState('');
  const [receiverPhone, setReceiverPhone] = useState('');
  const [copied, setCopied] = useState(false);
  const [busyPdf, setBusyPdf] = useState(false);
  const [actionError, setActionError] = useState('');

  useEffect(() => {
    if (!receipt) return;
    setReceiverName(receipt.receiverName || '');
    setReceiverPhone(receipt.receiverPhone || '');
    setCopied(false);
    setActionError('');
  }, [receipt]);

  useEffect(() => {
    if (!receipt) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [receipt, onClose]);

  if (!receipt || typeof document === 'undefined') return null;

  const liveReceipt: PaymentReceiptData = {
    ...receipt,
    receiverName: receiverName.trim() || receipt.receiverName || 'Payee',
    receiverPhone: receiverPhone.trim() || undefined,
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(buildPaymentReceiptText(liveReceipt));
      setCopied(true);
      setActionError('');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setActionError('Could not copy receipt text. Select and copy manually.');
    }
  };

  const handleDownloadPng = () => {
    try {
      setActionError('');
      downloadPaymentReceiptPng(liveReceipt);
    } catch {
      setActionError('Could not generate PNG receipt.');
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setBusyPdf(true);
      setActionError('');
      await downloadPaymentReceiptPdf(liveReceipt);
    } catch {
      setActionError('Could not generate PDF receipt.');
    } finally {
      setBusyPdf(false);
    }
  };

  const rows: Array<{ label: string; value: string; mono?: boolean }> = [
    { label: 'Receipt Ref', value: liveReceipt.receiptRef, mono: true },
    ...(liveReceipt.utrNumber
      ? [{ label: 'UTR / Bank Ref', value: liveReceipt.utrNumber, mono: true }]
      : []),
    { label: 'Date', value: liveReceipt.date, mono: true },
    { label: 'Receiver', value: liveReceipt.receiverName },
    { label: 'Project', value: liveReceipt.project },
    { label: 'Category', value: liveReceipt.category },
    ...(liveReceipt.paidTotal !== undefined && liveReceipt.paidTotal > 0
      ? [{ label: 'Total Paid', value: formatInrAmount(liveReceipt.paidTotal), mono: true }]
      : []),
    ...(liveReceipt.dueBalance !== undefined
      ? [
          {
            label: 'Due Balance',
            value:
              liveReceipt.dueBalance <= 0
                ? '₹0 (Settled)'
                : formatInrAmount(liveReceipt.dueBalance),
            mono: true,
          },
        ]
      : []),
  ];

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-receipt-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-[110] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#090D16] border border-white/10 rounded-3xl w-full max-w-md max-h-[92vh] overflow-y-auto shadow-2xl"
      >
        {/* Top bar */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/10">
          <div className="flex items-center gap-2">
            <ReceiptIndianRupee className="w-5 h-5 text-emerald-400" />
            <h3 id="payment-receipt-modal-title" className="text-sm font-bold text-white">
              Payment Receipt
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close receipt modal"
            className="p-1.5 rounded-full bg-slate-900 border border-white/10 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          {/* Branded Receipt Card Preview */}
          <div className="rounded-2xl overflow-hidden border border-white/10 bg-[#0E1424]">
            <div className="bg-[#16302B] px-4 py-3.5 flex items-center justify-between gap-2">
              <div>
                <div
                  className="text-[10px] font-bold tracking-[0.14em] uppercase"
                  style={{ color: '#C8E6DC' }}
                >
                  VT Developers
                </div>
                <div
                  className="text-base font-bold leading-tight"
                  style={{ color: '#FFFFFF' }}
                >
                  Payment Receipt
                </div>
              </div>
              {liveReceipt.statusLabel && (
                <span
                  className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wide border"
                  style={{
                    backgroundColor: 'rgba(255,255,255,0.16)',
                    borderColor: 'rgba(255,255,255,0.28)',
                    color: '#FFFFFF',
                  }}
                >
                  {liveReceipt.statusLabel}
                </span>
              )}
            </div>

            <div className="px-4 py-4 border-b border-white/10 bg-[#090D16]">
              <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Amount Paid
              </div>
              <div className="text-3xl font-extrabold font-mono text-white mt-0.5">
                {formatInrAmount(liveReceipt.amount)}
              </div>
            </div>

            <div className="px-4 py-3 space-y-2 text-xs">
              {rows.map((row) => (
                <div key={row.label} className="flex items-start justify-between gap-3">
                  <span className="text-slate-400 shrink-0">{row.label}</span>
                  <span
                    className={`text-white font-semibold text-right break-words ${
                      row.mono ? 'font-mono' : ''
                    }`}
                  >
                    {row.value}
                  </span>
                </div>
              ))}
              {liveReceipt.note && liveReceipt.note.trim() && (
                <div className="pt-2 mt-2 border-t border-white/10">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400 mb-0.5">
                    Note
                  </div>
                  <div className="text-slate-300 leading-relaxed">{liveReceipt.note.trim()}</div>
                </div>
              )}
            </div>

            <div className="px-4 py-2.5 bg-[#070B14] border-t border-white/5 text-center text-[10px] text-slate-400">
              Verified via VT BuildOS · www.vtbuildos.in
            </div>
          </div>

          {/* Editable recipient fields */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div>
              <label
                htmlFor="receipt-receiver-name"
                className="block text-slate-400 font-medium mb-1"
              >
                Receiver Name
              </label>
              <input
                id="receipt-receiver-name"
                type="text"
                value={receiverName}
                onChange={(e) => setReceiverName(e.target.value)}
                placeholder="e.g. Raju Mason"
                className="w-full bg-[#0E1424] border border-white/10 rounded-xl px-3 py-2 text-white focus:outline-none focus:border-emerald-400"
              />
            </div>
            <div>
              <label
                htmlFor="receipt-receiver-phone"
                className="block text-slate-400 font-medium mb-1"
              >
                WhatsApp Number (10-digit)
              </label>
              <input
                id="receipt-receiver-phone"
                type="tel"
                value={receiverPhone}
                onChange={(e) => setReceiverPhone(e.target.value)}
                placeholder="e.g. 9876543210"
                className="w-full bg-[#0E1424] border border-white/10 rounded-xl px-3 py-2 text-white font-mono focus:outline-none focus:border-emerald-400"
              />
            </div>
          </div>

          {actionError && (
            <div
              role="alert"
              className="rounded-xl px-3 py-2 bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold"
            >
              {actionError}
            </div>
          )}

          {/* 1-tap actions */}
          <div className="space-y-2 pt-1">
            <a
              href={buildPaymentReceiptWhatsAppUrl(liveReceipt)}
              target="_blank"
              rel="noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition shadow-sm"
            >
              <MessageCircle className="w-4 h-4" />
              <span>Send on WhatsApp</span>
            </a>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={handleDownloadPdf}
                disabled={busyPdf}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0E1424] hover:bg-white/5 border border-white/10 text-white text-[11px] font-semibold transition cursor-pointer disabled:opacity-50"
              >
                <FileDown className="w-3.5 h-3.5 text-cyan-400" />
                <span>{busyPdf ? 'Saving...' : 'PDF'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0E1424] hover:bg-white/5 border border-white/10 text-white text-[11px] font-semibold transition cursor-pointer"
              >
                <ImageDown className="w-3.5 h-3.5 text-amber-400" />
                <span>PNG</span>
              </button>

              <button
                type="button"
                onClick={handleCopy}
                className="inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-[#0E1424] hover:bg-white/5 border border-white/10 text-white text-[11px] font-semibold transition cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-slate-300" />
                    <span>Copy Text</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
