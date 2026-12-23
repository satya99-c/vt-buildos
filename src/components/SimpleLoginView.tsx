import React, { useState } from 'react';
import { Sun, Moon, CalendarCheck, Lock, LogIn } from 'lucide-react';
import { UserRole } from '../types';
import { FieldLang, speakInLanguage } from './VoiceAperture';
import { InteractiveCard } from './InteractiveCard';
import { useFieldOps, getSiteMilestoneStats } from '../lib/fieldOpsStore';
import { useAuthStatus } from '../lib/authService';
import { BookDemoModal } from './BookDemoModal';
import { UserLoginModal } from './UserLoginModal';

interface SimpleLoginViewProps {
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  lang: FieldLang;
  onSelectLang: (lang: FieldLang) => void;
  onPickRole: (role: UserRole, shell: 'user' | 'admin') => void;
  onQuickJump?: (
    role: UserRole,
    shell: 'user' | 'admin',
    action: 'overview' | 'crew' | 'materials' | 'deliveries' | 'safety'
  ) => void;
}

const COPY: Record<
  FieldLang,
  {
    eyebrow: string;
    heading: string;
    sub: string;
    adminLink: string;
    roles: {
      role: UserRole;
      shell: 'user' | 'admin';
      title: string;
      desc: string;
      tag: string;
      icon: string;
    }[];
  }
> = {
  en: {
    eyebrow: 'VT Developers · Atelier Edition',
    heading: 'Select your workspace.',
    sub: 'A calm, voice-first field studio for teams on site — and a complete executive command suite for leadership.',
    adminLink: 'Enter Command Suite (Owner / Admin)',
    roles: [
      {
        role: 'Supervisor',
        shell: 'user',
        title: 'Site Supervisor',
        desc: 'Attendance, voice updates & proof photos',
        tag: '01 · Field',
        icon: 'crew',
      },
      {
        role: 'Storekeeper',
        shell: 'user',
        title: 'Storekeeper',
        desc: 'Log cement, steel, sand & bricks fast',
        tag: '02 · Stock',
        icon: 'stock',
      },
      {
        role: 'Customer',
        shell: 'user',
        title: 'Homeowner',
        desc: 'Build progress, photos & milestones',
        tag: '03 · Client',
        icon: 'home',
      },
      {
        role: 'Supplier',
        shell: 'user',
        title: 'Supplier',
        desc: 'Confirm deliveries & attach bills',
        tag: '04 · Supply',
        icon: 'truck',
      },
    ],
  },
  te: {
    eyebrow: 'VT డెవలపర్స్ · అటెలియర్ ఎడిషన్',
    heading: 'మీ వర్క్‌స్పేస్ ఎంచుకోండి.',
    sub: 'సైట్‌లో పనిచేసే వారి కోసం సులభమైన వాయిస్ స్టూడియో — నాయకత్వం కోసం పూర్తి కమాండ్ సూట్.',
    adminLink: 'అడ్మిన్ కమాండ్ సూట్ తెరవండి (ఓనర్ / అడ్మిన్)',
    roles: [
      {
        role: 'Supervisor',
        shell: 'user',
        title: 'సైట్ సూపర్‌వైజర్',
        desc: 'హాజరు, వాయిస్ అప్‌డేట్, సైట్ ఫోటోలు',
        tag: '01 · సైట్',
        icon: 'crew',
      },
      {
        role: 'Storekeeper',
        shell: 'user',
        title: 'స్టోర్ కీపర్',
        desc: 'సిమెంట్, స్టీల్, ఇసుక, ఇటుకలు నమోదు',
        tag: '02 · స్టాక్',
        icon: 'stock',
      },
      {
        role: 'Customer',
        shell: 'user',
        title: 'ఇంటి యజమాని',
        desc: 'పని పురోగతి, ఫోటోలు, చెల్లింపులు చూడండి',
        tag: '03 · క్లయింట్',
        icon: 'home',
      },
      {
        role: 'Supplier',
        shell: 'user',
        title: 'సప్లయర్',
        desc: 'డెలివరీ నిర్ధారించి బిల్లు ఫోటో పంపండి',
        tag: '04 · సప్లై',
        icon: 'truck',
      },
    ],
  },
  hi: {
    eyebrow: 'VT डेवलपर्स · एटेलियर एडिशन',
    heading: 'अपना कार्यक्षेत्र चुनें।',
    sub: 'साइट टीमों के लिए शांत, वॉइस-फ़र्स्ट फ़ील्ड स्टूडियो — और नेतृत्व के लिए पूरा कमांड सूट।',
    adminLink: 'कमांड सूट खोलें (ओनर / एडमिन)',
    roles: [
      {
        role: 'Supervisor',
        shell: 'user',
        title: 'साइट सुपरवाइज़र',
        desc: 'हाज़िरी, वॉइस अपडेट और साइट फ़ोटो',
        tag: '01 · फ़ील्ड',
        icon: 'crew',
      },
      {
        role: 'Storekeeper',
        shell: 'user',
        title: 'स्टोरकीपर',
        desc: 'सीमेंट, स्टील, रेत और ईंटें दर्ज करें',
        tag: '02 · स्टॉक',
        icon: 'stock',
      },
      {
        role: 'Customer',
        shell: 'user',
        title: 'ग्राहक / मालिक',
        desc: 'काम की प्रगति, फ़ोटो और भुगतान देखें',
        tag: '03 · क्लाइंट',
        icon: 'home',
      },
      {
        role: 'Supplier',
        shell: 'user',
        title: 'सप्लायर',
        desc: 'डिलीवरी पुष्टि और बिल फ़ोटो भेजें',
        tag: '04 · सप्लाई',
        icon: 'truck',
      },
    ],
  },
};

