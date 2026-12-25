import { UserRole } from '../../types';
import { FieldLang } from '../../components/VoiceAperture';

export interface LauncherRoleCard {
  role: UserRole;
  shell: 'user' | 'admin';
  title: string;
  desc: string;
  tag: string;
  icon: string;
}

export interface LauncherCopy {
  eyebrow: string;
  heading: string;
  sub: string;
  adminLink: string;
  roles: LauncherRoleCard[];
}

export const LAUNCHER_COPY: Record<FieldLang, LauncherCopy> = {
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
        desc: 'Attendance, stock, voice updates & proof photos',
        tag: '01 · Field',
        icon: 'crew',
      },
      {
        role: 'Customer',
        shell: 'user',
        title: 'Homeowner',
        desc: 'Build progress, photos & milestones',
        tag: '02 · Client',
        icon: 'home',
      },
      {
        role: 'Supplier',
        shell: 'user',
        title: 'Supplier',
        desc: 'Confirm deliveries & attach bills',
        tag: '03 · Supply',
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
        desc: 'హాజరు, స్టాక్, వాయిస్ అప్‌డేట్, సైట్ ఫోటోలు',
        tag: '01 · సైట్',
        icon: 'crew',
      },
      {
        role: 'Customer',
        shell: 'user',
        title: 'ఇంటి యజమాని',
        desc: 'పని పురోగతి, ఫోటోలు, చెల్లింపులు చూడండి',
        tag: '02 · క్లయింట్',
        icon: 'home',
      },
      {
        role: 'Supplier',
        shell: 'user',
        title: 'సప్లయర్',
        desc: 'డెలివరీ నిర్ధారించి బిల్లు ఫోటో పంపండి',
        tag: '03 · సప్లై',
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
        desc: 'हाज़िरी, स्टॉक, वॉइस अपडेट और साइट फ़ोटो',
        tag: '01 · फ़ील्ड',
        icon: 'crew',
      },
      {
        role: 'Customer',
        shell: 'user',
        title: 'ग्राहक / मालिक',
        desc: 'काम की प्रगति, फ़ोटो और भुगतान देखें',
        tag: '02 · क्लाइंट',
        icon: 'home',
      },
      {
        role: 'Supplier',
        shell: 'user',
        title: 'सप्लायर',
        desc: 'डिलीवरी पुष्टि और बिल फ़ोटो भेजें',
        tag: '03 · सप्लाई',
        icon: 'truck',
      },
    ],
  },
};

export const LAUNCHER_PREVIEW_MAP: Record<FieldLang, Record<string, string>> = {
  en: {
    Supervisor: 'Roster · Stock · Voice log · GPS photos · Safety · Tasks',
    Customer: 'Live stage · Verified photos · Milestone payments',
    Supplier: 'Truck check-in · Bill photo · Delivery confirmation',
  },
  te: {
    Supervisor: 'హాజరు · స్టాక్ · వాయిస్ లాగ్ · GPS ఫోటోలు · భద్రత · పనులు',
    Customer: 'లైవ్ దశ · ధృవీకరించిన ఫోటోలు · మైల్‌స్టోన్ చెల్లింపులు',
    Supplier: 'ట్రక్ చెక్-ఇన్ · బిల్లు ఫోటో · డెలివరీ నిర్ధారణ',
  },
  hi: {
    Supervisor: 'हाज़िरी · स्टॉक · वॉइस लॉग · GPS फ़ोटो · सुरक्षा · काम',
    Customer: 'लाइव चरण · सत्यापित फ़ोटो · माइलस्टोन भुगतान',
    Supplier: 'ट्रक चेक-इन · बिल फ़ोटो · डिलीवरी पुष्टि',
  },
};

export const LAUNCHER_UI: Record<
  FieldLang,
  {
    crew: string;
    open: string;
    live: string;
    bags: string;
    low: string;
    due: string;
    gateOpen: string;
    proofPhotos: string;
    supplierHint: string;
    idleHint: string;
  }
> = {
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
};
