import React, { useState, useRef, useEffect } from 'react';
import { Sun, Moon } from 'lucide-react';
import { signOutAll } from '../lib/authService';
import { UserRole, Project, InventoryItem } from '../types';
import { FieldLang, VoiceAperture, speakInLanguage } from './VoiceAperture';
import { InteractiveCard } from './InteractiveCard';
import { SafetyReportModal } from './SafetyReportModal';
import { ProofCaptureModal } from './ProofCaptureModal';
import { MyWorkTodayView } from './MyWorkTodayView';
import { DeliveryCheckInPanel } from './DeliveryCheckInPanel';
import { WhatsAppFlexibleDrawer } from './WhatsAppFlexibleDrawer';
import { useFieldOps, fieldOpsActions } from '../lib/fieldOpsStore';
import { parseVoiceCommand } from '../lib/voiceRollParser';
import { stampProofPhoto } from '../lib/proofStamper';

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

const COPY: Record<
  FieldLang,
  {
    eyebrow: string;
    greeting: string;
    voiceHint: string;
    speak: string;
    listening: string;
    confirm: string;
    retry: string;
    sampleTranscript: string;
    helper: string;
    switchRole: string;
    commandBtn: string;
    nav: { id: string; label: string }[];
    cards: {
      crew: string;
      crewSub: string;
      materials: string;
      materialsSub: string;
      capture: string;
      captureSub: string;
      alert: string;
      alertSub: string;
    };
    rosterEyebrow: string;
    rosterTitle: string;
    payout: string;
    full: string;
    half: string;
    off: string;
    stockEyebrow: string;
    stockTitle: string;
    reqStock: string;
    inLabel: string;
    usedLabel: string;
    savedToast: string;
    photoToast: string;
    alertToast: string;
    stockToast: string;
  }
