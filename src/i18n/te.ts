import type { AppMessages } from './en';

export const te: AppMessages = {
  langName: 'తెలుగు',
  shortLabel: 'తెలుగు',
  nav: {
    simpleSubtitle: 'సులభ వ్యూ',
    work: 'పనులు',
    workers: 'వర్కర్లు',
    materials: 'మెటీరియల్',
    photos: 'ఫోటోలు',
    help: 'సహాయం',
    switchToFullErp: 'పూర్తి ERP చూడండి',
    savedOnDevice: 'ఫోన్‌లో సేవ్ అయింది',
    lightTheme: 'లైట్ థీమ్',
    darkTheme: 'డార్క్ థీమ్',
    switchDark: 'డార్క్',
    switchLight: 'లైట్',
  },
  header: {
    searchSimplePlaceholder: 'సైట్, వర్కర్లు, సిమెంట్ వెతకండి...',
    easyModeOn: 'ఈజీ మోడ్: ఆన్',
    easyModeOff: 'ఈజీ మోడ్',
    quickAction: 'కొత్త ఎంట్రీ',
    dark: 'డార్క్',
    light: 'లైట్',
    languageSwitcherLabel: 'భాష ఎంచుకోండి',
  },
  dashboard: {
    welcomePrefix: 'స్వాగతం',
    subtitleEmpty: 'శాంపిల్ డేటా లోడ్ చేయండి లేదా మీ మొదటి సైట్ జోడించండి.',
    subtitleActive: 'అన్ని సైట్ల పనులు, వర్కర్ల హాజరు మరియు మెటీరియల్ వివరాలు ఇక్కడ ఉన్నాయి.',
    ongoingWork: 'నేటి పనులు',
    workersToday: 'నేటి వర్కర్లు',
    materialsNeeded: 'మెటీరియల్',
    safetyStatus: 'సైట్ భద్రత',
    tasksUnit: 'పనులు',
    activeUnit: 'మంది',
    itemsUnit: 'ఐటెమ్స్',
    awaitingLogs: 'ఎంట్రీలు లేవు',
    musterReady: 'హాజరు సిద్ధం',
    cleanPo: 'పెండింగ్ లేవు',
    safetyClean: 'అంతా సురక్షితం',
    readSummaryLabel: 'సారాంశం వినండి',
    summarySpeech: (orgName, tasks, activeWorkers) =>
      `స్వాగతం ${orgName}. ఈరోజు ${tasks} పనులు మరియు ${activeWorkers} మంది వర్కర్లు సైట్‌లో ఉన్నారు.`,
  },
  workforce: {
    heading: 'వర్కర్లు & కూలి',
    readWagesLabel: 'వర్కర్ల లెక్క మరియు కూలి వినండి',
    wagesSpeech: (present, halfDay, totalWages) =>
      `${present} మంది పూర్తి రోజు, ${halfDay} మంది సగం రోజు వచ్చారు. మొత్తం కూలి ${totalWages} రూపాయలు.`,
  },
  audio: {
    listen: 'వినండి',
    listenTo: (label) => `${label} వినండి`,
  },
};
