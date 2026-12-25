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

  const handleRequestStock = () => {
    const lowest = [...materials].sort(
      (a, b) => a.closingStock - a.minSafetyLevel - (b.closingStock - b.minSafetyLevel)
    )[0];
    const targetName = lowest?.name || 'OPC 53 Cement';
    const targetStock = lowest?.closingStock ?? 0;
    const targetUnit = lowest?.unit || 'bags';
    const requestQty = lowest?.minSafetyLevel ? Math.max(1, lowest.minSafetyLevel) : 50;
    fieldOpsActions.submitApproval({
      kind: 'Material',
      title: `Request: ${requestQty} ${targetUnit} ${targetName} needed`,
      detail: `Current reserve: ${targetStock} ${targetUnit} on site.`,
      from: `${role} · Field Studio`,
    });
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

      <WhatsAppFlexibleDrawer
        isOpen={showWhatsApp}
        onClose={() => setShowWhatsApp(false)}
        actorLabel={`${role}`}
        onNotify={(msg) => notify(msg)}
      />
    </div>
  );
};
