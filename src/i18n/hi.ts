import type { AppMessages } from './en';

export const hi: AppMessages = {
  langName: 'हिन्दी',
  shortLabel: 'हिन्दी',
  nav: {
    simpleSubtitle: 'आसान व्यू',
    work: 'काम',
    workers: 'वर्कर',
    materials: 'सामान',
    photos: 'फ़ोटो',
    help: 'मदद',
    switchToFullErp: 'पूरा ERP देखें',
    savedOnDevice: 'फ़ोन में सेव है',
    lightTheme: 'लाइट थीम',
    darkTheme: 'डार्क थीम',
    switchDark: 'डार्क',
    switchLight: 'लाइट',
  },
  header: {
    searchSimplePlaceholder: 'साइट, वर्कर, सीमेंट खोजें...',
    easyModeOn: 'ईज़ी मोड: चालू',
    easyModeOff: 'ईज़ी मोड',
    quickAction: 'नई एंट्री',
    dark: 'डार्क',
    light: 'लाइट',
    languageSwitcherLabel: 'भाषा चुनें',
  },
  dashboard: {
    welcomePrefix: 'नमस्ते',
    subtitleEmpty: 'सैंपल डेटा लोड करें या अपनी पहली साइट जोड़ें।',
    subtitleActive: 'सभी साइटों के काम, वर्कर हाज़िरी और सामान की जानकारी यहाँ है।',
    ongoingWork: 'आज के काम',
    workersToday: 'आज के वर्कर',
    materialsNeeded: 'सामान',
    safetyStatus: 'साइट सुरक्षा',
    tasksUnit: 'काम',
    activeUnit: 'लोग',
    itemsUnit: 'आइटम',
    awaitingLogs: 'कोई एंट्री नहीं',
    musterReady: 'हाज़िरी तैयार',
    cleanPo: 'कोई पेंडिंग नहीं',
    safetyClean: 'सब सुरक्षित है',
    readSummaryLabel: 'सारांश सुनें',
    summarySpeech: (orgName, tasks, activeWorkers) =>
      `नमस्ते ${orgName}। आज साइट पर ${tasks} काम और ${activeWorkers} वर्कर सक्रिय हैं।`,
  },
  workforce: {
    heading: 'वर्कर और मज़दूरी',
    readWagesLabel: 'वर्कर संख्या और कुल मज़दूरी सुनें',
    wagesSpeech: (present, halfDay, totalWages) =>
      `${present} वर्कर पूरा दिन और ${halfDay} आधा दिन आए। कुल मज़दूरी ${totalWages} रुपये है।`,
  },
  audio: {
    listen: 'सुनें',
    listenTo: (label) => `${label} सुनें`,
  },
};
