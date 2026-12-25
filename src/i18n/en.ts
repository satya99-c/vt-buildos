export interface AppMessages {
  langName: string;
  shortLabel: string;
  nav: {
    simpleSubtitle: string;
    work: string;
    workers: string;
    materials: string;
    photos: string;
    help: string;
    switchToFullErp: string;
    savedOnDevice: string;
    lightTheme: string;
    darkTheme: string;
    switchDark: string;
    switchLight: string;
  };
  header: {
    searchSimplePlaceholder: string;
    easyModeOn: string;
    easyModeOff: string;
    quickAction: string;
    dark: string;
    light: string;
    languageSwitcherLabel: string;
  };
  dashboard: {
    welcomePrefix: string;
    subtitleEmpty: string;
    subtitleActive: string;
    ongoingWork: string;
    workersToday: string;
    materialsNeeded: string;
    safetyStatus: string;
    tasksUnit: string;
    activeUnit: string;
    itemsUnit: string;
    awaitingLogs: string;
    musterReady: string;
    cleanPo: string;
    safetyClean: string;
    readSummaryLabel: string;
    summarySpeech: (orgName: string, tasks: number, activeWorkers: number) => string;
  };
  workforce: {
    heading: string;
    readWagesLabel: string;
    wagesSpeech: (present: number, halfDay: number, totalWages: number) => string;
  };
  audio: {
    listen: string;
    listenTo: (label: string) => string;
  };
}

export const en: AppMessages = {
  langName: 'English',
  shortLabel: 'EN',
  nav: {
    simpleSubtitle: 'Simple Site View',
    work: 'Work',
    workers: 'Workers',
    materials: 'Materials',
    photos: 'Photos',
    help: 'Help',
    switchToFullErp: 'Switch to Full ERP',
    savedOnDevice: 'Saved on device',
    lightTheme: 'Light Theme',
    darkTheme: 'Dark Theme',
    switchDark: 'Switch Dark',
    switchLight: 'Switch Light',
  },
  header: {
    searchSimplePlaceholder: 'Search site, workers, cement...',
    easyModeOn: 'Easy Mode: ON',
    easyModeOff: 'Easy Mode',
    quickAction: 'Quick Action',
    dark: 'Dark',
    light: 'Light',
    languageSwitcherLabel: 'Choose language',
  },
  dashboard: {
    welcomePrefix: 'Welcome',
    subtitleEmpty: 'Load sample data or add your first construction site to get started.',
    subtitleActive: 'Live work tasks, worker attendance, and material updates across your sites.',
    ongoingWork: 'Work Today',
    workersToday: 'Workers Today',
    materialsNeeded: 'Materials',
    safetyStatus: 'Site Safety',
    tasksUnit: 'Tasks',
    activeUnit: 'Active',
    itemsUnit: 'Items',
    awaitingLogs: 'Awaiting site logs',
    musterReady: 'Muster roll ready',
    cleanPo: 'Clean PO queue',
    safetyClean: 'HSE Sign-offs Clean',
    readSummaryLabel: 'Read page summary aloud',
    summarySpeech: (orgName, tasks, activeWorkers) =>
      `Welcome ${orgName}. Today there are ${tasks} work tasks and ${activeWorkers} workers active on site.`,
  },
  workforce: {
    heading: 'Workers & Wages',
    readWagesLabel: 'Read worker count and total wages aloud',
    wagesSpeech: (present, halfDay, totalWages) =>
      `${present} workers present, ${halfDay} half day. Total wages ${totalWages} rupees.`,
  },
  audio: {
    listen: 'Listen',
    listenTo: (label) => `Listen to ${label}`,
  },
};
