import React, { useState, useRef, useEffect } from 'react';
import { signOutAll } from '../lib/authService';
import { UserRole, Project } from '../types';
import { FieldLang, speakInLanguage } from './VoiceAperture';
import { SafetyReportModal } from './SafetyReportModal';
import { ProofCaptureModal } from './ProofCaptureModal';
import { MyWorkTodayView } from './MyWorkTodayView';
import { DeliveryCheckInPanel } from './DeliveryCheckInPanel';
import { WhatsAppFlexibleDrawer } from './WhatsAppFlexibleDrawer';
import { useFieldOps, fieldOpsActions } from '../lib/fieldOpsStore';
import { parseVoiceCommand } from '../lib/voiceRollParser';
import { stampProofPhoto } from '../lib/proofStamper';
import { FIELD_STUDIO_COPY } from '../data/i18n/fieldStudioCopy';
import { FieldTopBar, FieldSectionId } from './field/FieldTopBar';
import { FieldHeroAndPillars } from './field/FieldHeroAndPillars';
import { CrewRosterPanel } from './field/CrewRosterPanel';
import { MaterialsPanel } from './field/MaterialsPanel';
import { FieldHelpPanel } from './field/FieldHelpPanel';

interface UserShellProps {
  role: UserRole;
  project?: Project;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  lang: FieldLang;
  onSelectLang: (lang: FieldLang) => void;
  onSwitchRole: () => void;
  onOpenAdmin: () => void;
  siteGateLocked?: boolean;
  initialAction?: 'overview' | 'crew' | 'materials' | 'deliveries' | 'safety' | null;
  onActionConsumed?: () => void;
}

