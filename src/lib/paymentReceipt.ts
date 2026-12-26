export interface PaymentReceiptData {
  receiptRef: string;
  utrNumber?: string;
  date: string;
  amount: number;
  project: string;
  category: string;
  receiverName: string;
  receiverPhone?: string;
  paidTotal?: number;
  dueBalance?: number;
  statusLabel?: string;
  note?: string;
}

export function formatInrAmount(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasFraction = Math.abs(safe % 1) > 0.004;
  return `₹${safe.toLocaleString('en-IN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPdfRsAmount(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const hasFraction = Math.abs(safe % 1) > 0.004;
  return `Rs. ${safe.toLocaleString('en-IN', {
    minimumFractionDigits: hasFraction ? 2 : 0,
    maximumFractionDigits: 2,
  })}`;
}

export function normalizeWhatsAppPhone(phone?: string): string {
  const digits = String(phone || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 10 && /^[6-9]\d{9}$/.test(digits)) {
    return `91${digits}`;
  }
  if (digits.length >= 11 && digits.length <= 15) {
    return digits;
  }
  return '';
}

export function extractDueBalanceFromText(text?: string): number | undefined {
  const match = String(text || '').match(/DUE:\s*(?:Rs\.?|₹|INR)?\s*([\d,]+(?:\.\d+)?)/i);
  if (!match) return undefined;
  const val = Number(match[1].replace(/,/g, ''));
  return Number.isFinite(val) && val >= 0 ? val : undefined;
}

export function sanitizeReceiptFilename(ref: string): string {
  const cleaned = String(ref || 'payment')
    .replace(/[^A-Za-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return cleaned || 'payment';
}

export function buildPaymentReceiptText(receipt: PaymentReceiptData): string {
  const lines: string[] = [
    '*VT Developers — Payment Receipt*',
    `Ref / UTR: ${receipt.utrNumber ? `${receipt.receiptRef} (UTR: ${receipt.utrNumber})` : receipt.receiptRef}`,
    `Date: ${receipt.date}`,
    `Receiver: ${receipt.receiverName || 'Payee'}`,
    `Project: ${receipt.project || 'VT BuildOS Site'}`,
    `Category: ${receipt.category || 'Site Expense'}`,
    `Amount Paid: ${formatInrAmount(receipt.amount)}`,
  ];

  if (receipt.paidTotal !== undefined && Number.isFinite(receipt.paidTotal) && receipt.paidTotal > 0) {
    lines.push(`Total Paid: ${formatInrAmount(receipt.paidTotal)}`);
  }

  if (receipt.dueBalance !== undefined && Number.isFinite(receipt.dueBalance)) {
    lines.push(
      receipt.dueBalance <= 0
        ? 'Due Balance: ₹0 (Settled)'
        : `Due Balance: ${formatInrAmount(receipt.dueBalance)}`
    );
  }

  if (receipt.statusLabel) {
    lines.push(`Status: ${receipt.statusLabel}`);
  }

  if (receipt.note && receipt.note.trim()) {
    lines.push(`Note: ${receipt.note.trim()}`);
  }

  lines.push('', 'Verified via VT BuildOS · www.vtbuildos.in');
  return lines.join('\n');
}

export function buildPaymentReceiptWhatsAppUrl(receipt: PaymentReceiptData): string {
  const phone = normalizeWhatsAppPhone(receipt.receiverPhone);
  const text = encodeURIComponent(buildPaymentReceiptText(receipt));
  return phone ? `https://wa.me/${phone}?text=${text}` : `https://wa.me/?text=${text}`;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

export function renderReceiptCanvas(receipt: PaymentReceiptData): HTMLCanvasElement {
  const width = 960;
  const height = 1120;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable.');
  }

  // Warm paper background
  ctx.fillStyle = '#F5F2EB';
  ctx.fillRect(0, 0, width, height);

  // Outer card
  drawRoundedRect(ctx, 48, 48, width - 96, height - 96, 36);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = '#DDD6C7';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Header band
  drawRoundedRect(ctx, 48, 48, width - 96, 176, 36);
  ctx.fillStyle = '#16302B';
  ctx.fill();
  ctx.fillRect(48, 176, width - 96, 48);

  ctx.fillStyle = '#E8F3EE';
  ctx.font = 'bold 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('VT DEVELOPERS', 96, 114);
  ctx.fillStyle = '#FFFFFF';
  ctx.font = 'bold 42px Georgia, serif';
  ctx.fillText('Payment Receipt', 96, 172);

  if (receipt.statusLabel) {
    const badgeText = receipt.statusLabel.toUpperCase();
    ctx.font = 'bold 18px system-ui, -apple-system, sans-serif';
    const textW = ctx.measureText(badgeText).width;
    const bw = textW + 40;
    drawRoundedRect(ctx, width - 96 - bw, 108, bw, 46, 23);
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(badgeText, width - 96 - bw + 20, 137);
  }

  // Amount highlight panel
  drawRoundedRect(ctx, 96, 268, width - 192, 168, 24);
  ctx.fillStyle = '#F7F5F0';
  ctx.fill();
  ctx.strokeStyle = '#E3DDD0';
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.fillStyle = '#5B625F';
  ctx.font = '600 20px system-ui, -apple-system, sans-serif';
  ctx.fillText('AMOUNT PAID', 132, 318);
  ctx.fillStyle = '#16302B';
  ctx.font = 'bold 64px system-ui, -apple-system, sans-serif';
  ctx.fillText(formatInrAmount(receipt.amount), 132, 392);

  // Detail rows
  const rows: Array<[string, string]> = [
    ['Receipt Ref', receipt.receiptRef],
    ...(receipt.utrNumber ? ([['UTR / Bank Ref', receipt.utrNumber]] as Array<[string, string]>) : []),
    ['Date', receipt.date],
    ['Receiver', receipt.receiverName || 'Payee'],
    ...(receipt.receiverPhone ? ([['Receiver Phone', receipt.receiverPhone]] as Array<[string, string]>) : []),
    ['Project / Site', receipt.project || 'VT BuildOS Site'],
    ['Category', receipt.category || 'Site Expense'],
  ];
  if (receipt.paidTotal !== undefined && Number.isFinite(receipt.paidTotal) && receipt.paidTotal > 0) {
    rows.push(['Total Paid', formatInrAmount(receipt.paidTotal)]);
  }
  if (receipt.dueBalance !== undefined && Number.isFinite(receipt.dueBalance)) {
    rows.push([
      'Due Balance',
      receipt.dueBalance <= 0 ? '₹0 (Settled)' : formatInrAmount(receipt.dueBalance),
    ]);
  }

  let y = 498;
  for (const [label, value] of rows) {
    ctx.fillStyle = '#6A716E';
    ctx.font = '500 22px system-ui, -apple-system, sans-serif';
    ctx.fillText(label, 96, y);

    ctx.fillStyle = '#161B19';
    ctx.font = 'bold 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(value).slice(0, 44), width - 96, y);
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#ECE7DC';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(96, y + 20);
    ctx.lineTo(width - 96, y + 20);
    ctx.stroke();
    y += 56;
  }

  if (receipt.note && receipt.note.trim()) {
    ctx.fillStyle = '#6A716E';
    ctx.font = '500 20px system-ui, -apple-system, sans-serif';
    ctx.fillText('Note:', 96, Math.min(y + 18, 962));
    ctx.fillStyle = '#2B322F';
    ctx.font = 'normal 20px system-ui, -apple-system, sans-serif';
    ctx.fillText(receipt.note.trim().slice(0, 68), 160, Math.min(y + 18, 962));
  }

  // Footer
  ctx.fillStyle = '#737976';
  ctx.font = '500 19px system-ui, -apple-system, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('Verified via VT BuildOS · www.vtbuildos.in', width / 2, 1030);
  ctx.textAlign = 'left';

  return canvas;
}