> = {
  en: {
    eyebrow: 'Field Studio · Daily Brief',
    greeting: 'Speak once. Everything updates.',
    voiceHint: 'Tap the dial and speak naturally — for example, “10 cement bags arrived”.',
    speak: 'Speak',
    listening: 'Listening carefully…',
    confirm: 'Confirm & Save',
    retry: 'Speak Again',
    sampleTranscript: '10 cement bags arrived at site',
    helper: 'Tap dial to record · English / Telugu / Hindi',
    switchRole: 'Sign Out',
    commandBtn: 'Command',
    nav: [
      { id: 'home', label: 'Studio' },
      { id: 'crew', label: 'Crew' },
      { id: 'materials', label: 'Stock' },
      { id: 'help', label: 'Help' },
    ],
    cards: {
      crew: 'Crew',
      crewSub: 'Mark attendance',
      materials: 'Materials',
      materialsSub: 'Log in & out',
      capture: 'Capture',
      captureSub: 'Site proof photo',
      alert: 'Alert',
      alertSub: 'Notify supervisor',
    },
    rosterEyebrow: 'Daily Roster',
    rosterTitle: "Today's Crew",
    payout: 'Total payout',
    full: 'Full',
    half: 'Half',
    off: 'Off',
    stockEyebrow: 'Site Inventory',
    stockTitle: 'Materials',
    reqStock: 'Request Stock',
    inLabel: 'In',
    usedLabel: 'Used',
    savedToast: 'Saved to site record',
    photoToast: 'Progress photo logged',
    alertToast: 'Priority safety alert sent',
    stockToast: 'Stock request queued for review',
  },
  te: {
    eyebrow: 'ఫీల్డ్ స్టూడియో · రోజువారీ సారాంశం',
    greeting: 'ఒకసారి చెప్పండి. అంతా అప్‌డేట్ అవుతుంది.',
    voiceHint: 'డయల్ నొక్కి సహజంగా చెప్పండి — ఉదా: “10 సిమెంట్ బస్తాలు వచ్చాయి”.',
    speak: 'మాట్లాడండి',
    listening: 'వింటున్నాను…',
    confirm: 'నిర్ధారించి సేవ్',
    retry: 'మళ్ళీ చెప్పండి',
    sampleTranscript: 'సైట్‌కి 10 సిమెంట్ బస్తాలు వచ్చాయి',
    helper: 'నొక్కి మాట్లాడండి · తెలుగు / हिन्दी / EN',
    switchRole: 'సైన్ అవుట్',
    commandBtn: 'కమాండ్',
    nav: [
      { id: 'home', label: 'స్టూడియో' },
      { id: 'crew', label: 'సిబ్బంది' },
      { id: 'materials', label: 'సామగ్రి' },
      { id: 'help', label: 'సహాయం' },
    ],
    cards: {
      crew: 'సిబ్బంది',
      crewSub: 'హాజరు నమోదు',
      materials: 'సామగ్రి',
      materialsSub: 'వచ్చినవి & వాడినవి',
      capture: 'ఫోటో',
      captureSub: 'సైట్ రుజువు',
      alert: 'హెచ్చరిక',
      alertSub: 'సమస్య తెలియజేయండి',
    },
    rosterEyebrow: 'రోజువారీ పట్టిక',
    rosterTitle: 'ఈరోజు సిబ్బంది',
    payout: 'మొత్తం జీతం',
    full: 'పూర్తి',
    half: 'సగం',
    off: 'లేరు',
    stockEyebrow: 'సైట్ నిల్వ',
    stockTitle: 'సామగ్రి',
    reqStock: 'స్టాక్ అడగండి',
    inLabel: 'వచ్చింది',
    usedLabel: 'వాడాము',
    savedToast: 'సైట్ ఖాతాలో సేవ్ అయింది',
    photoToast: 'ఫోటో నమోదు అయింది',
    alertToast: 'భద్రతా హెచ్చరిక పంపబడింది',
    stockToast: 'స్టాక్ అభ్యర్థన పంపబడింది',
  },
  hi: {
    eyebrow: 'फ़ील्ड स्टूडियो · दैनिक संक्षिप्त',
    greeting: 'एक बार बोलें। सब कुछ अपडेट।',
    voiceHint: 'डायल दबाएँ और स्वाभाविक रूप से कहें — जैसे “10 सीमेंट बैग आए”।',
    speak: 'बोलें',
    listening: 'सुन रहा हूँ…',
    confirm: 'पुष्टि करें',
    retry: 'फिर से बोलें',
    sampleTranscript: 'साइट पर 10 सीमेंट बैग आए',
    helper: 'दबाकर बोलें · हिन्दी / తెలుగు / EN',
    switchRole: 'साइन आउट',
    commandBtn: 'कमांड',
    nav: [
      { id: 'home', label: 'स्टूडियो' },
      { id: 'crew', label: 'टीम' },
      { id: 'materials', label: 'स्टॉक' },
      { id: 'help', label: 'सहायता' },
    ],
    cards: {
      crew: 'टीम',
      crewSub: 'हाज़िरी दर्ज करें',
      materials: 'सामग्री',
      materialsSub: 'आवक और उपयोग',
      capture: 'फ़ोटो',
      captureSub: 'साइट प्रमाण',
      alert: 'अलर्ट',
      alertSub: 'सुपरवाइज़र को बताएँ',
    },
    rosterEyebrow: 'दैनिक सूची',
    rosterTitle: 'आज की टीम',
    payout: 'कुल भुगतान',
    full: 'पूरा',
    half: 'आधा',
    off: 'नहीं',
    stockEyebrow: 'साइट स्टॉक',
    stockTitle: 'सामग्री',
    reqStock: 'स्टॉक मँगाएँ',
    inLabel: 'आया',
    usedLabel: 'उपयोग',
    savedToast: 'साइट रिकॉर्ड में सेव हुआ',
    photoToast: 'फ़ोटो दर्ज हो गई',
    alertToast: 'सुरक्षा अलर्ट भेजा गया',
    stockToast: 'स्टॉक अनुरोध भेजा गया',
  },
};

const getTextureClass = (category: InventoryItem['category']): string => {
  if (category === 'Steel') return 'vt-tex-steel';
  if (category === 'Aggregates') return 'vt-tex-sand';
  if (category === 'Masonry') return 'vt-tex-masonry';
  return 'vt-tex-cement';
};

