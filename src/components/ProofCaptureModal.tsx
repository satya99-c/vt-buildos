import React, { useRef, useState, useEffect } from 'react';
import { stampProofPhoto } from '../lib/proofStamper';
import { fieldOpsActions } from '../lib/fieldOpsStore';

interface ProofCaptureModalProps {
  isOpen: boolean;
  onClose: () => void;
  siteName: string;
  actorLabel: string;
  onCaptured: (msg: string) => void;
}

export const ProofCaptureModal: React.FC<ProofCaptureModalProps> = ({
  isOpen,
  onClose,
  siteName,
  actorLabel,
  onCaptured,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [caption, setCaption] = useState('Block B progress elevation');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, busy, onClose]);

  if (!isOpen) return null;

  const handleFile = async (file: File) => {
    setBusy(true);
    try {
      const stamped = await stampProofPhoto(file, siteName);
      fieldOpsActions.submitApproval({
        kind: 'Photo',
        title: caption.trim() || `Verified proof photo (${stamped.sizeKb} KB)`,
        detail: `Stamped ${stamped.stampedAt} · ${stamped.gpsLabel}`,
        from: `${actorLabel} · Proof Capture`,
        photoDataUrl: stamped.dataUrl,
        gpsLabel: stamped.gpsLabel,
      });
      onCaptured(`Stamped & routed · ${stamped.gpsLabel}`);
      onClose();
    } catch {
      onCaptured('Could not read photo — please retake or pick a JPG/PNG');
    } finally {
      setBusy(false);
    }
  };

  const handleCreateDemoProof = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = 540;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Architectural blueprint-toned proof card for desktop demo
      ctx.fillStyle = '#132925';
      ctx.fillRect(0, 0, 960, 540);
      ctx.strokeStyle = 'rgba(245, 242, 235, 0.14)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= 960; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, 540);
        ctx.stroke();
      }
      for (let y = 0; y <= 540; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(960, y);
        ctx.stroke();
      }
      // Subtle structural frame sketch
      ctx.strokeStyle = 'rgba(201, 169, 116, 0.7)';
      ctx.lineWidth = 3;
      ctx.strokeRect(220, 110, 520, 280);
      ctx.beginPath();
      ctx.moveTo(220, 200);
      ctx.lineTo(740, 200);
      ctx.moveTo(220, 290);
      ctx.lineTo(740, 290);
      ctx.moveTo(393, 110);
      ctx.lineTo(393, 390);
      ctx.moveTo(566, 110);
      ctx.lineTo(566, 390);
      ctx.stroke();

      ctx.fillStyle = '#f5f2eb';
      ctx.font = '600 28px Georgia, serif';
      ctx.fillText(caption.trim() || 'Verified Site Progress Capture', 220, 82);

      // Bottom verification stamp bar
      ctx.fillStyle = 'rgba(8, 12, 11, 0.9)';
      ctx.fillRect(0, 452, 960, 88);
      const stampTime = new Date().toLocaleString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
      ctx.fillStyle = '#f5f2eb';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.fillText(`VT BUILDOS  ·  ${siteName.toUpperCase()}`, 28, 488);
      ctx.fillStyle = '#c9a974';
      ctx.font = '500 14px ui-monospace, monospace';
      ctx.fillText(`${stampTime}  |  17.4319°N, 78.4071°E  |  DEMO STAMPED PROOF`, 28, 518);
    }

    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    fieldOpsActions.submitApproval({
      kind: 'Photo',
      title: caption.trim() || 'Site progress elevation proof',
      detail: `Timestamped & GPS-stamped proof routed to Owner Approvals & Homeowner journal.`,
      from: `${actorLabel} · Proof Capture`,
      photoDataUrl: dataUrl,
      gpsLabel: '17.4319°N, 78.4071°E',
    });
    onCaptured('GPS-stamped proof sent to Command & Homeowner');
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs p-4 flex items-center justify-center"
      onClick={onClose}
    >
      <div
        className="vt-surface vt-reveal max-w-lg w-full rounded-3xl p-6 sm:p-8 space-y-5"
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          capture="environment"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
            e.target.value = '';
          }}
        />

        <div className="flex items-start justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--vt-border)' }}>
          <div>
            <div className="vt-eyebrow">Proof by Default</div>
            <h2 className="vt-display text-2xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
              Capture Site Proof
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="vt-tactile w-10 h-10 rounded-full flex items-center justify-center cursor-pointer border"
            style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </div>

        <p className="text-xs leading-relaxed" style={{ color: 'var(--vt-muted)' }}>
          Every image is compressed and burned with <strong>{siteName}</strong>, live timestamp, and GPS coordinates before reaching the Owner Approvals Inbox and Homeowner timeline.
        </p>

        <input
          type="text"
          value={caption}
          onChange={(e) => setCaption(e.target.value)}
          placeholder="Short caption (e.g. Slab steel inspection)"
          className="w-full min-h-[48px] rounded-xl px-4 text-xs focus:outline-none border"
          style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => fileRef.current?.click()}
            className="vt-tactile min-h-[48px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
            style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
          >
            {busy ? 'Stamping…' : 'Upload / Take Photo'}
          </button>
          <button
            type="button"
            onClick={handleCreateDemoProof}
            className="vt-tactile min-h-[48px] px-4 rounded-xl text-xs font-medium cursor-pointer border"
            style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border-strong)', color: 'var(--vt-ink)' }}
          >
            Generate Demo Proof
          </button>
        </div>
      </div>
    </div>
  );
};