export const UserShell: React.FC<UserShellProps> = ({
  role,
  project,
  theme,
  onToggleTheme,
  lang,
  onSelectLang,
  onSwitchRole,
  onOpenAdmin,
  siteGateLocked = false,
  initialAction,
  onActionConsumed,
}) => {
  const c = FIELD_STUDIO_COPY[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const ops = useFieldOps();
  const workers = ops.workers;
  const materials = ops.materials;
  const pendingCount = ops.approvals.filter((a) => a.status === 'pending').length;
  const activeSiteName = ops.siteName || project?.name || 'VT Grandeur Luxury Towers';
  const [toast, setToast] = useState<string | null>(null);
  const [stamping, setStamping] = useState(false);
  const [activeNav, setActiveNav] = useState('home');
  const defaultViewForRole = (r: UserRole): FieldSectionId => (r === 'Supplier' ? 'deliveries' : 'overview');

  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [showCaptureModal, setShowCaptureModal] = useState(false);
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const openWhatsApp = () => {
    const msg = encodeURIComponent(`Hi VT BuildOS (${role} · ${ops.siteName})`);
    window.open(`https://wa.me/917550372193?text=${msg}`, '_blank', 'noopener,noreferrer');
  };
  const [fieldSection, setFieldSection] = useState<FieldSectionId>(() => defaultViewForRole(role));
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const prevRoleRef = useRef<UserRole>(role);

  useEffect(() => {
    if (initialAction) {
      if (initialAction === 'safety') {
        setFieldSection('overview');
        setShowSafetyModal(true);
      } else {
        setFieldSection(initialAction);
      }
      prevRoleRef.current = role;
      onActionConsumed?.();
      return;
    }
    if (prevRoleRef.current !== role) {
      prevRoleRef.current = role;
      setFieldSection(defaultViewForRole(role));
    }
  }, [role, initialAction]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const notify = (message: string) => {
    setToast(message);
    setTimeout(() => setToast((prev) => (prev === message ? null : prev)), 2800);
  };

  const handleSignOut = () => {
    void signOutAll();
    onSwitchRole();
  };

  const setWorkerStatus = (id: string, status: 'P' | 'H' | 'A') => {
    const target = workers.find((w) => w.id === id);
    fieldOpsActions.setWorkerStatus(id, status, `${role}`);
    if (target) {
      notify(`${target.name} · ${status === 'P' ? c.full : status === 'H' ? c.half : c.off}`);
    }
  };

  const handleSameAsYesterday = () => {
    fieldOpsActions.applySameAsYesterday(`${role}`);
    notify(lang === 'te' ? 'నిన్నటి హాజరు నమోదైంది' : lang === 'hi' ? 'कल जैसी हाज़िरी लगी' : 'Applied same crew as yesterday');
    speakInLanguage(lang === 'te' ? 'నిన్నటి హాజరు నమోదైంది' : lang === 'hi' ? 'कल जैसी हाज़िरी लग गई' : 'Same crew as yesterday applied', lang);
  };

  const stepMaterial = (id: string, delta: number) => {
    const target = materials.find((m) => m.id === id);
    fieldOpsActions.stepMaterial(id, delta, `${role}`);
    if (target) {
      const next = Math.max(0, target.closingStock + delta);
      notify(`${target.name.split(' ')[0]} · ${next}`);
    }
  };

  const executeParsedVoice = (transcript: string) => {
    const parsed = parseVoiceCommand(transcript, workers, materials);
    if (parsed.type === 'crew-roll') {
      fieldOpsActions.applyBulkWorkerStatuses(parsed.updates, parsed.summary, `${role} (Voice)`);
      notify(`${parsed.summary} · synced to Command`);
      speakInLanguage(parsed.summary, lang);
      return;
    }
    if (parsed.type === 'material-step') {
      fieldOpsActions.stepMaterial(parsed.materialId, parsed.delta, `${role} (Voice)`);
      fieldOpsActions.submitApproval({
        kind: 'Voice',
        title: `Voice stock log: ${parsed.summary}`,
        detail: `Spoken: “${transcript}”`,
        from: `${role} · Voice Aperture`,
      });
      notify(`${parsed.summary} · synced to Command`);
      speakInLanguage(`${parsed.summary}. ${c.savedToast}`, lang);
      return;
    }
    if (parsed.type === 'safety-alert') {
      fieldOpsActions.submitApproval({
        kind: 'Safety',
        title: `Voice safety alert: ${parsed.detail}`,
        detail: `Flagged urgently from Field Studio voice dial.`,
        from: `${role} · Voice Aperture`,
        urgent: true,
      });
      notify(c.alertToast);
      speakInLanguage(c.alertToast, lang);
      return;
    }
    fieldOpsActions.submitApproval({
      kind: 'Voice',
      title: `Field voice note`,
      detail: `“${parsed.detail}”`,
      from: `${role} · Voice Aperture`,
    });
    notify(`${c.savedToast} · sent to Command`);
    speakInLanguage(c.savedToast, lang);
  };

  const handleProofCapture = async (file: File) => {
    setStamping(true);
    try {
      const stamped = await stampProofPhoto(file, activeSiteName);
      fieldOpsActions.submitApproval({
        kind: 'Photo',
        title: `Verified proof photo (${stamped.sizeKb} KB)`,
        detail: `Stamped ${stamped.stampedAt} · ${stamped.gpsLabel}`,
        from: `${role} · Camera Proof`,
        photoDataUrl: stamped.dataUrl,
        gpsLabel: stamped.gpsLabel,
      });
      notify(`Stamped & sent · ${stamped.gpsLabel}`);
      speakInLanguage(c.photoToast, lang);
    } catch {
      notify('Could not process photo');
    } finally {
      setStamping(false);
    }
  };

  const [showStockModal, setShowStockModal] = useState(false);
  const [stockReqName, setStockReqName] = useState('');
  const [stockReqQty, setStockReqQty] = useState('50');
  const [stockReqUnit, setStockReqUnit] = useState('bags');
  const [stockReqNote, setStockReqNote] = useState('');

  const handleRequestStock = () => {
    const lowest = [...materials].sort(
      (a, b) => a.closingStock - a.minSafetyLevel - (b.closingStock - b.minSafetyLevel)
    )[0];
    setStockReqName(lowest?.name || '');
    setStockReqQty(String(lowest?.minSafetyLevel ? Math.max(1, lowest.minSafetyLevel) : 50));
    setStockReqUnit(lowest?.unit || 'bags');
    setStockReqNote('');
    setShowStockModal(true);
  };

  const handleSubmitStockRequest = () => {
    const cleanName = stockReqName.trim() || 'OPC 53 Cement';
    const qty = Math.max(1, Number(stockReqQty) || 1);
    const unit = stockReqUnit.trim() || 'units';
    const match = materials.find((m) => m.name.toLowerCase() === cleanName.toLowerCase());
    fieldOpsActions.submitApproval({
      kind: 'Material',
      title: `Request: ${qty} ${unit} ${cleanName} needed`,
      detail: [
        match ? `Current reserve: ${match.closingStock} ${match.unit} on site.` : null,
        stockReqNote.trim() ? `Note: ${stockReqNote.trim()}` : null,
      ]
        .filter(Boolean)
        .join(' · ') || 'Submitted from Field Studio.',
      from: `${role} · Field Studio`,
    });
    setShowStockModal(false);
    notify(c.stockToast);
    speakInLanguage(c.stockToast, lang);
  };

  const scrollToSection = (id: string) => {
    setActiveNav(id);
    if (id === 'home') {
      setFieldSection(defaultViewForRole(role));
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }
    if (id === 'crew' || id === 'materials') {
      setFieldSection(id);
    } else if (id === 'help') {
      openWhatsApp();
      return;
    }
    requestAnimationFrame(() => {
      const el = document.getElementById(`vt-section-${id}`);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  };

  const totalPayout = workers.reduce((sum, w) => sum + w.toPayToday, 0);
  const presentCount = workers.filter((w) => w.status !== 'A').length;
  const cementStock = materials[0]?.closingStock ?? 0;

  return (
    <div className="min-h-screen vt-arch-grid pb-32 sm:pb-12 scroll-pb-28">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handleProofCapture(file);
            e.target.value = '';
          }
        }}
      />

      {toast && (
        <div
          className="fixed bottom-24 sm:bottom-8 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-full text-xs font-semibold tracking-wide flex items-center gap-2.5 vt-reveal shadow-2xl"
          style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
        >
          <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: 'var(--vt-ok)' }} />
          <span>{toast}</span>
        </div>
      )}

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 sm:py-6 space-y-3 sm:space-y-4">
        <FieldTopBar
          role={role}
          activeSiteId={ops.activeSiteId}
          activeSiteName={activeSiteName}
          sites={ops.sites}
          isOnline={isOnline}
          theme={theme}
          lang={lang}
          copy={c}
          siteGateLocked={siteGateLocked}
          pendingCount={pendingCount}
          fieldSection={fieldSection}
          onSelectSite={(id) => {
            const s = fieldOpsActions.selectSite(id);
            if (s) notify(`Site: ${s.name}`);
          }}
          onCreateSite={(name) => {
            const s = fieldOpsActions.createSite(name);
            if (s) notify(`Created site: ${s.name}`);
            return s;
          }}
          onToggleTheme={onToggleTheme}
          onSelectLang={onSelectLang}
          onOpenWhatsApp={openWhatsApp}
          onSignOut={handleSignOut}
          onOpenAdmin={onOpenAdmin}
          onSelectSection={setFieldSection}
        />

        <FieldHeroAndPillars
          lang={lang}
          copy={c}
          showHero={fieldSection === 'overview'}
          workers={workers}
          materials={materials}
          presentCount={presentCount}
          cementStock={cementStock}
          photoCount={ops.photoCount}
          stamping={stamping}
          onExecutePhrase={executeParsedVoice}
          onVoiceConfirm={executeParsedVoice}
          onOpenCrew={() => setFieldSection('crew')}
          onOpenMaterials={() => setFieldSection('materials')}
          onOpenCapture={() => setShowCaptureModal(true)}
          onOpenSafety={() => setShowSafetyModal(true)}
        />

        {(fieldSection === 'overview' || fieldSection === 'crew' || fieldSection === 'materials') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
            {(fieldSection === 'overview' || fieldSection === 'crew') && (
              <CrewRosterPanel
                copy={c}
                theme={theme}
                workers={workers}
                totalPayout={totalPayout}
                fullWidth={fieldSection === 'crew'}
                onSameAsYesterday={handleSameAsYesterday}
                onSetWorkerStatus={setWorkerStatus}
              />
            )}
            {(fieldSection === 'overview' || fieldSection === 'materials') && (
              <MaterialsPanel
                copy={c}
                theme={theme}
                materials={materials}
                fullWidth={fieldSection === 'materials'}
                onRequestStock={handleRequestStock}
                onStepMaterial={stepMaterial}
              />
            )}
          </div>
        )}

        {(fieldSection === 'overview' || fieldSection === 'materials' || fieldSection === 'deliveries') && (
          <DeliveryCheckInPanel lang={lang} actor={`${role}`} onNotify={notify} />
        )}

        {(fieldSection === 'overview' || fieldSection === 'tasks') && (
          <MyWorkTodayView lang={lang} actor={`${role}`} onNotify={notify} />
        )}

        <FieldHelpPanel
          lang={lang}
          theme={theme}
          copy={c}
          siteGateLocked={siteGateLocked}
          activeNav={activeNav}
          onOpenWhatsApp={openWhatsApp}
          onSignOut={handleSignOut}
          onOpenAdmin={onOpenAdmin}
          onSelectNav={scrollToSection}
        />
      </div>

      <ProofCaptureModal
        isOpen={showCaptureModal}
        onClose={() => setShowCaptureModal(false)}
        siteName={activeSiteName}
        actorLabel={`${role}`}
        onCaptured={(msg) => notify(msg)}
      />

      <SafetyReportModal
        isOpen={showSafetyModal}
        onClose={() => setShowSafetyModal(false)}
        siteName={activeSiteName}
        reporterLabel={`${role}`}
        lang={lang}
        onSubmitted={(msg) => notify(msg)}
      />

      {showStockModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setShowStockModal(false)}
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-3xl border border-white/10 bg-[#0B101E] text-white p-5 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h3 className="text-sm font-bold">Request Stock Details</h3>
              <button
                type="button"
                onClick={() => setShowStockModal(false)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 rounded-full bg-white/5 cursor-pointer"
              >
                Close
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {[
                { name: 'Cement', unit: 'Qty' },
                { name: 'Sand', unit: 'Units' },
                { name: 'Bricks', unit: 'Pieces' },
                { name: '8mm Iron', unit: 'Tons' },
                { name: '10mm Iron', unit: 'Tons' },
                { name: '12mm Iron', unit: 'Tons' },
                { name: '16mm Iron', unit: 'Tons' },
                { name: '20mm Iron', unit: 'Tons' },
                { name: '25mm Iron', unit: 'Tons' },
              ].map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => {
                    setStockReqName(preset.name);
                    setStockReqUnit(preset.unit);
                  }}
                  className="px-2.5 py-1 rounded-full text-[11px] bg-white/5 hover:bg-cyan-500/20 border border-white/10 cursor-pointer"
                >
                  {preset.name}
                </button>
              ))}
            </div>
            <div className="space-y-2.5 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Material</label>
                <input
                  type="text"
                  value={stockReqName}
                  onChange={(e) => setStockReqName(e.target.value)}
                  placeholder="e.g. UltraTech Cement"
                  className="w-full rounded-xl bg-[#0E1424] border border-white/10 px-3 py-2 text-white focus:outline-none focus:border-cyan-500/50"
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">Quantity</label>
                  <input
                    type="number"
                    min="1"
                    value={stockReqQty}
                    onChange={(e) => setStockReqQty(e.target.value)}
                    className="w-full rounded-xl bg-[#0E1424] border border-white/10 px-3 py-2 text-white focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Unit</label>
                  <input
                    type="text"
                    value={stockReqUnit}
                    onChange={(e) => setStockReqUnit(e.target.value)}
                    placeholder="bags / tons / nos"
                    className="w-full rounded-xl bg-[#0E1424] border border-white/10 px-3 py-2 text-white focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
              </div>
              <div>
                <label className="text-slate-400 block mb-1">Note (optional)</label>
                <input
                  type="text"
                  value={stockReqNote}
                  onChange={(e) => setStockReqNote(e.target.value)}
                  placeholder="e.g. needed for 2F slab pour"
                  className="w-full rounded-xl bg-[#0E1424] border border-white/10 px-3 py-2 text-white focus:outline-none focus:border-cyan-500/50"
                />
              </div>
            </div>
            <a
              href={`https://wa.me/${(import.meta.env.VITE_WHATSAPP_NUMBER || '917550372193').replace(/\D/g, '')}?text=${encodeURIComponent(
                [
                  '*VT BuildOS — Stock Request*',
                  `Site: ${activeSiteName}`,
                  `Requested by: ${role}`,
                  `Material: ${stockReqName.trim() || 'Cement'}`,
                  `Quantity: ${Math.max(1, Number(stockReqQty) || 1)} ${stockReqUnit.trim() || 'Qty'}`,
                  stockReqNote.trim() ? `Note: ${stockReqNote.trim()}` : null,
                ]
                  .filter(Boolean)
                  .join('\n'),
              )}`}
              target="_blank"
              rel="noreferrer"
              onClick={handleSubmitStockRequest}
              className="block w-full text-center rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs py-2.5 transition"
            >
              Send Stock Request
            </a>
          </div>
        </div>
      )}

      <WhatsAppFlexibleDrawer
        isOpen={showWhatsApp}
        onClose={() => setShowWhatsApp(false)}
        actorLabel={`${role}`}
        onNotify={(msg) => notify(msg)}
      />
    </div>
  );
};