export function downloadPaymentReceiptPng(receipt: PaymentReceiptData): void {
  const canvas = renderReceiptCanvas(receipt);
  const url = canvas.toDataURL('image/png');
  const link = document.createElement('a');
  link.href = url;
  link.download = `VT-Receipt-${sanitizeReceiptFilename(receipt.receiptRef)}.png`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export async function downloadPaymentReceiptPdf(receipt: PaymentReceiptData): Promise<void> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a5' });

  const pageW = doc.internal.pageSize.getWidth();
  const margin = 12;

  // Header band
  doc.setFillColor(22, 48, 43);
  doc.rect(0, 0, pageW, 34, 'F');
  doc.setTextColor(214, 232, 224);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text('VT DEVELOPERS', margin, 12);
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('Payment Receipt', margin, 24);

  if (receipt.statusLabel) {
    doc.setFontSize(8);
    doc.text(receipt.statusLabel.toUpperCase(), pageW - margin, 23, { align: 'right' });
  }

  // Amount panel
  doc.setFillColor(245, 242, 235);
  doc.roundedRect(margin, 42, pageW - margin * 2, 26, 3, 3, 'F');
  doc.setTextColor(91, 98, 95);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8);
  doc.text('AMOUNT PAID', margin + 6, 51);
  doc.setTextColor(22, 48, 43);
  doc.setFontSize(20);
  doc.text(formatPdfRsAmount(receipt.amount), margin + 6, 62);

  // Detail rows (use ASCII "Rs. " so built-in Helvetica never garbles ₹)
  const rows: Array<[string, string]> = [
    ['Receipt Ref', receipt.receiptRef],
    ...(receipt.utrNumber ? ([['UTR / Bank Ref', receipt.utrNumber]] as Array<[string, string]>) : []),
    ['Date', receipt.date],
    ['Receiver', receipt.receiverName || 'Payee'],
    ...(receipt.receiverPhone ? ([['Receiver Phone', receipt.receiverPhone]] as Array<[string, string]>) : []),
    ['Project / Site', receipt.project || 'VT BuildOS Site'],
    ['Category', receipt.category || 'Site Expense'],
  ];
  if (receipt.paidTotal !== undefined && Number.isFinite(receipt.paidTotal) && receipt.paidTotal > 0) {
    rows.push(['Total Paid', formatPdfRsAmount(receipt.paidTotal)]);
  }
  if (receipt.dueBalance !== undefined && Number.isFinite(receipt.dueBalance)) {
    rows.push([
      'Due Balance',
      receipt.dueBalance <= 0 ? 'Rs. 0 (Settled)' : formatPdfRsAmount(receipt.dueBalance),
    ]);
  }

  let y = 80;
  doc.setFontSize(9.5);
  for (const [label, value] of rows) {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(105, 112, 108);
    doc.text(label, margin, y);

    doc.setFont('helvetica', 'bold');
    doc.setTextColor(22, 27, 25);
    const wrapped = doc.splitTextToSize(String(value), 74) as string[];
    doc.text(wrapped[0] || '', pageW - margin, y, { align: 'right' });

    doc.setDrawColor(232, 227, 217);
    doc.line(margin, y + 3.5, pageW - margin, y + 3.5);
    y += 10.5;
  }

  if (receipt.note && receipt.note.trim()) {
    y += 4;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(105, 112, 108);
    doc.text('NOTE', margin, y);
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(40, 46, 44);
    const noteLines = doc.splitTextToSize(receipt.note.trim(), pageW - margin * 2) as string[];
    doc.text(noteLines.slice(0, 3), margin, y + 5.5);
  }

  // Footer
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(120, 126, 123);
  doc.text('Verified via VT BuildOS · www.vtbuildos.in', pageW / 2, 198, { align: 'center' });

  doc.save(`VT-Receipt-${sanitizeReceiptFilename(receipt.receiptRef)}.pdf`);
}
