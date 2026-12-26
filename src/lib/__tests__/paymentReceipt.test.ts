import { describe, it, expect } from 'vitest';
import {
  buildPaymentReceiptText,
  buildPaymentReceiptWhatsAppUrl,
  extractDueBalanceFromText,
  formatInrAmount,
  normalizeWhatsAppPhone,
  type PaymentReceiptData,
} from '../paymentReceipt';

describe('paymentReceipt helpers (#96)', () => {
  it('formats Indian rupee amounts cleanly for whole and fractional values', () => {
    expect(formatInrAmount(150000)).toBe('₹1,50,000');
    expect(formatInrAmount(1250.5)).toBe('₹1,250.50');
    expect(formatInrAmount(0)).toBe('₹0');
  });

  it('normalizes 10-digit Indian mobile numbers and rejects short numbers', () => {
    expect(normalizeWhatsAppPhone('9876543210')).toBe('919876543210');
    expect(normalizeWhatsAppPhone('+91 98765-43210')).toBe('919876543210');
    expect(normalizeWhatsAppPhone('12345')).toBe('');
    expect(normalizeWhatsAppPhone('')).toBe('');
  });

  it('extracts due balance values from ledger descriptions', () => {
    expect(extractDueBalanceFromText('Steel supply | DUE: Rs. 23,000')).toBe(23000);
    expect(extractDueBalanceFromText('Cement advance DUE: 0')).toBe(0);
    expect(extractDueBalanceFromText('Labour wages paid in full')).toBeUndefined();
  });

  it('builds formatted WhatsApp receipt text with settled and positive due states', () => {
    const base: PaymentReceiptData = {
      receiptRef: 'JV-2026-101',
      utrNumber: 'UTR20261225001',
      date: '2026-12-25',
      amount: 18000,
      project: 'Project 5 - Duplex',
      category: 'Materials',
      receiverName: 'UltraTech Cement Plant',
      receiverPhone: '9876543210',
      paidTotal: 36000,
      dueBalance: 0,
      statusLabel: 'Verified',
      note: '50 cement bags',
    };

    const settledText = buildPaymentReceiptText(base);
    expect(settledText).toContain('*VT Developers — Payment Receipt*');
    expect(settledText).toContain('JV-2026-101 (UTR: UTR20261225001)');
    expect(settledText).toContain('2026-12-25');
    expect(settledText).toContain('UltraTech Cement Plant');
    expect(settledText).toContain('Project 5 - Duplex');
    expect(settledText).toContain('Materials');
    expect(settledText).toContain('₹18,000');
    expect(settledText).toContain('₹36,000');
    expect(settledText).toContain('₹0 (Settled)');
    expect(settledText).toContain('Verified via VT BuildOS');

    const dueText = buildPaymentReceiptText({ ...base, dueBalance: 23000 });
    expect(dueText).toContain('Due Balance: ₹23,000');
  });

  it('builds direct wa.me URL with receiver phone or blank picker URL without phone', () => {
    const receipt: PaymentReceiptData = {
      receiptRef: 'WA-123456',
      date: '2026-12-25',
      amount: 5000,
      project: 'Project 5 - Duplex',
      category: 'Labor & Wages',
      receiverName: 'Raju Mason',
      receiverPhone: '+91 98765 43210',
    };

    const directUrl = buildPaymentReceiptWhatsAppUrl(receipt);
    expect(directUrl.startsWith('https://wa.me/919876543210?text=')).toBe(true);
    expect(decodeURIComponent(directUrl)).toContain('Raju Mason');

    const pickerUrl = buildPaymentReceiptWhatsAppUrl({ ...receipt, receiverPhone: undefined });
    expect(pickerUrl.startsWith('https://wa.me/?text=')).toBe(true);
  });
});
