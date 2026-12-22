import React, { useState, useRef } from 'react';
import { useFieldOps, fieldOpsActions } from '../lib/fieldOpsStore';
import { stampProofPhoto } from '../lib/proofStamper';
import { FieldLang, speakInLanguage } from './VoiceAperture';

interface DeliveryCheckInPanelProps {
  lang: FieldLang;
  actor: string;
  onNotify: (msg: string) => void;
}

export const DeliveryCheckInPanel: React.FC<DeliveryCheckInPanelProps> = ({
  lang,
  actor,
  onNotify,
}) => {
  const ops = useFieldOps();
  const [selectedId, setSelectedId] = useState(ops.materials[0]?.id || 'inv-1');
  const [qty, setQty] = useState(50);
  const [poRef, setPoRef] = useState('PO-2026-082');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>();
  const [gpsLabel, setGpsLabel] = useState<string | undefined>();
  const [stamping, setStamping] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const selected = ops.materials.find((m) => m.id === selectedId) || ops.materials[0];
  if (!selected) return null;

  const step = selected.category === 'Cement' ? 10 : selected.category === 'Masonry' ? 500 : 1;
  const shortName =
    selected.category === 'Cement'
      ? 'Cement'
      : selected.category === 'Steel'
      ? selected.name.includes('12mm')
        ? 'Steel 12mm'
        : 'Steel 16mm'
      : selected.category === 'Aggregates'
      ? 'River Sand'
      : 'Red Bricks';

  const handlePhoto = async (file: File) => {
    setStamping(true);
    try {
      const stamped = await stampProofPhoto(file, ops.siteName);
      setPhotoDataUrl(stamped.dataUrl);
      setGpsLabel(stamped.gpsLabel);
      onNotify(`Bill photo stamped · ${stamped.gpsLabel}`);
    } catch {
      onNotify('Could not read photo — please retake or pick JPG/PNG');
    } finally {
      setStamping(false);
    }
  };

  const handleConfirm = () => {
    fieldOpsActions.stepMaterial(selected.id, qty, `${actor} (Delivery)`);
    fieldOpsActions.submitApproval({
      kind: 'Delivery',
      title: `Delivery: +${qty.toLocaleString('en-IN')} ${shortName} (${poRef || 'No PO'})`,
      detail: `${photoDataUrl ? 'Stamped challan proof attached' : 'No challan photo yet'}${gpsLabel ? ` · ${gpsLabel}` : ''}`,
      from: `${actor} · Delivery Check-In`,
      photoDataUrl,
      gpsLabel,
    });
    const msg =
      lang === 'te'
        ? `${qty} ${shortName} డెలివరీ నమోదైంది`
        : lang === 'hi'
        ? `${qty} ${shortName} डिलीवरी दर्ज हुई`
        : `Logged +${qty} ${shortName} delivery`;
    onNotify(msg);
    speakInLanguage(msg, lang);
    setPhotoDataUrl(undefined);
    setGpsLabel(undefined);
  };

  return (
    <section id="vt-section-delivery" className="vt-surface rounded-3xl p-6 space-y-5">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void handlePhoto(f);
          e.target.value = '';
        }}
      />

      <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--vt-border)' }}>
        <div>
          <div className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
            Supplier &amp; Storekeeper · Issue #15
          </div>
          <h2 className="vt-display text-2xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
            {lang === 'te' ? 'డెలివరీ చెక్-ఇన్' : lang === 'hi' ? 'डिलीवरी चेक-इन' : 'Delivery Check-In'}
          </h2>
        </div>
        <span className="text-xs" style={{ color: photoDataUrl ? 'var(--vt-ok)' : 'var(--vt-muted)' }}>
          {photoDataUrl ? '● Proof stamped' : '○ Add challan photo for 3-way match'}
        </span>
      </div>

      {/* Material Selector */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {ops.materials.map((m) => {
          const active = m.id === selected.id;
          const label =
            m.category === 'Cement'
              ? 'Cement'
              : m.category === 'Steel'
              ? m.name.includes('12mm')
                ? 'Steel 12mm'
                : 'Steel 16mm'
              : m.category === 'Aggregates'
              ? 'River Sand'
              : 'Red Bricks';
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setSelectedId(m.id);
                setQty(m.category === 'Cement' ? 50 : m.category === 'Masonry' ? 1000 : 2);
              }}
              className="vt-tactile min-h-[48px] px-3 rounded-xl text-xs font-semibold cursor-pointer border"
              style={
                active
                  ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)', borderColor: 'transparent' }
                  : { backgroundColor: 'var(--vt-bg)', color: 'var(--vt-ink)', borderColor: 'var(--vt-border)' }
              }
            >
              {label}
            </button>
          );
        })}
      </div>

      {/* Quantity Stepper + PO Input */}
      <div
        className="rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 border"
        style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)' }}
      >
        <div>
          <div className="text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--vt-muted)' }}>
            Received Quantity
          </div>
          <div className="vt-num text-3xl sm:text-4xl font-semibold mt-1" style={{ color: 'var(--vt-ink)' }}>
            {qty.toLocaleString('en-IN')}{' '}
            <span className="text-sm font-sans font-normal" style={{ color: 'var(--vt-muted)' }}>
              {selected.unit.split(' ')[0]}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setQty((q) => Math.max(step, q - step))}
            className="vt-tactile w-14 h-14 rounded-2xl vt-num text-xl font-bold cursor-pointer border"
            style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
          >
            −
          </button>
          <button
            type="button"
            onClick={() => setQty((q) => q + step)}
            className="vt-tactile w-14 h-14 rounded-2xl vt-num text-xl font-bold cursor-pointer"
            style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
          >
            +
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2.5">
        <input
          type="text"
          value={poRef}
          onChange={(e) => setPoRef(e.target.value)}
          placeholder="PO Reference (e.g. PO-2026-082)"
          className="flex-1 min-w-[160px] min-h-[48px] rounded-xl px-3.5 text-xs focus:outline-none border"
          style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
        />
        <button
          type="button"
          onClick={() => fileRef.current?.click()}
          className="vt-tactile min-h-[48px] px-4 rounded-xl text-xs font-medium cursor-pointer border whitespace-nowrap"
          style={{
            backgroundColor: 'var(--vt-bg)',
            borderColor: photoDataUrl ? 'var(--vt-ok)' : 'var(--vt-border)',
            color: 'var(--vt-ink)',
          }}
        >
          {stamping ? 'Stamping…' : photoDataUrl ? 'Bill Photo Ready' : 'Snap Challan Photo'}
        </button>
        <button
          type="button"
          onClick={handleConfirm}
          className="vt-tactile min-h-[48px] px-6 rounded-xl text-xs font-semibold uppercase tracking-[0.12em] cursor-pointer whitespace-nowrap"
          style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
        >
          Confirm Delivery
        </button>
      </div>
    </section>
  );
};