const MaterialIcon: React.FC<{ category: InventoryItem['category'] }> = ({ category }) => {
  const props = { width: 20, height: 20, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 };
  if (category === 'Steel') {
    return (
      <svg {...props}>
        <line x1="4" y1="20" x2="20" y2="4" />
        <line x1="4" y1="14" x2="14" y2="4" />
        <line x1="10" y1="20" x2="20" y2="10" />
      </svg>
    );
  }
  if (category === 'Aggregates') {
    return (
      <svg {...props}>
        <path d="M3 19l6-10 4 6 3-4 5 8Z" />
      </svg>
    );
  }
  if (category === 'Masonry') {
    return (
      <svg {...props}>
        <rect x="3" y="5" width="18" height="14" rx="1" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="12" y1="5" x2="12" y2="12" />
        <line x1="8" y1="12" x2="8" y2="19" />
        <line x1="16" y1="12" x2="16" y2="19" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <rect x="5" y="4" width="14" height="16" rx="2" />
      <path d="M8 9h8M8 13h8M8 17h5" />
    </svg>
  );
};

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
  const c = COPY[lang];
  const fileInputRef = useRef<HTMLInputElement>(null);
  const ops = useFieldOps();
  const workers = ops.workers;
  const materials = ops.materials;
  const pendingCount = ops.approvals.filter((a) => a.status === 'pending').length;
  const activeSiteName = ops.siteName || project?.name || 'VT Grandeur Luxury Towers';
  const [toast, setToast] = useState<string | null>(null);
  const [stamping, setStamping] = useState(false);
  const [activeNav, setActiveNav] = useState('home');
  const defaultViewForRole = (r: UserRole): 'overview' | 'crew' | 'materials' | 'deliveries' | 'tasks' => {
    if (r === 'Supplier') return 'deliveries';
    return 'overview';
  };

  const [showSafetyModal, setShowSafetyModal] = useState(false);
  const [showCaptureModal, setShowCaptureModal] = useState(false);
  const [showWhatsApp, setShowWhatsApp] = useState(false);
  const openWhatsApp = () => {
    const msg = encodeURIComponent(`Hi VT BuildOS (${role} · ${ops.siteName})`);
    window.open(`https://wa.me/917550372193?text=${msg}`, '_blank', 'noopener,noreferrer');
  };
  const [fieldSection, setFieldSection] = useState<'overview' | 'crew' | 'materials' | 'deliveries' | 'tasks'>(() =>
    defaultViewForRole(role)
  );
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

  const handleVoiceConfirm = (transcript: string) => {
    executeParsedVoice(transcript);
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

  const handleSafetyAlert = () => {
    fieldOpsActions.submitApproval({
      kind: 'Safety',
      title: 'Priority safety hazard flagged on site',
      detail: 'One-tap alert sent from Field Studio. Follow up immediately.',
      from: `${role} · Field Studio`,
      urgent: true,
    });
    notify(c.alertToast);
    speakInLanguage(c.alertToast, lang);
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

      {/* Floating Minimal Confirmation Pill */}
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
        {/* Minimal Editorial Top Bar — zero admin dropdowns or jargon */}
        <header className="vt-surface rounded-2xl px-3.5 sm:px-6 py-3 sm:py-3.5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2.5 lg:gap-4">
          <div className="flex items-center justify-between lg:justify-start gap-3 min-w-0">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0"
                style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="sm:w-5 sm:h-5">
                  <path d="M4 20V7l8-4 8 4v13" />
                  <path d="M4 20h16" />
                  <path d="M9 20v-7h6v7" />
                  <path d="M12 3v10" />
                </svg>
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 whitespace-nowrap">
                  <span className="vt-display text-base sm:text-lg font-medium leading-none" style={{ color: 'var(--vt-ink)' }}>
                    VT BuildOS
                  </span>
                  <span className="hidden lg:inline-block h-3.5 w-px" style={{ backgroundColor: 'var(--vt-border)' }} />
                  <span className="hidden lg:inline-block text-[11px] uppercase tracking-[0.14em]" style={{ color: 'var(--vt-muted)' }}>
                    {role}
                  </span>
                </div>
                <div className="flex items-center gap-1.5 mt-1 text-[11px] sm:text-xs truncate" style={{ color: 'var(--vt-muted)' }}>
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ backgroundColor: isOnline ? 'var(--vt-ok)' : 'var(--vt-warn)' }}
                  />
                  <span className="truncate">
                    {activeSiteName}
                    {!isOnline ? ' · Offline' : ''}
                  </span>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="lg:hidden vt-tactile w-9 h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--vt-bg)',
                border: '1px solid var(--vt-border)',
                color: 'var(--vt-ink)',
              }}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
          </div>

          <div className="flex items-center gap-2 w-full lg:w-auto">
            <div
              className="grid grid-cols-3 lg:inline-flex items-stretch h-9 lg:h-10 flex-1 lg:flex-none rounded-xl p-1 text-[11px] lg:text-xs font-medium"
              style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}
              role="group"
              aria-label="Language"
            >
              {(['en', 'te', 'hi'] as FieldLang[]).map((code) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => onSelectLang(code)}
                  className="vt-tactile h-full px-2 lg:px-2.5 rounded-lg cursor-pointer flex items-center justify-center whitespace-nowrap"
                  style={
                    lang === code
                      ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                      : { color: 'var(--vt-muted)' }
                  }
                >
                  {code === 'en' ? 'EN' : code === 'te' ? 'తెలుగు' : 'हिन्दी'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle theme"
              className="hidden lg:flex vt-tactile w-10 h-10 rounded-xl items-center justify-center cursor-pointer shrink-0"
              style={{
                backgroundColor: 'var(--vt-bg)',
                border: '1px solid var(--vt-border)',
                color: 'var(--vt-ink)',
              }}
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>

            <button
              type="button"
              onClick={openWhatsApp}
              className="vt-tactile h-9 lg:h-10 px-2.5 lg:px-3.5 rounded-xl text-[11px] lg:text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
              style={{
                backgroundColor: 'var(--vt-bg)',
                border: '1px solid var(--vt-border)',
                color: 'var(--vt-ink)',
              }}
            >
              WhatsApp
            </button>

            {!siteGateLocked && (
              <>
                <button
                  type="button"
                  onClick={() => { void signOutAll(); onSwitchRole(); }}
                  className="vt-tactile h-9 lg:h-10 px-2.5 lg:px-3.5 rounded-xl text-[11px] lg:text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--vt-bg)',
                    border: '1px solid var(--vt-border)',
                    color: 'var(--vt-ink)',
                  }}
                >
                  <span className="sm:hidden">Sign Out</span>
                  <span className="hidden sm:inline">{c.switchRole}</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="vt-tactile min-h-[40px] px-3.5 rounded-xl text-xs font-semibold cursor-pointer hidden sm:inline-flex items-center gap-2 whitespace-nowrap shrink-0"
                  style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
                >
                  <span>{c.commandBtn}</span>
                  {pendingCount > 0 && (
                    <span
                      className="vt-num px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none"
                      style={{ backgroundColor: 'var(--vt-danger)', color: '#ffffff' }}
                    >
                      {pendingCount}
                    </span>
                  )}
                </button>
              </>
            )}
          </div>
        </header>

        {/* Role-Focused Section Switcher — single swipeable row on mobile */}
        <div className="relative sm:inline-block w-full sm:w-auto">
          <div
            className="flex sm:inline-flex flex-nowrap overflow-x-auto no-scrollbar rounded-xl p-1 pr-6 sm:pr-1 text-xs font-semibold w-full sm:w-auto gap-0.5"
            style={{
              backgroundColor: theme === 'dark' ? 'rgba(14, 14, 12, 0.92)' : 'rgba(244, 241, 236, 0.94)',
              backdropFilter: 'blur(20px)',
              border: '1px solid var(--vt-border-strong)',
            }}
            role="tablist"
            aria-label="Field Studio sections"
          >
            {(
              [
                { id: 'overview', en: 'Overview', te: 'సారాంశం', hi: 'सारांश' },
                { id: 'crew', en: 'Crew', te: 'సిబ్బంది', hi: 'टीम' },
                { id: 'materials', en: 'Materials', te: 'సామగ్రి', hi: 'सामग्री' },
                { id: 'deliveries', en: 'Deliveries', te: 'డెలివరీలు', hi: 'डिलीवरी' },
                { id: 'tasks', en: 'My Work', te: 'నా పనులు', hi: 'मेरे काम' },
              ] as const
            ).map((tab) => {
              const active = fieldSection === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setFieldSection(tab.id)}
                  className="vt-tactile px-2.5 sm:px-4 py-2 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  style={
                    active
                      ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                      : { color: 'var(--vt-muted)' }
                  }
                >
                  {tab[lang]}
                </button>
              );
            })}
          </div>
          <div
            aria-hidden="true"
            className="sm:hidden pointer-events-none absolute right-px top-1 bottom-1 w-7 rounded-r-xl"
            style={{
              background:
                theme === 'dark'
                  ? 'linear-gradient(to right, rgba(14, 14, 12, 0), rgba(14, 14, 12, 0.94))'
                  : 'linear-gradient(to right, rgba(244, 241, 236, 0), rgba(244, 241, 236, 0.96))',
            }}
          />
        </div>

        {/* Editorial Voice Hero */}
        {fieldSection === 'overview' && (
        <section className="vt-surface rounded-2xl sm:rounded-3xl p-4 sm:p-7 grid grid-cols-1 md:grid-cols-12 gap-4 md:gap-6 items-center relative overflow-hidden">
          <div className="hidden sm:block absolute top-4 left-4 w-3 h-3 border-t border-l opacity-30" style={{ borderColor: 'var(--vt-muted)' }} />
          <div className="hidden sm:block absolute top-4 right-4 w-3 h-3 border-t border-r opacity-30" style={{ borderColor: 'var(--vt-muted)' }} />
          <div className="hidden sm:block absolute bottom-4 left-4 w-3 h-3 border-b border-l opacity-30" style={{ borderColor: 'var(--vt-muted)' }} />
          <div className="hidden sm:block absolute bottom-4 right-4 w-3 h-3 border-b border-r opacity-30" style={{ borderColor: 'var(--vt-muted)' }} />

          <div className="md:col-span-7 space-y-2.5 sm:space-y-5">
            <div className="flex items-center gap-3">
              <span className="vt-eyebrow text-[10px] sm:text-[11px]">
                {c.eyebrow}
              </span>
              <span className="h-px w-10 sm:w-12" style={{ backgroundColor: 'var(--vt-brass)', opacity: 0.55 }} />
            </div>

            <div className="flex items-start justify-between gap-3 sm:gap-4">
              <h1 className="vt-display text-[1.55rem] sm:text-4xl font-normal leading-[1.08] text-balance" style={{ color: 'var(--vt-ink)' }}>
                {c.greeting}
              </h1>
              <button
                type="button"
                onClick={() => speakInLanguage(c.greeting, lang)}
                aria-label="Read aloud"
                className="vt-tactile shrink-0 w-10 h-10 sm:w-12 sm:h-12 rounded-full flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: 'var(--vt-bg)',
                  border: '1px solid var(--vt-border)',
                  color: 'var(--vt-ink)',
                }}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="sm:w-[18px] sm:h-[18px]">
                  <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                  <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                  <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                </svg>
              </button>
            </div>

            <p className="text-[13px] sm:text-base max-w-md leading-relaxed text-pretty" style={{ color: 'var(--vt-muted)' }}>
              {c.voiceHint}
            </p>

            {/* Quick 1-Tap Smart Voice Roll Examples — single swipeable row on phone */}
            <div className="flex flex-nowrap sm:flex-wrap overflow-x-auto no-scrollbar gap-2 pt-0.5 sm:pt-1 -mx-1 px-1">
              {[
                'All came except Raju half day',
                '10 cement bags came',
                'Loose wire danger 2nd floor',
              ].map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => executeParsedVoice(phrase)}
                  className="vt-tactile px-3 py-1.5 rounded-full text-[11px] sm:text-xs font-medium cursor-pointer whitespace-nowrap shrink-0"
                  style={{
                    backgroundColor: 'var(--vt-bg)',
                    border: '1px solid var(--vt-border)',
                    color: 'var(--vt-ink)',
                  }}
                >
                  “{phrase}”
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-5 vt-spotlight rounded-full p-1 sm:p-2">
            <VoiceAperture
              lang={lang}
              label={c.speak}
              listeningText={c.listening}
              confirmText={c.confirm}
              retryText={c.retry}
              sampleTranscript={c.sampleTranscript}
              helperText={c.helper}
              previewIntent={(tr) => parseVoiceCommand(tr, workers, materials).summary}
              onConfirm={handleVoiceConfirm}
            />
          </div>
        </section>
        )}

        {/* Four Architectural Quick-Action Pillars — interactive 3D tilt + spotlight */}
        <section className="grid grid-cols-2 md:grid-cols-4 gap-2.5 sm:gap-3">
          <InteractiveCard
            onClick={() => setFieldSection('crew')}
            className="rounded-2xl p-4 min-h-[104px] sm:min-h-[114px] text-left"
          >
            <div className="flex items-center justify-between w-full">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="transition-colors duration-300 group-hover:text-[var(--vt-brass)]">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
              <span className="vt-num text-xs" style={{ color: 'var(--vt-muted)' }}>
                {String(presentCount).padStart(2, '0')} / {String(workers.length).padStart(2, '0')}
              </span>
            </div>
            <div>
              <div className="vt-display text-xl font-medium" style={{ color: 'var(--vt-ink)' }}>
                {c.cards.crew}
              </div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--vt-muted)' }}>
                {c.cards.crewSub}
              </div>
            </div>
          </InteractiveCard>

          <InteractiveCard
            onClick={() => setFieldSection('materials')}
            className="rounded-2xl p-4 min-h-[104px] sm:min-h-[114px] text-left"
          >
            <div className="flex items-center justify-between w-full">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="transition-colors duration-300 group-hover:text-[var(--vt-brass)]">
                <path d="m12 2 9 5-9 5-9-5 9-5z" />
                <path d="m3 12 9 5 9-5" />
                <path d="m3 17 9 5 9-5" />
              </svg>
              <span className="vt-num text-xs" style={{ color: 'var(--vt-muted)' }}>
                {cementStock} {lang === 'te' ? 'బస్తాలు' : lang === 'hi' ? 'बैग' : 'bags'}
              </span>
            </div>
            <div>
              <div className="vt-display text-xl font-medium" style={{ color: 'var(--vt-ink)' }}>
                {c.cards.materials}
              </div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--vt-muted)' }}>
                {c.cards.materialsSub}
              </div>
            </div>
          </InteractiveCard>

          <InteractiveCard
            onClick={() => setShowCaptureModal(true)}
            className="rounded-2xl p-4 min-h-[104px] sm:min-h-[114px] text-left"
          >
            <div className="flex items-center justify-between w-full">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="transition-colors duration-300 group-hover:text-[var(--vt-brass)]">
                <path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z" />
                <circle cx="12" cy="13" r="3" />
              </svg>
              <span className="vt-num text-xs" style={{ color: 'var(--vt-muted)' }}>
                {stamping ? 'Stamping…' : ops.photoCount > 0 ? `${ops.photoCount}` : lang === 'te' ? '1 ట్యాప్' : lang === 'hi' ? '1 टैप' : 'GPS Proof'}
              </span>
            </div>
            <div>
              <div className="vt-display text-xl font-medium" style={{ color: 'var(--vt-ink)' }}>
                {c.cards.capture}
              </div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--vt-muted)' }}>
                {c.cards.captureSub}
              </div>
            </div>
          </InteractiveCard>

          <InteractiveCard
            onClick={() => setShowSafetyModal(true)}
            className="rounded-2xl p-4 min-h-[104px] sm:min-h-[114px] text-left"
            style={{ borderColor: 'var(--vt-danger)' }}
            accentBorder="var(--vt-danger)"
          >
            <div className="flex items-center justify-between w-full">
              <svg
                width="22"
                height="22"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                style={{ color: 'var(--vt-danger)' }}
              >
                <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
                <path d="M12 9v4M12 17h.01" />
              </svg>
              <span className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: 'var(--vt-danger)' }} />
            </div>
            <div>
              <div className="vt-display text-xl font-medium" style={{ color: 'var(--vt-danger)' }}>
                {c.cards.alert}
              </div>
              <div className="text-xs mt-0.5" style={{ color: 'var(--vt-muted)' }}>
                {c.cards.alertSub}
              </div>
            </div>
          </InteractiveCard>
        </section>

        {/* Daily Crew & Textured Material Steppers */}
        {(fieldSection === 'overview' || fieldSection === 'crew' || fieldSection === 'materials') && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-5">
          {(fieldSection === 'overview' || fieldSection === 'crew') && (
          <section id="vt-section-crew" className={`${fieldSection === 'crew' ? 'lg:col-span-12' : 'lg:col-span-6'} vt-surface rounded-3xl p-6 space-y-5`}>
            <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--vt-border)' }}>
              <div>
                <div className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
                  {c.rosterEyebrow}
                </div>
                <h2 className="vt-display text-2xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
                  {c.rosterTitle}
                </h2>
                <button
                  type="button"
                  onClick={handleSameAsYesterday}
                  className="vt-tactile mt-2.5 min-h-[36px] px-3 rounded-lg text-[11px] font-semibold uppercase tracking-[0.1em] cursor-pointer"
                  style={{
                    backgroundColor: 'var(--vt-bg)',
                    border: '1px solid var(--vt-border)',
                    color: 'var(--vt-ink)',
                  }}
                >
                  ↺ Same as Yesterday
                </button>
              </div>
              <div className="text-right">
                <div className="text-xs" style={{ color: 'var(--vt-muted)' }}>
                  {c.payout}
                </div>
                <div className="vt-num text-2xl font-semibold" style={{ color: 'var(--vt-ink)' }}>
                  ₹{totalPayout.toLocaleString('en-IN')}
                </div>
              </div>
            </div>

            <div className="space-y-3">
              {workers.map((w) => {
                const initials = w.name
                  .split(' ')
                  .map((p) => p[0])
                  .join('')
                  .slice(0, 2);
                const opts: { id: 'P' | 'H' | 'A'; label: string; bg: string }[] = [
                  { id: 'P', label: c.full, bg: 'var(--vt-accent)' },
                  { id: 'H', label: c.half, bg: 'var(--vt-warn)' },
                  { id: 'A', label: c.off, bg: 'var(--vt-danger)' },
                ];

                return (
                  <div
                    key={w.id}
                    className="rounded-2xl p-4 space-y-3.5"
                    style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-full vt-display text-sm flex items-center justify-center shrink-0"
                          style={{
          backgroundColor: theme === 'dark' ? 'rgba(14, 14, 12, 0.92)' : 'rgba(244, 241, 236, 0.94)',
          backdropFilter: 'blur(20px)',
          border: '1px solid var(--vt-border-strong)',
        }}
                        >
                          {initials}
                        </div>
                        <div className="min-w-0">
                          <div className="font-semibold text-sm truncate" style={{ color: 'var(--vt-ink)' }}>
                            {w.name}
                          </div>
                          <div className="text-xs" style={{ color: 'var(--vt-muted)' }}>
                            {w.role} · <span className="vt-num">₹{w.dailyWage}</span>
                          </div>
                        </div>
                      </div>
                      <div className="vt-num text-base font-semibold" style={{ color: 'var(--vt-ink)' }}>
                        ₹{w.toPayToday}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2">
                      {opts.map((opt) => {
                        const active = w.status === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setWorkerStatus(w.id, opt.id)}
                            className="vt-tactile min-h-[48px] rounded-xl text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5 border"
                            style={
                              active
                                ? {
                                    backgroundColor: opt.bg,
                                    color: opt.id === 'P' ? 'var(--vt-accent-ink)' : '#ffffff',
                                    borderColor: 'transparent',
                                  }
                                : {
                                    backgroundColor: 'var(--vt-surface)',
                                    color: 'var(--vt-muted)',
                                    borderColor: 'var(--vt-border)',
                                  }
                            }
                          >
                            {opt.id === 'P' && (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                                <polyline points="20 6 9 17 4 12" />
                              </svg>
                            )}
                            {opt.id === 'H' && (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                                <circle cx="12" cy="12" r="9" />
                                <path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none" />
                              </svg>
                            )}
                            {opt.id === 'A' && (
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                <path d="M18 6 6 18M6 6l12 12" />
                              </svg>
                            )}
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          )}

          {(fieldSection === 'overview' || fieldSection === 'materials') && (
          <section id="vt-section-materials" className={`${fieldSection === 'materials' ? 'lg:col-span-12' : 'lg:col-span-6'} vt-surface rounded-3xl p-6 space-y-5`}>
            <div className="flex items-end justify-between border-b pb-4" style={{ borderColor: 'var(--vt-border)' }}>
              <div>
                <div className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
                  {c.stockEyebrow}
                </div>
                <h2 className="vt-display text-2xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
                  {c.stockTitle}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleRequestStock}
                className="vt-tactile min-h-[44px] px-4 rounded-xl text-xs font-semibold tracking-wide cursor-pointer flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
              >
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                <span>{c.reqStock}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {materials.map((m) => {
                const shortName =
                  m.category === 'Cement'
                    ? 'Cement'
                    : m.category === 'Steel'
                    ? m.name.includes('12mm')
                      ? 'Steel 12mm'
                      : 'Steel 16mm'
                    : m.category === 'Aggregates'
                    ? 'River Sand'
                    : m.category === 'Masonry'
                    ? 'Red Bricks'
                    : m.name;
                const shortUnit =
                  m.category === 'Cement'
                    ? 'bags'
                    : m.category === 'Steel'
                    ? 'MT'
                    : m.category === 'Aggregates'
                    ? 'loads'
                    : m.category === 'Masonry'
                    ? 'pcs'
                    : m.unit.split(' ')[0];
                const step = m.category === 'Cement' ? 10 : m.category === 'Masonry' ? 500 : 1;

                return (
                  <div
                    key={m.id}
                    className={`rounded-2xl p-4 flex flex-col justify-between gap-4 min-h-[154px] ${getTextureClass(m.category)}`}
                    style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-semibold text-sm" style={{ color: 'var(--vt-ink)' }}>
                          {shortName}
                        </div>
                        <div className="vt-num text-2xl font-semibold mt-1" style={{ color: 'var(--vt-ink)' }}>
                          {m.closingStock.toLocaleString('en-IN')}{' '}
                          <span className="text-xs font-sans font-normal" style={{ color: 'var(--vt-muted)' }}>
                            {shortUnit}
                          </span>
                        </div>
                      </div>
                      <div
                        className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                        style={{
          backgroundColor: theme === 'dark' ? 'rgba(14, 14, 12, 0.92)' : 'rgba(244, 241, 236, 0.94)',
          backdropFilter: 'blur(20px)',
          border: '1px solid var(--vt-border-strong)',
        }}
                      >
                        <MaterialIcon category={m.category} />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => stepMaterial(m.id, -step)}
                        className="vt-tactile min-h-[48px] rounded-xl text-xs font-semibold cursor-pointer"
                        style={{
                          backgroundColor: 'var(--vt-surface)',
                          color: 'var(--vt-ink)',
                          border: '1px solid var(--vt-border)',
                        }}
                      >
                        − {c.usedLabel}
                      </button>
                      <button
                        type="button"
                        onClick={() => stepMaterial(m.id, step)}
                        className="vt-tactile min-h-[48px] rounded-xl text-xs font-semibold cursor-pointer"
                        style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
                      >
                        + {c.inLabel}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          )}
        </div>
        )}

        {/* Delivery Check-In (Issue #15) */}
        {(fieldSection === 'overview' || fieldSection === 'materials' || fieldSection === 'deliveries') && (
          <DeliveryCheckInPanel lang={lang} actor={`${role}`} onNotify={notify} />
        )}

        {/* My Work Today Daily Checklist (Issue #14) */}
        {(fieldSection === 'overview' || fieldSection === 'tasks') && (
          <MyWorkTodayView lang={lang} actor={`${role}`} onNotify={notify} />
        )}

        {/* Quiet Help Strip */}
        <footer
          id="vt-section-help"
          className="vt-surface rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 text-xs"
        >
          <span style={{ color: 'var(--vt-muted)' }}>
            {lang === 'te'
              ? 'సహాయం కావాలా? ఏదైనా సమస్య ఉంటే అలర్ట్ బటన్ నొక్కండి లేదా అడ్మిన్‌ని సంప్రదించండి.'
              : lang === 'hi'
              ? 'मदद चाहिए? किसी भी समस्या पर अलर्ट दबाएँ या एडमिन से संपर्क करें।'
              : 'Need assistance? Tap Alert above or switch back to pick another workspace.'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={openWhatsApp}
              className="vt-tactile min-h-[40px] px-3.5 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap"
              style={{
                backgroundColor: 'var(--vt-bg)',
                border: '1px solid var(--vt-border)',
                color: 'var(--vt-ink)',
              }}
            >
              WhatsApp
            </button>

            {!siteGateLocked && (
              <>
                <button
                  type="button"
                  onClick={() => { void signOutAll(); onSwitchRole(); }}
                  className="vt-tactile min-h-[40px] px-4 rounded-xl font-medium cursor-pointer"
                  style={{ border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }}
                >
                  {c.switchRole}
                </button>
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="vt-tactile min-h-[40px] px-4 rounded-xl font-semibold cursor-pointer sm:hidden"
                  style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
                >
                  {c.commandBtn}
                </button>
              </>
            )}
          </div>
        </footer>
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

      {/* Thumb-Friendly Mobile Bottom Navigation Bar */}
      <nav
        className="sm:hidden fixed bottom-3 left-3 right-3 z-40 rounded-2xl px-2 py-2 grid grid-cols-4 gap-1 shadow-2xl"
        style={{
          backgroundColor: theme === 'dark' ? 'rgba(14, 14, 12, 0.92)' : 'rgba(244, 241, 236, 0.94)',
          backdropFilter: 'blur(20px)',
          border: '1px solid var(--vt-border-strong)',
        }}
        aria-label="Field navigation"
      >
        {c.nav.map((item) => {
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToSection(item.id)}
              className="vt-tactile min-h-[48px] rounded-xl text-[11px] font-semibold flex flex-col items-center justify-center gap-0.5 cursor-pointer"
              style={
                active
                  ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                  : { color: 'var(--vt-muted)' }
              }
            >
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
};