const RoleIcon: React.FC<{ name: string }> = ({ name }) => {
  const props = {
    width: 24,
    height: 24,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.5,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
  };
  if (name === 'crew') {
    return (
      <svg {...props}>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }
  if (name === 'stock') {
    return (
      <svg {...props}>
        <path d="m12 2 9 5-9 5-9-5 9-5z" />
        <path d="m3 12 9 5 9-5" />
        <path d="m3 17 9 5 9-5" />
      </svg>
    );
  }
  if (name === 'home') {
    return (
      <svg {...props}>
        <path d="M3 10.5 12 3l9 7.5" />
        <path d="M5 9.5V20h14V9.5" />
        <path d="M9.5 20v-6h5v6" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <rect x="2" y="6" width="13" height="10" rx="1" />
      <path d="M15 9h4l3 3v4h-7Z" />
      <circle cx="6.5" cy="18" r="2" />
      <circle cx="18.5" cy="18" r="2" />
    </svg>
  );
};

export const SimpleLoginView: React.FC<SimpleLoginViewProps> = ({
  theme,
  onToggleTheme,
  lang,
  onSelectLang,
  onPickRole,
  onQuickJump,
}) => {
  const c = COPY[lang];
  const ops = useFieldOps();
  const auth = useAuthStatus();
  const privateGateActive = auth.privateMode && !auth.approvedUser;
  const [hoveredRole, setHoveredRole] = useState<string | null>(null);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [loginMode, setLoginMode] = useState<'signin' | 'request'>('signin');
  const [loginRole, setLoginRole] = useState<UserRole>('Supervisor');

  const presentCrew = ops.workers.filter((w) => w.status !== 'A').length;
  const totalCrew = ops.workers.length;
  const crewPct = totalCrew > 0 ? Math.round((presentCrew / totalCrew) * 100) : 0;
  const cementBags = ops.materials[0]?.closingStock ?? 0;
  const isLowCement = cementBags < 50;
  const pendingItems = ops.approvals.filter((a) => a.status === 'pending');
  const pendingApprovals = pendingItems.length;
  const urgentItems = pendingItems.filter((a) => a.urgent);
  const topUrgent = urgentItems[0];
  const pendingDeliveries = pendingItems.filter((a) => a.kind === 'Delivery').length;
  const milestoneStats = getSiteMilestoneStats(ops.milestones, ops.siteName);
  const doneTasks = ops.tasks.filter((t) => t.done).length;
  const taskPct = milestoneStats.total > 0
    ? milestoneStats.pct
    : ops.tasks.length > 0
    ? Math.round((doneTasks / ops.tasks.length) * 100)
    : 0;
  const latestLogs = ops.auditLog.slice(0, 2);

  const timeAgo = (iso: string) => {
    const mins = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60000));
    if (mins < 60) return `${mins}m`;
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return `${hrs}h`;
    return `${Math.round(hrs / 24)}d`;
  };

  const spokeSummary =
    lang === 'te'
      ? `${ops.siteName}. ${presentCrew} మంది పనిలో ఉన్నారు. ${cementBags} సిమెంట్ బస్తాలు. ${pendingDeliveries} డెలివరీలు పెండింగ్‌లో ఉన్నాయి.`
      : lang === 'hi'
      ? `${ops.siteName}. ${presentCrew} मज़दूर साइट पर हैं। ${cementBags} सीमेंट बैग हैं। ${pendingDeliveries} डिलीवरी बाकी हैं।`
      : `${ops.siteName}. ${presentCrew} of ${totalCrew} crew on site. ${cementBags} cement bags in stock. ${pendingDeliveries} deliveries waiting. Tap any action or role to begin.`;

  const jump = (
    role: UserRole,
    shell: 'user' | 'admin',
    action: 'overview' | 'crew' | 'materials' | 'deliveries' | 'safety'
  ) => {
    if (onQuickJump) onQuickJump(role, shell, action);
    else onPickRole(role, shell);
  };

  const quickActions: {
    id: 'overview' | 'crew' | 'deliveries' | 'safety';
    label: string;
    role: UserRole;
    shell: 'user' | 'admin';
    danger?: boolean;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'overview',
      label: lang === 'te' ? 'వాయిస్' : lang === 'hi' ? 'वॉइस' : 'Voice Log',
      role: 'Supervisor',
      shell: 'user',
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
          <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
          <line x1="12" x2="12" y1="19" y2="22" />
        </svg>
      ),
    },
    {
      id: 'crew',
      label: lang === 'te' ? 'హాజరు' : lang === 'hi' ? 'हाज़िरी' : 'Attendance',
      role: 'Supervisor',
      shell: 'user',
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <polyline points="9 11 12 14 22 4" />
          <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
        </svg>
      ),
    },
    {
      id: 'deliveries',
      label: lang === 'te' ? 'డెలివరీ' : lang === 'hi' ? 'डिलीवरी' : 'Deliveries',
      role: 'Supplier',
      shell: 'user',
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
          <rect x="2" y="7" width="13" height="9" rx="1" />
          <path d="M15 10h4l3 3v3h-7Z" />
          <circle cx="6.5" cy="18" r="2" />
          <circle cx="18.5" cy="18" r="2" />
        </svg>
      ),
    },
    {
      id: 'safety',
      label: lang === 'te' ? 'హెచ్చరిక' : lang === 'hi' ? 'अलर्ट' : 'Safety Flag',
      role: 'Supervisor',
      shell: 'user',
      danger: true,
      icon: (
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
          <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" />
          <path d="M12 9v4M12 17h.01" />
        </svg>
      ),
    },
  ];

  const supervisor = c.roles[0];
  const storekeeper = c.roles[1];
  const homeowner = c.roles[2];
  const supplier = c.roles[3];

  const previewMap: Record<FieldLang, Record<string, string>> = {
    en: {
      Supervisor: 'Roster · Voice log · GPS photos · Safety · Tasks',
      Storekeeper: 'Cement & steel · In/Out taps · Low-stock alerts',
      Customer: 'Live stage · Verified photos · Milestone payments',
      Supplier: 'Truck check-in · Bill photo · Delivery confirmation',
    },
    te: {
      Supervisor: 'హాజరు · వాయిస్ లాగ్ · GPS ఫోటోలు · భద్రత · పనులు',
      Storekeeper: 'సిమెంట్ & స్టీల్ · ఇన్/అవుట్ ట్యాప్‌లు · లో-స్టాక్ అలర్ట్స్',
      Customer: 'లైవ్ దశ · ధృవీకరించిన ఫోటోలు · మైల్‌స్టోన్ చెల్లింపులు',
      Supplier: 'ట్రక్ చెక్-ఇన్ · బిల్లు ఫోటో · డెలివరీ నిర్ధారణ',
    },
    hi: {
      Supervisor: 'हाज़िरी · वॉइस लॉग · GPS फ़ोटो · सुरक्षा · काम',
      Storekeeper: 'सीमेंट व स्टील · इन/आउट टैप · लो-स्टॉक अलर्ट',
      Customer: 'लाइव चरण · सत्यापित फ़ोटो · माइलस्टोन भुगतान',
      Supplier: 'ट्रक चेक-इन · बिल फ़ोटो · डिलीवरी पुष्टि',
    },
  };

  const ui = {
    en: {
      crew: 'crew',
      open: 'open',
      live: 'live',
      bags: 'bags',
      low: 'LOW',
      due: 'due',
      gateOpen: 'Gate open',
      proofPhotos: 'proof photos',
      supplierHint: 'Tap to check in truck & attach gate bill',
      idleHint: 'Hover or tap any workspace — live site data updates in real time.',
    },
    te: {
      crew: 'సిబ్బంది',
      open: 'పెండింగ్',
      live: 'లైవ్',
      bags: 'బస్తాలు',
      low: 'తక్కువ',
      due: 'బాకీ',
      gateOpen: 'గేట్ ఓపెన్',
      proofPhotos: 'రుజువు ఫోటోలు',
      supplierHint: 'ట్రక్ చెక్-ఇన్ & గేట్ బిల్లు జతచేయడానికి నొక్కండి',
      idleHint: 'ఏదైనా వర్క్‌స్పేస్‌పై నొక్కండి — లైవ్ సైట్ డేటా వెంటనే అప్‌డేట్ అవుతుంది.',
    },
    hi: {
      crew: 'कर्मचारी',
      open: 'बाकी',
      live: 'लाइव',
      bags: 'बैग',
      low: 'कम',
      due: 'बाकी',
      gateOpen: 'गेट खुला',
      proofPhotos: 'प्रूफ़ फ़ोटो',
      supplierHint: 'ट्रक चेक-इन और गेट बिल जोड़ने के लिए टैप करें',
      idleHint: 'किसी भी कार्यक्षेत्र पर टैप करें — लाइव साइट डेटा तुरंत अपडेट होता है।',
    },
  }[lang];

  return (
    <div className="min-h-screen vt-arch-grid flex flex-col">
      {/* Minimal Editorial Header — single crisp row on both phone and desktop */}
      <header className="max-w-4xl w-full mx-auto px-5 sm:px-6 pt-5 pb-2 sm:py-6 flex items-center justify-between gap-2 vt-stagger" style={{ animationDelay: '40ms' }}>
        <div className="flex items-center gap-2.5 min-w-0">
          <div
            className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="sm:w-[18px] sm:h-[18px]">
              <path d="M4 20V7l8-4 8 4v13" />
              <path d="M4 20h16" />
              <path d="M9 20v-7h6v7" />
              <path d="M12 3v10" />
            </svg>
          </div>
          <div className="min-w-0">
            <div className="vt-display text-[15px] sm:text-base font-medium leading-none truncate" style={{ color: 'var(--vt-ink)' }}>
              VT BuildOS
            </div>
            <div
              className="hidden sm:block text-[10px] uppercase tracking-[0.16em] mt-1"
              style={{ color: 'var(--vt-muted)' }}
            >
              Construction OS
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Sign In Button */}
          <button
            type="button"
            onClick={() => {
              setLoginRole('Supervisor');
              setLoginMode('signin');
              setShowLoginModal(true);
            }}
            aria-label="Sign In"
            className="vt-tactile inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl text-[11px] font-semibold cursor-pointer whitespace-nowrap"
            style={{
              backgroundColor: 'var(--vt-accent)',
              color: 'var(--vt-accent-ink)',
            }}
          >
            <LogIn className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden sm:inline">Sign In</span>
          </button>

          {/* Book a Demo Button (compact icon on phone, labeled pill on desktop) */}
          <button
            type="button"
            onClick={() => setShowDemoModal(true)}
            aria-label={lang === 'te' ? 'డెమో బుక్ చేయండి' : lang === 'hi' ? 'डेमो बुक करें' : 'Book a Demo'}
            className="vt-tactile inline-flex items-center justify-center gap-1.5 h-8 sm:h-9 px-2.5 sm:px-3 rounded-xl text-[11px] font-semibold cursor-pointer border whitespace-nowrap"
            style={{
              backgroundColor: 'var(--vt-surface)',
              borderColor: 'var(--vt-border-strong)',
              color: 'var(--vt-ink)',
            }}
          >
            <CalendarCheck className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--vt-brass)' }} />
            <span className="hidden sm:inline">
              {lang === 'te' ? 'డెమో బుక్ చేయండి' : lang === 'hi' ? 'डेमो बुक करें' : 'Book a Demo'}
            </span>
          </button>

          {/* Language Picker */}
          <div
            className="inline-flex items-stretch h-8 sm:h-9 rounded-xl p-0.5 sm:p-1 text-[10px] sm:text-[11px] font-medium"
            style={{ backgroundColor: 'var(--vt-surface)', border: '1px solid var(--vt-border)' }}
            role="group"
            aria-label="Language"
          >
            {(['en', 'te', 'hi'] as FieldLang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => onSelectLang(code)}
                className="vt-tactile h-full px-2 sm:px-2.5 rounded-lg cursor-pointer flex items-center justify-center"
                style={
                  lang === code
                    ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                    : { color: 'var(--vt-muted)' }
                }
              >
                <span className="sm:hidden">{code === 'en' ? 'EN' : code === 'te' ? 'తె' : 'हि'}</span>
                <span className="hidden sm:inline">{code === 'en' ? 'EN' : code === 'te' ? 'తెలుగు' : 'हिन्दी'}</span>
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label="Toggle theme"
            className="vt-tactile w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center cursor-pointer shrink-0"
            style={{
              backgroundColor: 'var(--vt-surface)',
              border: '1px solid var(--vt-border)',
              color: 'var(--vt-ink)',
            }}
          >
            {theme === 'light' ? <Moon className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> : <Sun className="w-3.5 h-3.5 sm:w-4 sm:h-4" />}
          </button>
        </div>
      </header>

      {/* Option A: Public Homepage (hides all internal UI & metrics until signed in AND approved) */}
      {privateGateActive ? (
        <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-6 pb-12 sm:pb-16 flex flex-col justify-center gap-8 sm:gap-10">
          <div className="max-w-2xl space-y-4 vt-stagger" style={{ animationDelay: '90ms' }}>
            <div className="flex items-center gap-2">
              <Lock className="w-3.5 h-3.5" style={{ color: 'var(--vt-brass)' }} />
              <span className="vt-eyebrow text-[10px]">
                {lang === 'te'
                  ? 'ప్రైవేట్ నిర్మాణ కార్యాలయం'
                  : lang === 'hi'
                  ? 'निजी निर्माण कार्यस्थल'
                  : 'Private Construction Workspace'}
              </span>
            </div>
            <h1
              className="vt-display text-[2.1rem] sm:text-5xl lg:text-6xl font-normal leading-[1.06] text-balance"
              style={{ color: 'var(--vt-ink)' }}
            >
              {lang === 'te'
                ? 'మీ నిర్మాణ పనులను సులభంగా నిర్వహించండి.'
                : lang === 'hi'
                ? 'अपने निर्माण कार्य को सरलता से संभालें।'
                : 'A calmer way to run every construction site.'}
            </h1>
            <p className="text-sm sm:text-base leading-relaxed max-w-xl" style={{ color: 'var(--vt-muted)' }}>
              {lang === 'te'
                ? 'సైట్ కార్యకలాపాలు, చెల్లింపు భద్రత మరియు యజమాని అప్‌డేట్‌లు కేవలం ఆమోదించబడిన సభ్యులకు మాత్రమే అందుబాటులో ఉంటాయి.'
                : lang === 'hi'
                ? 'साइट अपडेट, सुरक्षित भुगतान और क्लाइंट पोर्टल केवल स्वीकृत सदस्यों के लिए उपलब्ध हैं।'
                : 'Voice-first field ops, verified payouts, and client transparency. Sign in with an approved account, or sign up — an admin must approve every new account before access is granted.'}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={() => {
                  setLoginMode('signin');
                  setShowLoginModal(true);
                }}
                className="vt-tactile h-11 px-6 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer inline-flex items-center gap-2"
                style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLoginMode('request');
                  setShowLoginModal(true);
                }}
                className="vt-tactile h-11 px-5 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer border inline-flex items-center gap-2"
                style={{
                  backgroundColor: 'var(--vt-surface)',
                  borderColor: 'var(--vt-border-strong)',
                  color: 'var(--vt-ink)',
                }}
              >
                <span>Sign Up</span>
              </button>
              <button
                type="button"
                onClick={() => setShowDemoModal(true)}
                className="vt-tactile h-11 px-5 rounded-xl text-xs sm:text-sm font-medium cursor-pointer border inline-flex items-center gap-2"
                style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}
              >
                <CalendarCheck className="w-4 h-4" style={{ color: 'var(--vt-brass)' }} />
                <span>{lang === 'te' ? 'డెమో బుక్ చేయండి' : lang === 'hi' ? 'डेमो बुक करें' : 'Book a Demo'}</span>
              </button>
            </div>
            <p className="text-[11px]" style={{ color: 'var(--vt-muted)' }}>
              New accounts start as <strong>pending</strong> — no internal site data, crew lists, or ERP modules are visible until approved by an admin.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 vt-stagger" style={{ animationDelay: '180ms' }}>
            {[
              {
                title: 'Field Studio',
                desc: 'Voice-first roll call, stock tracking, and GPS-stamped photo proof in EN, తెలుగు & हिन्दी.',
              },
              {
                title: '4-Lock Payment Guard',
                desc: 'PO match, site proof, variance cap, and duplicate-UTR blocking before every payout.',
              },
              {
                title: 'Owner & Client Portals',
                desc: 'Role-gated approvals, Kakinada BOQ norms, and calm milestone transparency.',
              },
            ].map((item) => (
              <div
                key={item.title}
                className="vt-surface rounded-2xl p-5 space-y-1.5"
              >
                <h2 className="vt-display text-lg font-medium" style={{ color: 'var(--vt-ink)' }}>
                  {item.title}
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: 'var(--vt-muted)' }}>
                  {item.desc}
                </p>
              </div>
            ))}
          </div>
        </main>
      ) : (
      /* Main Selection Canvas — Asymmetric Live Bento Launcher */
      <main className="flex-1 max-w-4xl w-full mx-auto px-5 sm:px-6 pb-8 sm:pb-12 flex flex-col justify-center gap-4 sm:gap-6">
        {/* Hero + Live Site Pulse Strip */}
        <div className="space-y-3 vt-stagger" style={{ animationDelay: '110ms' }}>
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="vt-live-dot shrink-0" aria-hidden="true" />
                <span className="vt-eyebrow text-[10px]">
                  {c.eyebrow}
                </span>
              </div>
              <div className="flex items-center gap-2.5">
                <h1
                  className="vt-display text-[1.7rem] sm:text-5xl font-normal leading-[1.06] text-balance"
                  style={{ color: 'var(--vt-ink)' }}
                >
                  {c.heading}
                </h1>
                <button
                  type="button"
                  onClick={() => speakInLanguage(spokeSummary, lang)}
                  aria-label="Read live site summary aloud"
                  title="Read live site summary"
                  className="vt-tactile shrink-0 w-8 h-8 sm:w-10 sm:h-10 rounded-full flex items-center justify-center cursor-pointer"
                  style={{
                    backgroundColor: 'var(--vt-surface)',
                    border: '1px solid var(--vt-border)',
                    color: 'var(--vt-brass)',
                  }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" className="sm:w-[15px] sm:h-[15px]">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" />
                    <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                    <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Live Site Status Chip — real values from fieldOpsStore */}
            <div
              className="vt-surface inline-flex items-center gap-2.5 px-3 py-1.5 rounded-full text-[11px] max-w-full"
              style={{ color: 'var(--vt-muted)' }}
            >
              <span className="truncate max-w-[148px] sm:max-w-[200px] font-medium" style={{ color: 'var(--vt-ink)' }}>
                {ops.siteName}
              </span>
              <span className="h-3 w-px shrink-0" style={{ backgroundColor: 'var(--vt-border-strong)' }} />
              <span className="vt-num shrink-0" style={{ color: 'var(--vt-brass)' }}>
                {presentCrew}/{totalCrew} {ui.crew}
              </span>
              {pendingApprovals > 0 && (
                <>
                  <span className="hidden sm:inline-block h-3 w-px shrink-0" style={{ backgroundColor: 'var(--vt-border-strong)' }} />
                  <span className="hidden sm:inline vt-num shrink-0" style={{ color: 'var(--vt-ok)' }}>
                    {pendingApprovals} {ui.open}
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* One-Tap Urgent Alert Banner — brutal honesty from live approvals */}
        {topUrgent && (
          <button
            type="button"
            onClick={() => onPickRole('Owner', 'admin')}
            className="vt-tactile vt-stagger w-full rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3 text-left cursor-pointer"
            style={{
              animationDelay: '145ms',
              backgroundColor: 'var(--vt-danger-bg)',
              border: '1px solid var(--vt-danger-border)',
              backdropFilter: 'blur(14px)',
            }}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-2 h-2 rounded-full animate-pulse shrink-0" style={{ backgroundColor: 'var(--vt-danger)' }} />
              <span className="text-[10px] font-bold uppercase tracking-[0.12em] shrink-0" style={{ color: 'var(--vt-danger)' }}>
                {lang === 'te' ? 'అత్యవసరం' : lang === 'hi' ? 'ज़रूरी' : 'Urgent'}
              </span>
              <span className="text-xs truncate" style={{ color: 'var(--vt-ink)' }}>
                {topUrgent.title}
              </span>
            </div>
            <span className="vt-num text-[10px] shrink-0 inline-flex items-center gap-1" style={{ color: 'var(--vt-danger)' }}>
              {timeAgo(topUrgent.createdAt)}
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M5 12h14M13 5l7 7-7 7" />
              </svg>
            </span>
          </button>
        )}

        {/* Instant 1-Tap Quick-Action Rail — zero menus or reading required */}
        <div className="grid grid-cols-4 gap-2 vt-stagger" style={{ animationDelay: '165ms' }}>
          {quickActions.map((qa) => (
            <button
              key={qa.id}
              type="button"
              onClick={() => jump(qa.role, qa.shell, qa.id)}
              className="vt-tactile vt-surface rounded-xl px-2 py-2.5 flex flex-col sm:flex-row items-center justify-center gap-1.5 sm:gap-2 cursor-pointer"
              style={
                qa.danger
                  ? {
                      backgroundColor: 'var(--vt-danger-bg)',
                      borderColor: 'var(--vt-danger-border)',
                      color: 'var(--vt-danger)',
                    }
                  : { color: 'var(--vt-ink)' }
              }
            >
              <span className="shrink-0" style={{ color: qa.danger ? 'var(--vt-danger)' : 'var(--vt-brass)' }}>
                {qa.icon}
              </span>
              <span className="text-[10px] sm:text-xs font-semibold truncate max-w-full">
                {qa.label}
              </span>
            </button>
          ))}
        </div>

        {/* Asymmetric Editorial Bento — distinctly shaped, live-data workspace cards */}
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-2.5 sm:gap-3 w-full">
          {/* 1. Featured Primary Row: Site Supervisor (2 cols phone, 7 cols desktop) */}
          <div className="col-span-2 lg:col-span-7 vt-stagger" style={{ animationDelay: '180ms' }}>
            <InteractiveCard
              onClick={() => onPickRole(supervisor.role, supervisor.shell)}
              onMouseEnter={() => setHoveredRole(supervisor.role)}
              onMouseLeave={() => setHoveredRole(null)}
              className="w-full h-full rounded-2xl p-4 sm:p-5 min-h-[108px] sm:min-h-[136px] text-left"
              accentBorder="var(--vt-brass)"
            >
              <div className="flex items-start justify-between gap-3 w-full">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-10 h-10 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 transition-transform duration-300 group-hover:scale-105"
                    style={{
                      backgroundColor: 'var(--vt-brass-soft)',
                      border: '1px solid rgba(201, 169, 116, 0.28)',
                      color: 'var(--vt-brass)',
                    }}
                  >
                    <RoleIcon name={supervisor.icon} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] uppercase tracking-[0.14em] font-semibold" style={{ color: 'var(--vt-brass)' }}>
                      {supervisor.tag}
                    </div>
                    <div className="vt-display text-lg sm:text-2xl font-medium leading-tight truncate" style={{ color: 'var(--vt-ink)' }}>
                      {supervisor.title}
                    </div>
                  </div>
                </div>
                <span
                  className="vt-num shrink-0 px-2.5 py-1 rounded-full text-[10px] font-semibold"
                  style={{
                    backgroundColor: 'var(--vt-surface-soft)',
                    border: '1px solid var(--vt-border)',
                    color: 'var(--vt-ok)',
                  }}
                >
                  {String(presentCrew).padStart(2, '0')}/{String(totalCrew).padStart(2, '0')} {ui.live}
                </span>
              </div>

                <div className="mt-3 sm:mt-4 flex items-center justify-between gap-2">
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] sm:text-xs truncate" style={{ color: 'var(--vt-muted)' }}>
                      {supervisor.desc}
                    </span>
                    <span className="vt-num text-[10px] shrink-0" style={{ color: 'var(--vt-ok)' }}>
                      {crewPct}%
                    </span>
                  </div>
                  <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--vt-surface-soft)' }}>
                    <div
                      className="h-full rounded-full transition-all duration-500"
                      style={{ width: `${Math.max(10, crewPct)}%`, backgroundColor: 'var(--vt-ok)' }}
                    />
                  </div>
                </div>
                <span
                  className="shrink-0 inline-flex items-center gap-1 text-[11px] font-semibold transition-transform duration-200 group-hover:translate-x-1"
                  style={{ color: 'var(--vt-brass)' }}
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                    <path d="M5 12h14M13 5l7 7-7 7" />
                  </svg>
                </span>
              </div>
            </InteractiveCard>
          </div>

          {/* 2. Storekeeper (1 col phone, 5 cols desktop) */}
          <div className="col-span-1 lg:col-span-5 vt-stagger" style={{ animationDelay: '240ms' }}>
            <InteractiveCard
              onClick={() => onPickRole(storekeeper.role, storekeeper.shell)}
              onMouseEnter={() => setHoveredRole(storekeeper.role)}
              onMouseLeave={() => setHoveredRole(null)}
              className="w-full h-full rounded-2xl p-3.5 sm:p-5 min-h-[126px] sm:min-h-[136px] text-left"
            >
              <div className="flex items-start justify-between w-full gap-2">
                <div
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-300 group-hover:text-[var(--vt-brass)]"
                  style={{
                    backgroundColor: 'var(--vt-surface-soft)',
                    border: '1px solid var(--vt-border)',
                    color: 'var(--vt-ink)',
                  }}
                >
                  <RoleIcon name={storekeeper.icon} />
                </div>
                <span
                  className="vt-num text-[11px] font-semibold text-right leading-tight"
                  style={{ color: isLowCement ? 'var(--vt-warn)' : 'var(--vt-brass)' }}
                >
                  {cementBags}
                  <span className="block text-[9px] font-normal uppercase tracking-wider" style={{ color: isLowCement ? 'var(--vt-warn)' : 'var(--vt-muted)' }}>
                    {isLowCement ? ui.low : ui.bags}
                  </span>
                </span>
              </div>

              <div className="mt-3 sm:mt-4 space-y-0.5">
                <div className="vt-display text-[1rem] sm:text-xl font-medium leading-tight" style={{ color: 'var(--vt-ink)' }}>
                  {storekeeper.title}
                </div>
                <div className="text-[11px] leading-snug" style={{ color: 'var(--vt-muted)' }}>
                  {storekeeper.desc}
                </div>
              </div>
            </InteractiveCard>
          </div>

          {/* 3. Homeowner with Live Task Progress Bar (1 col phone, 5 cols desktop) */}
          <div className="col-span-1 lg:col-span-5 vt-stagger" style={{ animationDelay: '300ms' }}>
            <InteractiveCard
              onClick={() => onPickRole(homeowner.role, homeowner.shell)}
              onMouseEnter={() => setHoveredRole(homeowner.role)}
              onMouseLeave={() => setHoveredRole(null)}
              className="w-full h-full rounded-2xl p-3.5 sm:p-5 min-h-[126px] sm:min-h-[136px] text-left"
            >
              <div className="flex items-start justify-between w-full gap-2">
                <div
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-300 group-hover:text-[var(--vt-brass)]"
                  style={{
                    backgroundColor: 'var(--vt-surface-soft)',
                    border: '1px solid var(--vt-border)',
                    color: 'var(--vt-ink)',
                  }}
                >
                  <RoleIcon name={homeowner.icon} />
                </div>
                <span className="vt-num text-[11px] font-semibold" style={{ color: 'var(--vt-ok)' }}>
                  {taskPct}%
                </span>
              </div>

              <div className="mt-3 sm:mt-4 space-y-1.5">
                <div>
                  <div className="vt-display text-[1rem] sm:text-xl font-medium leading-tight" style={{ color: 'var(--vt-ink)' }}>
                    {homeowner.title}
                  </div>
                  <div className="text-[11px] leading-snug" style={{ color: 'var(--vt-muted)' }}>
                    {homeowner.desc}
                  </div>
                </div>
                <div className="h-1 w-full rounded-full overflow-hidden" style={{ backgroundColor: 'var(--vt-surface-soft)' }}>
                  <div
                    className="h-full rounded-full transition-all duration-500"
                    style={{ width: `${Math.max(12, taskPct)}%`, backgroundColor: 'var(--vt-brass)' }}
                  />
                </div>
              </div>
            </InteractiveCard>
          </div>

          {/* 4. Supplier Horizontal Gate Bar (2 cols phone, 7 cols desktop) */}
          <div className="col-span-2 lg:col-span-7 vt-stagger" style={{ animationDelay: '360ms' }}>
            <InteractiveCard
              onClick={() => onPickRole(supplier.role, supplier.shell)}
              onMouseEnter={() => setHoveredRole(supplier.role)}
              onMouseLeave={() => setHoveredRole(null)}
              className="w-full h-full rounded-2xl p-4 sm:p-5 min-h-[82px] sm:min-h-[136px] text-left"
            >
              <div className="flex items-center justify-between gap-3 w-full">
                <div className="flex items-center gap-3 min-w-0">
                  <div
                    className="w-9 h-9 sm:w-11 sm:h-11 rounded-xl flex items-center justify-center shrink-0 transition-colors duration-300 group-hover:text-[var(--vt-brass)]"
                    style={{
                      backgroundColor: 'var(--vt-surface-soft)',
                      border: '1px solid var(--vt-border)',
                      color: 'var(--vt-ink)',
                    }}
                  >
                    <RoleIcon name={supplier.icon} />
                  </div>
                  <div className="min-w-0">
                    <div className="vt-display text-[1rem] sm:text-xl font-medium leading-tight" style={{ color: 'var(--vt-ink)' }}>
                      {supplier.title}
                    </div>
                    <div className="text-[11px] sm:text-xs truncate" style={{ color: 'var(--vt-muted)' }}>
                      {supplier.desc}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className="vt-num px-2.5 py-1 rounded-full text-[10px] font-semibold"
                    style={{
                      backgroundColor: 'var(--vt-surface-soft)',
                      border: '1px solid var(--vt-border)',
                      color: pendingDeliveries > 0 ? 'var(--vt-warn)' : 'var(--vt-muted)',
                    }}
                  >
                    {pendingDeliveries > 0 ? `${pendingDeliveries} ${ui.due}` : ui.gateOpen}
                  </span>
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    className="transition-transform duration-200 group-hover:translate-x-1"
                    style={{ color: 'var(--vt-muted)' }}
                  >
                    <path d="M5 12h14M13 5l7 7-7 7" />
                  </svg>
                </div>
              </div>

              <div className="hidden sm:flex items-center gap-4 mt-4 pt-3 border-t text-[11px]" style={{ borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}>
                <span className="vt-num">{ops.photoCount} {ui.proofPhotos}</span>
                <span>·</span>
                <span>{ui.supplierHint}</span>
              </div>
            </InteractiveCard>
          </div>
        </div>

        {/* Executive Command Entry — with live pending approvals badge */}
        <div
          className="pt-2.5 sm:pt-3.5 w-full flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3 sm:border-t vt-stagger"
          style={{ borderColor: 'var(--vt-border)', animationDelay: '430ms' }}
        >
          <span
            key={hoveredRole || 'idle'}
            className="hidden sm:inline text-xs text-left transition-all duration-300 vt-reveal"
            style={{ color: hoveredRole ? 'var(--vt-brass)' : 'var(--vt-muted)' }}
          >
            {hoveredRole ? previewMap[lang][hoveredRole] : ui.idleHint}
          </span>
          <button
            type="button"
            onClick={() => onPickRole('Owner', 'admin')}
            className="group vt-tactile w-full sm:w-auto min-h-[42px] px-5 rounded-xl font-semibold text-[11px] uppercase tracking-[0.12em] cursor-pointer flex items-center justify-center gap-2.5 whitespace-nowrap hover:shadow-lg"
            style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
          >
            <span>
              <span className="sm:hidden">
                {lang === 'te' ? 'కమాండ్ సూట్' : lang === 'hi' ? 'कमांड सूट' : 'Command Suite'}
              </span>
              <span className="hidden sm:inline">{c.adminLink}</span>
            </span>
            {auth.requiresAdminAuth && (
              <Lock className="w-3.5 h-3.5 shrink-0 opacity-85" aria-label="Protected by sign-in or PIN" />
            )}
            {pendingApprovals > 0 && (
              <span
                className="vt-num px-1.5 py-0.5 rounded-full text-[10px] font-bold leading-none"
                style={{ backgroundColor: 'var(--vt-brass)', color: '#080808' }}
              >
                {pendingApprovals}
              </span>
            )}
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" className="shrink-0 transition-transform duration-200 group-hover:translate-x-1">
              <path d="M5 12h14M13 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        {/* Live Site Activity Pulse Ticker — brutal transparency from auditLog */}
        {latestLogs.length > 0 && (
          <div
            className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-[10px] sm:text-[11px] px-1 vt-stagger"
            style={{ color: 'var(--vt-muted)', animationDelay: '480ms' }}
          >
            <div className="flex items-center gap-2 min-w-0 truncate">
              <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: 'var(--vt-brass)' }} />
              <span className="truncate">
                <strong className="font-semibold" style={{ color: 'var(--vt-ink)' }}>{latestLogs[0].actor}</strong> · {latestLogs[0].action}
              </span>
              <span className="vt-num shrink-0 opacity-70">{timeAgo(latestLogs[0].at)}</span>
            </div>
            {latestLogs[1] && (
              <div className="hidden sm:flex items-center gap-2 min-w-0 truncate opacity-75">
                <span className="truncate">
                  {latestLogs[1].actor} · {latestLogs[1].action}
                </span>
                <span className="vt-num shrink-0">{timeAgo(latestLogs[1].at)}</span>
              </div>
            )}
          </div>
        )}
      </main>
      )}

      {showDemoModal && (
        <BookDemoModal lang={lang} onClose={() => setShowDemoModal(false)} />
      )}
      {showLoginModal && (
        <UserLoginModal
          initialRole={loginRole}
          initialMode={loginMode}
          lang={lang}
          siteName={ops.siteName}
          onClose={() => setShowLoginModal(false)}
          onSuccess={(role, shell) => {
            setShowLoginModal(false);
            onPickRole(role, shell);
          }}
        />
      )}
    </div>
  );
};
