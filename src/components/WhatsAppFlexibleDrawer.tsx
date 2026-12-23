import React, { useState, useRef, useEffect } from 'react';
import { useFieldOps, fieldOpsActions } from '../lib/fieldOpsStore';
import { parseVoiceCommand } from '../lib/voiceRollParser';
import { stampProofPhoto } from '../lib/proofStamper';

interface WhatsAppFlexibleDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  actorLabel: string;
  onNotify?: (msg: string) => void;
}

interface ThreadMessage {
  id: string;
  from: 'user' | 'bot';
  kind: 'text' | 'voice' | 'photo' | 'location';
  text: string;
  buttons?: Array<{ id: string; label: string }>;
  photoUrl?: string;
}

export const WhatsAppFlexibleDrawer: React.FC<WhatsAppFlexibleDrawerProps> = ({
  isOpen,
  onClose,
  actorLabel,
  onNotify,
}) => {
  const ops = useFieldOps();
  const [input, setInput] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);
  const [thread, setThread] = useState<ThreadMessage[]>([
    {
      id: 'wa-welcome',
      from: 'bot',
      kind: 'text',
      text: `VT BuildOS WhatsApp Bridge (${ops.siteName}).\nNo app needed — speak, snap a photo, share location, or tap a quick button below.`,
      buttons: [
        { id: 'same_yesterday', label: 'Same as Yesterday' },
        { id: 'plus_10_cement', label: '+10 Cement' },
        { id: 'flag_safety', label: 'Report Hazard' },
      ],
    },
  ]);

  useEffect(() => {
    setThread((prev) =>
      prev.map((m) =>
        m.id === 'wa-welcome'
          ? {
              ...m,
              text: `VT BuildOS WhatsApp Bridge (${ops.siteName}).\nNo app needed — speak, snap a photo, share location, or tap a quick button below.`,
            }
          : m
      )
    );
  }, [ops.siteName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const pushMessages = (...msgs: ThreadMessage[]) => {
    setThread((prev) => [...prev, ...msgs]);
  };

  const handleActionButton = (id: string, label: string) => {
    if (id === 'same_yesterday') {
      fieldOpsActions.applySameAsYesterday(`${actorLabel} (WhatsApp)`);
      pushMessages(
        { id: `u-${Date.now()}`, from: 'user', kind: 'text', text: label },
        {
          id: `b-${Date.now() + 1}`,
          from: 'bot',
          kind: 'text',
          text: 'Updated live crew roll to match yesterday and logged to the Audit Trail.',
          buttons: [
            { id: 'plus_10_cement', label: '+10 Cement' },
            { id: 'flag_safety', label: 'Report Hazard' },
          ],
        }
      );
      onNotify?.('WhatsApp: Same as Yesterday applied');
      return;
    }

    if (id === 'plus_10_cement') {
      const cement = ops.materials[0];
      if (cement) {
        fieldOpsActions.stepMaterial(cement.id, 10, `${actorLabel} (WhatsApp)`);
        fieldOpsActions.submitApproval({
          kind: 'Delivery',
          title: 'WhatsApp: +10 Cement bags received',
          detail: `Logged via WhatsApp quick button (now ${cement.closingStock + 10} bags).`,
          from: `${actorLabel} · WhatsApp`,
        });
        pushMessages(
          { id: `u-${Date.now()}`, from: 'user', kind: 'text', text: label },
          {
            id: `b-${Date.now() + 1}`,
            from: 'bot',
            kind: 'text',
            text: `Added +10 Cement (now ${cement.closingStock + 10} bags) and queued in Owner Approvals.`,
          }
        );
        onNotify?.('WhatsApp: +10 Cement logged');
      }
      return;
    }

    if (id === 'flag_safety') {
      fieldOpsActions.submitApproval({
        kind: 'Safety',
        title: 'WhatsApp safety alert raised on site',
        detail: 'Triggered from WhatsApp quick button. Send a photo if safe.',
        from: `${actorLabel} · WhatsApp`,
        urgent: true,
      });
      pushMessages(
        { id: `u-${Date.now()}`, from: 'user', kind: 'text', text: label },
        {
          id: `b-${Date.now() + 1}`,
          from: 'bot',
          kind: 'text',
          text: 'Priority alert sent to Owner Command Inbox.',
        }
      );
      onNotify?.('WhatsApp: Safety alert dispatched');
    }
  };

  const handleSendText = (raw?: string) => {
    const text = (raw ?? input).trim();
    if (!text) return;
    setInput('');
    const parsed = parseVoiceCommand(text, ops.workers, ops.materials);

    let botReply = 'Logged to Owner Command Inbox.';
    if (parsed.type === 'crew-roll') {
      fieldOpsActions.applyBulkWorkerStatuses(parsed.updates, parsed.summary, `${actorLabel} (WhatsApp)`);
      botReply = `${parsed.summary} — live payroll & Command Inbox updated.`;
    } else if (parsed.type === 'material-step') {
      fieldOpsActions.stepMaterial(parsed.materialId, parsed.delta, `${actorLabel} (WhatsApp)`);
      fieldOpsActions.submitApproval({
        kind: 'Voice',
        title: `WhatsApp stock log: ${parsed.summary}`,
        detail: `Message: “${text}”`,
        from: `${actorLabel} · WhatsApp`,
      });
      botReply = `${parsed.summary} — stock updated and queued for Owner approval.`;
    } else if (parsed.type === 'safety-alert') {
      fieldOpsActions.submitApproval({
        kind: 'Safety',
        title: `WhatsApp hazard: ${parsed.detail}`,
        detail: 'Flagged urgently via WhatsApp message.',
        from: `${actorLabel} · WhatsApp`,
        urgent: true,
      });
      botReply = 'Priority safety alert dispatched to Owner Command Inbox.';
    } else {
      fieldOpsActions.submitApproval({
        kind: 'Voice',
        title: 'WhatsApp site note',
        detail: `“${parsed.detail}”`,
        from: `${actorLabel} · WhatsApp`,
      });
    }

    pushMessages(
      { id: `u-${Date.now()}`, from: 'user', kind: 'text', text },
      { id: `b-${Date.now() + 1}`, from: 'bot', kind: 'text', text: botReply }
    );
    onNotify?.(`WhatsApp: ${parsed.summary}`);
  };

  const handlePhotoUpload = async (file: File) => {
    try {
      const stamped = await stampProofPhoto(file, ops.siteName);
      fieldOpsActions.submitApproval({
        kind: 'Photo',
        title: `WhatsApp stamped proof (${stamped.sizeKb} KB)`,
        detail: `${stamped.stampedAt} · ${stamped.gpsLabel}`,
        from: `${actorLabel} · WhatsApp Camera`,
        photoDataUrl: stamped.dataUrl,
        gpsLabel: stamped.gpsLabel,
      });
      pushMessages(
        { id: `u-${Date.now()}`, from: 'user', kind: 'photo', text: 'Site proof photo attached', photoUrl: stamped.dataUrl },
        { id: `b-${Date.now() + 1}`, from: 'bot', kind: 'text', text: `Stamped (${stamped.gpsLabel}) and delivered to Approvals Inbox.` }
      );
      onNotify?.('WhatsApp: Stamped photo delivered');
    } catch {
      onNotify?.('Could not stamp photo');
    }
  };

  const handleLocationShare = () => {
    fieldOpsActions.submitApproval({
      kind: 'Attendance',
      title: 'WhatsApp live site check-in pin',
      detail: `Location shared for ${ops.siteName}.`,
      from: `${actorLabel} · WhatsApp Pin`,
      gpsLabel: 'Live pin logged',
    });
    pushMessages(
      { id: `u-${Date.now()}`, from: 'user', kind: 'location', text: `Location pin shared · ${ops.siteName}` },
      { id: `b-${Date.now() + 1}`, from: 'bot', kind: 'text', text: 'Check-in pin recorded on the site audit trail.' }
    );
    onNotify?.('WhatsApp: Location check-in logged');
  };

  const waDeepLink = `https://wa.me/917550372193?text=${encodeURIComponent(`Hi VT BuildOS · ${ops.siteName}`)}`;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex justify-end" onClick={onClose}>
      <aside
        className="vt-surface vt-reveal w-full max-w-md h-full flex flex-col border-l"
        style={{ borderColor: 'var(--vt-border)' }}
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
            if (f) void handlePhotoUpload(f);
            e.target.value = '';
          }}
        />

        {/* Header */}
        <div className="p-5 border-b flex items-center justify-between gap-3" style={{ borderColor: 'var(--vt-border)' }}>
          <div>
            <div className="text-[11px] uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
              Zero-App Workflow
            </div>
            <h2 className="vt-display text-xl font-medium" style={{ color: 'var(--vt-ink)' }}>
              WhatsApp Bridge
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={waDeepLink}
              target="_blank"
              rel="noreferrer"
              className="vt-tactile px-3 py-2 rounded-xl text-[11px] font-semibold"
              style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
            >
              Open WA
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="vt-tactile w-9 h-9 rounded-full flex items-center justify-center cursor-pointer border"
              style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9"><path d="M18 6 6 18M6 6l12 12" /></svg>
            </button>
          </div>
        </div>

        {/* Thread */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3" style={{ backgroundColor: 'var(--vt-bg)' }}>
          {thread.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.from === 'user' ? 'items-end' : 'items-start'} gap-1.5`}
            >
              <div
                className="max-w-[88%] rounded-2xl px-4 py-3 text-xs leading-relaxed whitespace-pre-line border"
                style={
                  msg.from === 'user'
                    ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)', borderColor: 'transparent' }
                    : { backgroundColor: 'var(--vt-surface)', color: 'var(--vt-ink)', borderColor: 'var(--vt-border)' }
                }
              >
                {msg.photoUrl && (
                  <img src={msg.photoUrl} alt="Proof" className="w-full max-h-36 object-cover rounded-xl mb-2" />
                )}
                {msg.text}
              </div>

              {msg.buttons && (
                <div className="flex flex-wrap gap-1.5 max-w-[90%]">
                  {msg.buttons.map((b) => (
                    <button
                      key={b.id}
                      type="button"
                      onClick={() => handleActionButton(b.id, b.label)}
                      className="vt-tactile px-3 py-1.5 rounded-xl text-[11px] font-semibold cursor-pointer border"
                      style={{
                        backgroundColor: 'var(--vt-surface)',
                        borderColor: 'var(--vt-border-strong)',
                        color: 'var(--vt-ink)',
                      }}
                    >
                      {b.label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Flexible Multi-Modal Composer */}
        <div className="p-4 border-t space-y-2.5" style={{ borderColor: 'var(--vt-border)', backgroundColor: 'var(--vt-surface)' }}>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => handleSendText('All came except Raju half day')}
              className="vt-tactile min-h-[38px] rounded-xl text-[11px] font-semibold cursor-pointer border"
              style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              Voice Sample
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="vt-tactile min-h-[38px] rounded-xl text-[11px] font-semibold cursor-pointer border"
              style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              Snap Photo
            </button>
            <button
              type="button"
              onClick={handleLocationShare}
              className="vt-tactile min-h-[38px] rounded-xl text-[11px] font-semibold cursor-pointer border"
              style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
            >
              Share Pin
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSendText();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder='Type in EN / Tenglish (e.g. "20 cement came")'
              className="flex-1 min-h-[44px] rounded-xl px-3.5 text-xs focus:outline-none border"
              style={{ backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
            />
            <button
              type="submit"
              className="vt-tactile min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer"
              style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
            >
              Send
            </button>
          </form>
        </div>
      </aside>
    </div>
  );
};
