import { FieldLang } from '../../components/VoiceAperture';

export interface FieldStudioCopy {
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

export const FIELD_STUDIO_COPY: Record<FieldLang, FieldStudioCopy> = {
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
