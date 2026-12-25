import React, { useState, useEffect, Suspense, lazy } from 'react';
import { SimpleLoginView } from './components/SimpleLoginView';
import { AmbientCanvas } from './components/AmbientCanvas';
import { FieldLang } from './components/VoiceAperture';
import { LanguageProvider } from './i18n';
import { fieldOpsActions } from './lib/fieldOpsStore';
import {
  startFieldOpsRealtime,
  stopFieldOpsRealtime,
  syncFromSupabase,
} from './lib/fieldOpsSync';
import {
  useAuthStatus,
  getAuthSnapshot,
  isPrivateGateActive,
  isSiteGateUrl,
  signOutAll,
  syncSupabaseAuthListener,
} from './lib/authService';
import { organizations, initialProjects, demoProjects } from './data/mockData';
import { Organization, TenantId, UserProfile, UserRole, Project } from './types';
import { dbFetchProjects } from './lib/supabase';

const AuthGateModal = lazy(() => import('./components/AuthGateModal').then((m) => ({ default: m.AuthGateModal })));

const Sidebar = lazy(() => import('./components/Sidebar').then((m) => ({ default: m.Sidebar })));
const Header = lazy(() => import('./components/Header').then((m) => ({ default: m.Header })));
const AICopilotDrawer = lazy(() => import('./components/AICopilotDrawer').then((m) => ({ default: m.AICopilotDrawer })));
const QuickCreateModal = lazy(() => import('./components/QuickCreateModal').then((m) => ({ default: m.QuickCreateModal })));
const SupabaseModal = lazy(() => import('./components/SupabaseModal').then((m) => ({ default: m.SupabaseModal })));
const UserShell = lazy(() => import('./components/UserShell').then((m) => ({ default: m.UserShell })));

const DashboardView = lazy(() => import('./components/DashboardView').then((m) => ({ default: m.DashboardView })));
const ProjectsView = lazy(() => import('./components/ProjectsView').then((m) => ({ default: m.ProjectsView })));
const WorkforceView = lazy(() => import('./components/WorkforceView').then((m) => ({ default: m.WorkforceView })));
const InventoryView = lazy(() => import('./components/InventoryView').then((m) => ({ default: m.InventoryView })));
const ProcurementView = lazy(() => import('./components/ProcurementView').then((m) => ({ default: m.ProcurementView })));
const FinanceView = lazy(() => import('./components/FinanceView').then((m) => ({ default: m.FinanceView })));
const BOQEstimatorView = lazy(() => import('./components/BOQEstimatorView').then((m) => ({ default: m.BOQEstimatorView })));
const SiteOperationsView = lazy(() => import('./components/SiteOperationsView').then((m) => ({ default: m.SiteOperationsView })));
const QualitySafetyView = lazy(() => import('./components/QualitySafetyView').then((m) => ({ default: m.QualitySafetyView })));
const SchedulingView = lazy(() => import('./components/SchedulingView').then((m) => ({ default: m.SchedulingView })));
const CRMView = lazy(() => import('./components/CRMView').then((m) => ({ default: m.CRMView })));
const CustomerPortalView = lazy(() => import('./components/CustomerPortalView').then((m) => ({ default: m.CustomerPortalView })));
const MobileSimulatorView = lazy(() => import('./components/MobileSimulatorView').then((m) => ({ default: m.MobileSimulatorView })));
const DataImportCenterView = lazy(() => import('./components/DataImportCenterView').then((m) => ({ default: m.DataImportCenterView })));
const ReferenceGalleryView = lazy(() => import('./components/ReferenceGalleryView').then((m) => ({ default: m.ReferenceGalleryView })));
const WhatsAppSyncView = lazy(() => import('./components/WhatsAppSyncView').then((m) => ({ default: m.WhatsAppSyncView })));
const AdminCommandView = lazy(() => import('./components/AdminCommandView').then((m) => ({ default: m.AdminCommandView })));
const HomeownerPortalAtelier = lazy(() => import('./components/HomeownerPortalAtelier').then((m) => ({ default: m.HomeownerPortalAtelier })));

const RouteFallback: React.FC = () => (
  <div className="min-h-[40vh] flex items-center justify-center p-8">
    <div className="vt-surface px-4 py-2.5 rounded-full text-xs flex items-center gap-2.5" style={{ color: 'var(--vt-muted)' }}>
      <span className="vt-live-dot" aria-hidden="true" />
      <span>Loading workspace…</span>
    </div>
  </div>
);

export const App: React.FC = () => {
  const [currentOrgId, setCurrentOrgId] = useState<TenantId>('vt-dev');
  const [currentRole, setCurrentRole] = useState<UserRole>('Owner');
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [projects, setProjects] = useState<Project[]>(initialProjects);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [isQuickCreateOpen, setIsQuickCreateOpen] = useState(false);
  const [isSupabaseModalOpen, setIsSupabaseModalOpen] = useState(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [activeActionModal, setActiveActionModal] = useState<string | null>(null);

  // Theme state: defaults to 'light' (Briklay-inspired Architectural Paper & Pine theme), toggleable to True Black 'dark'
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem('vt_theme_v2');
      return saved === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });

  const [easyMode, setEasyMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('vt_easy_mode_v1') === 'true';
    } catch {
      return false;
    }
  });

  const handleToggleEasyMode = () => {
    setEasyMode((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('vt_easy_mode_v1', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const auth = useAuthStatus();
  const [siteGateLocked, setSiteGateLocked] = useState<boolean>(() => isSiteGateUrl());
  const [pendingAuthTarget, setPendingAuthTarget] = useState<{ mode: 'command' | 'admin'; role?: UserRole } | null>(null);

  // Workspace mode: 'landing' (Role Picker), 'user' (Field Studio), 'command' (7 AM Brief & Approvals), 'admin' (Full 15-Module ERP)
  const [workspaceMode, setWorkspaceMode] = useState<'landing' | 'user' | 'command' | 'admin'>(() => {
    try {
      if (isPrivateGateActive()) return 'landing';
      const params = new URLSearchParams(window.location.search);
      const urlMode = params.get('mode');
      const needsAuth = getAuthSnapshot().requiresAdminAuth;
      if (urlMode === 'user') return 'user';
      if (urlMode === 'command' || urlMode === 'admin') {
        return needsAuth ? 'landing' : urlMode;
      }
      const saved = localStorage.getItem('vt_workspace_mode');
      if (saved === 'user') return 'user';
      if (saved === 'command' || saved === 'admin') {
        return needsAuth ? 'landing' : saved;
      }
      return 'landing';
    } catch {
      return 'landing';
    }
  });

  const [fieldLang, setFieldLang] = useState<FieldLang>(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlLang = params.get('lang');
      if (urlLang === 'en' || urlLang === 'te' || urlLang === 'hi') return urlLang;
      const saved = localStorage.getItem('vt_field_lang');
      return saved === 'te' || saved === 'hi' ? saved : 'en';
    } catch {
      return 'en';
    }
  });

  const syncBrowserUrl = (
    nextMode: 'landing' | 'user' | 'command' | 'admin',
    nextRole: UserRole = currentRole,
    nextLang: FieldLang = fieldLang,
    nextTab: string = activeTab
  ) => {
    try {
      const url = new URL(window.location.href);
      const existingSite = url.searchParams.get('site');
      url.search = '';
      if (nextMode === 'user') {
        url.searchParams.set('mode', 'user');
        url.searchParams.set('role', nextRole);
        url.searchParams.set('lang', nextLang);
        if (existingSite) {
          url.searchParams.set('site', existingSite);
        }
      } else if (nextMode === 'command') {
        url.searchParams.set('mode', 'command');
      } else if (nextMode === 'admin') {
        url.searchParams.set('mode', 'admin');
        if (nextTab && nextTab !== 'dashboard') {
          url.searchParams.set('tab', nextTab);
        }
      }
      const nextHref = url.pathname + (url.search ? url.search : '');
      const currentHref = window.location.pathname + window.location.search;
      if (nextHref !== currentHref) {
        window.history.pushState({ mode: nextMode, role: nextRole, lang: nextLang, tab: nextTab }, '', nextHref);
      }
    } catch {
      // ignore
    }
  };

  const VALID_ROLES: UserRole[] = [
    'Owner', 'Site Engineer', 'Supervisor', 'Customer', 'Supplier',
  ];
  const LEGACY_ROLE_MAP: Record<string, UserRole> = {
    Administrator: 'Owner',
    'Finance Manager': 'Owner',
    'Project Manager': 'Owner',
    Storekeeper: 'Supervisor',
  };
  const parseValidRole = (raw: string | null): UserRole | null => {
    if (!raw) return null;
    if (VALID_ROLES.includes(raw as UserRole)) return raw as UserRole;
    return LEGACY_ROLE_MAP[raw] ?? null;
  };

  // Sync browser Back / Forward buttons cleanly across workspaces
  useEffect(() => {
    const onPopState = () => {
      try {
        const params = new URLSearchParams(window.location.search);
        const urlMode = params.get('mode');
        const urlRole = parseValidRole(params.get('role'));
        const urlLang = params.get('lang');
        const urlTab = params.get('tab');
        const urlSite = params.get('site');

        if (isPrivateGateActive()) {
          setWorkspaceMode('landing');
        } else if (urlMode === 'command' || urlMode === 'admin') {
          if (getAuthSnapshot().requiresAdminAuth) {
            setPendingAuthTarget({ mode: urlMode, role: urlRole || 'Owner' });
            setWorkspaceMode('landing');
          } else {
            setWorkspaceMode(urlMode);
            localStorage.setItem('vt_workspace_mode', urlMode);
          }
        } else if (urlMode === 'user') {
          setWorkspaceMode('user');
          localStorage.setItem('vt_workspace_mode', 'user');
        } else {
          setWorkspaceMode('landing');
          localStorage.setItem('vt_workspace_mode', 'landing');
        }
        setSiteGateLocked(isSiteGateUrl());
        if (urlRole) setCurrentRole(urlRole);
        if (urlLang === 'en' || urlLang === 'te' || urlLang === 'hi') setFieldLang(urlLang);
        setActiveTab(urlTab || 'dashboard');
        if (urlSite) fieldOpsActions.selectSite(urlSite);
      } catch {
        // ignore
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Apply initial tab & Site Gate QR query params on first load
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const urlSite = params.get('site');
      const urlRole = parseValidRole(params.get('role'));
      const urlTab = params.get('tab');
      if (urlSite) fieldOpsActions.selectSite(urlSite);
      if (urlRole) setCurrentRole(urlRole);
      if (urlTab) setActiveTab(urlTab);
      const urlMode = params.get('mode');
      if (!isPrivateGateActive() && (urlMode === 'command' || urlMode === 'admin') && getAuthSnapshot().requiresAdminAuth) {
        setPendingAuthTarget({ mode: urlMode, role: urlRole || 'Owner' });
      }
      setSiteGateLocked(isSiteGateUrl());
    } catch {
      // ignore
    }
  }, []);

  const commitWorkspaceMode = (
    next: 'landing' | 'user' | 'command' | 'admin',
    roleOverride?: UserRole
  ) => {
    const resolvedRole = roleOverride || currentRole;
    if (roleOverride) setCurrentRole(roleOverride);
    setWorkspaceMode(next);
    try {
      localStorage.setItem('vt_workspace_mode', next);
    } catch {
      // ignore
    }
    syncBrowserUrl(next, resolvedRole, fieldLang, activeTab);
  };

  const handleSetWorkspaceMode = (
    next: 'landing' | 'user' | 'command' | 'admin',
    roleOverride?: UserRole
  ) => {
    if (next !== 'landing' && isPrivateGateActive()) {
      setWorkspaceMode('landing');
      return;
    }
    if ((next === 'command' || next === 'admin') && getAuthSnapshot().requiresAdminAuth) {
      setPendingAuthTarget({ mode: next, role: roleOverride || 'Owner' });
      return;
    }
    if (next === 'landing') {
      setSiteGateLocked(false);
    }
    commitWorkspaceMode(next, roleOverride);
  };

  const handleLockAndSignOut = async () => {
    setPendingAuthTarget(null);
    await signOutAll();
    commitWorkspaceMode('landing');
  };

  const handleSelectFieldLang = (next: FieldLang) => {
    setFieldLang(next);
    try {
      localStorage.setItem('vt_field_lang', next);
    } catch {
      // ignore
    }
    if (workspaceMode === 'user') {
      syncBrowserUrl('user', currentRole, next, activeTab);
    }
  };

  const handleSelectErpTab = (tab: string) => {
    setActiveTab(tab);
    syncBrowserUrl('admin', currentRole, fieldLang, tab);
  };

  const [pendingFieldAction, setPendingFieldAction] = useState<'overview' | 'crew' | 'materials' | 'deliveries' | 'safety' | null>(null);

  const handlePickWorkspaceRole = (role: UserRole, shell: 'user' | 'admin') => {
    setPendingFieldAction(null);
    handleSetWorkspaceMode(shell === 'admin' ? 'command' : 'user', role);
  };

  const handleQuickJump = (
    role: UserRole,
    shell: 'user' | 'admin',
    action: 'overview' | 'crew' | 'materials' | 'deliveries' | 'safety'
  ) => {
    setPendingFieldAction(action);
    handleSetWorkspaceMode(shell === 'admin' ? 'command' : 'user', role);
  };

  const handleToggleTheme = () => {
    setTheme((prev) => {
      const next = prev === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem('vt_theme_v2', next);
      } catch (err) {
        // ignore
      }
      return next;
    });
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    if (theme === 'light') {
      document.documentElement.classList.add('light-theme');
      document.documentElement.classList.remove('dark-theme', 'dark');
    } else {
      document.documentElement.classList.add('dark-theme', 'dark');
      document.documentElement.classList.remove('light-theme');
    }
  }, [theme]);

  const handleSelectQuickAction = (actionId: string) => {
    handleSelectErpTab(actionId);
    setActiveActionModal(actionId);
  };

  // Sync projects from Supabase if connected
  const refreshProjectsFromDb = async () => {
    const dbProjects = await dbFetchProjects();
    if (dbProjects && dbProjects.length > 0) {
      setProjects(dbProjects);
    }
  };

  useEffect(() => {
    void refreshProjectsFromDb();
    void syncFromSupabase();
    startFieldOpsRealtime();
    return () => {
      stopFieldOpsRealtime();
    };
  }, []);

  const currentOrg = organizations.find((o) => o.id === currentOrgId) || organizations[0];

  const currentUser: UserProfile = {
    id: 'usr-1',
    name: 'VT Owner',
    email: 'admin@vtdevelopers.in',
    role: currentRole,
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
    assignedProjects: projects.map((p) => p.id),
  };

  const handleSelectOrg = (id: TenantId) => {
    setCurrentOrgId(id);
  };

  const handleSelectRole = (role: UserRole) => {
    setCurrentRole(role);
    if (role === 'Customer') {
      handleSelectErpTab('customer-portal');
    } else if (role === 'Site Engineer') {
      handleSelectErpTab('mobile-app');
    }
  };

  const handleLoadDemoData = () => {
    setProjects(demoProjects);
  };

  const handleResetData = () => {
    setProjects([]);
  };

  const handleAddProject = (p: Project) => {
    setProjects([p, ...projects]);
  };

  const authModal = (
    <Suspense fallback={null}>
      <AuthGateModal
        isOpen={Boolean(pendingAuthTarget)}
        destinationLabel={pendingAuthTarget?.mode === 'admin' ? 'Full ERP' : 'Command Suite'}
        onClose={() => setPendingAuthTarget(null)}
        onSuccess={() => {
          const target = pendingAuthTarget;
          setPendingAuthTarget(null);
          if (target) {
            commitWorkspaceMode(target.mode, target.role);
          }
        }}
      />
    </Suspense>
  );

  const privateGateBlocked = auth.privateMode && !auth.approvedUser;

  const renderWorkspace = () => {
  if (workspaceMode === 'landing' || privateGateBlocked) {
    return (
      <>
        <AmbientCanvas theme={theme} />
        <SimpleLoginView
          theme={theme}
          onToggleTheme={handleToggleTheme}
          lang={fieldLang}
          onSelectLang={handleSelectFieldLang}
          onPickRole={handlePickWorkspaceRole}
          onQuickJump={handleQuickJump}
        />
        {!privateGateBlocked && authModal}
      </>
    );
  }

  if (workspaceMode === 'user') {
    if (currentRole === 'Customer') {
      return (
        <>
          <AmbientCanvas theme={theme} />
          <Suspense fallback={<RouteFallback />}>
            <HomeownerPortalAtelier
              theme={theme}
              onToggleTheme={handleToggleTheme}
              lang={fieldLang}
              onSelectLang={handleSelectFieldLang}
              onSwitchRole={() => handleSetWorkspaceMode('landing')}
              onOpenAdmin={() => handleSetWorkspaceMode('command', 'Owner')}
            />
          </Suspense>
          {authModal}
        </>
      );
    }
    return (
      <>
        <AmbientCanvas theme={theme} />
        <Suspense fallback={<RouteFallback />}>
          <UserShell
            role={currentRole}
            project={projects[0] || demoProjects[0]}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            lang={fieldLang}
            onSelectLang={handleSelectFieldLang}
            onSwitchRole={() => handleSetWorkspaceMode('landing')}
            onOpenAdmin={() => handleSetWorkspaceMode('command', 'Owner')}
            siteGateLocked={siteGateLocked}
            initialAction={pendingFieldAction}
            onActionConsumed={() => setPendingFieldAction(null)}
          />
        </Suspense>
        {authModal}
      </>
    );
  }

  if (workspaceMode === 'command') {
    return (
      <>
        <AmbientCanvas theme={theme} />
        <Suspense fallback={<RouteFallback />}>
          <AdminCommandView
            theme={theme}
            onToggleTheme={handleToggleTheme}
            onOpenFieldStudio={() => handleSetWorkspaceMode('user', 'Supervisor')}
            onOpenFullErp={() => handleSetWorkspaceMode('admin', 'Owner')}
            onSwitchRole={() => handleSetWorkspaceMode('landing')}
            onLock={() => void handleLockAndSignOut()}
          />
        </Suspense>
        {authModal}
      </>
    );
  }

  return (
    <div
      data-theme={theme}
      className={`relative flex h-screen ${
        theme === 'light' ? 'light-theme' : 'dark-theme'
      } overflow-hidden`}
      style={{ backgroundColor: 'var(--vt-bg)', color: 'var(--vt-ink)' }}
    >
      <AmbientCanvas theme={theme} />
      {/* Left Sidebar */}
      <Suspense fallback={null}>
        <Sidebar
          currentOrg={currentOrg}
          organizations={organizations}
          onSelectOrg={handleSelectOrg}
          currentRole={currentRole}
          onSelectRole={handleSelectRole}
          activeTab={activeTab}
          onSelectTab={handleSelectErpTab}
          theme={theme}
          onToggleTheme={handleToggleTheme}
          easyMode={easyMode}
          onToggleEasyMode={handleToggleEasyMode}
          projectsCount={projects.length}
          isOpenMobile={isMobileSidebarOpen}
          onCloseMobile={() => setIsMobileSidebarOpen(false)}
        />
      </Suspense>

      {/* Main Content Area */}
      <div className="relative z-[1] flex-1 min-w-0 flex flex-col h-screen overflow-hidden">
        {/* Top Header */}
        <Suspense fallback={null}>
          <Header
            currentOrg={currentOrg}
            user={currentUser}
            projects={projects}
            theme={theme}
            onToggleTheme={handleToggleTheme}
            easyMode={easyMode}
            onToggleEasyMode={handleToggleEasyMode}
            onOpenQuickCreate={() => setIsQuickCreateOpen(true)}
            onOpenAiAssistant={() => setIsAiOpen(true)}
            onOpenSupabaseModal={() => setIsSupabaseModalOpen(true)}
            onNavigateTab={(tab) => handleSelectErpTab(tab)}
            onOpenMobileMenu={() => setIsMobileSidebarOpen(true)}
          />
        </Suspense>

        {/* View Content (Scrollable) */}
        <main className="flex-1 overflow-y-auto p-3 sm:p-6 lg:p-8 vt-arch-grid relative">
          <div className="max-w-7xl mx-auto pb-6">
            <Suspense fallback={<RouteFallback />}>
            {activeTab === 'dashboard' && (
              <DashboardView
                easyMode={easyMode}
                projects={projects}
                onNavigateToProjects={() => handleSelectErpTab('projects')}
                onNavigateToWorkforce={() => handleSelectErpTab('workforce')}
                onNavigateToInventory={() => handleSelectErpTab('inventory')}
                onNavigateToPhotos={() => handleSelectErpTab('siteops')}
                onNavigateToHelp={() => handleSelectErpTab('whatsapp-sync')}
                onNavigateToBoq={() => handleSelectErpTab('boq')}
                onNavigateToFinance={() => handleSelectErpTab('finance')}
                onNavigateToScheduling={() => handleSelectErpTab('scheduling')}
                onLoadDemoData={handleLoadDemoData}
                onResetData={handleResetData}
                onAddProject={handleAddProject}
              />
            )}

            {activeTab === 'projects' && (
              <ProjectsView
                easyMode={easyMode}
                projects={projects}
                onProjectsChange={(updated) => setProjects(updated)}
                onSelectProjectForCustomerView={() => handleSelectErpTab('customer-portal')}
                autoOpenCreateModal={activeActionModal === 'projects'}
                onModalConsumed={() => setActiveActionModal(null)}
              />
            )}

            {activeTab === 'workforce' && (
              <WorkforceView
                easyMode={easyMode}
                autoOpenAddModal={activeActionModal === 'workforce'}
                onModalConsumed={() => setActiveActionModal(null)}
              />
            )}

            {activeTab === 'inventory' && (
              <InventoryView
                easyMode={easyMode}
                autoOpenAddModal={activeActionModal === 'inventory'}
                onModalConsumed={() => setActiveActionModal(null)}
              />
            )}

            {activeTab === 'procurement' && (
              <ProcurementView
                autoOpenCreateModal={activeActionModal === 'procurement'}
                onModalConsumed={() => setActiveActionModal(null)}
              />
            )}

            {activeTab === 'finance' && (
              <FinanceView
                autoOpenCreateModal={activeActionModal === 'finance'}
                onModalConsumed={() => setActiveActionModal(null)}
              />
            )}

            {activeTab === 'boq' && (
              <BOQEstimatorView
                onCreateProject={(newP) => {
                  handleAddProject(newP);
                  handleSelectErpTab('projects');
                }}
              />
            )}

            {activeTab === 'siteops' && <SiteOperationsView />}

            {activeTab === 'quality' && <QualitySafetyView />}

            {activeTab === 'scheduling' && <SchedulingView />}

            {activeTab === 'crm' && <CRMView />}

            {activeTab === 'customer-portal' && <CustomerPortalView project={projects[0]} />}

            {activeTab === 'mobile-app' && <MobileSimulatorView />}

            {(activeTab === 'import-center' || activeTab === 'data-import') && (
              <DataImportCenterView onAddProject={handleAddProject} />
            )}

            {activeTab === 'whatsapp-sync' && (
              <WhatsAppSyncView
                projects={projects}
                onProjectCreated={(newP) => setProjects([newP, ...projects])}
              />
            )}

            {activeTab === 'references' && <ReferenceGalleryView />}

            {![
              'dashboard',
              'projects',
              'workforce',
              'inventory',
              'procurement',
              'finance',
              'boq',
              'siteops',
              'quality',
              'scheduling',
              'crm',
              'customer-portal',
              'mobile-app',
              'import-center',
              'data-import',
              'whatsapp-sync',
              'references',
            ].includes(activeTab) && (
              <DashboardView
                projects={projects}
                onNavigateToProjects={() => handleSelectErpTab('projects')}
                onNavigateToWorkforce={() => handleSelectErpTab('workforce')}
                onNavigateToInventory={() => handleSelectErpTab('inventory')}
                onNavigateToBoq={() => handleSelectErpTab('boq')}
                onNavigateToFinance={() => handleSelectErpTab('finance')}
                onNavigateToScheduling={() => handleSelectErpTab('scheduling')}
                onLoadDemoData={handleLoadDemoData}
                onResetData={handleResetData}
                onAddProject={handleAddProject}
              />
            )}
            </Suspense>
          </div>
        </main>

        {/* Docked Workspace Switchers back to Command Inbox / Field Studio */}
        <footer
          className="shrink-0 border-t px-3 sm:px-6 py-2 flex items-center justify-end gap-1.5 sm:gap-2"
          style={{
            backgroundColor: 'var(--vt-surface)',
            borderColor: 'var(--vt-border)',
          }}
        >
          <button
            type="button"
            onClick={() => handleSetWorkspaceMode('command')}
            className="vt-tactile px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-semibold tracking-wide cursor-pointer flex items-center gap-1.5 border"
            style={{
              backgroundColor: 'var(--vt-bg)',
              color: 'var(--vt-ink)',
              borderColor: 'var(--vt-border-strong)',
            }}
          >
            <span className="sm:hidden">Command</span>
            <span className="hidden sm:inline">Command Brief</span>
          </button>
          <button
            type="button"
            onClick={() => handleSetWorkspaceMode('user', 'Supervisor')}
            className="vt-tactile vt-accent-btn px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-[11px] sm:text-xs font-semibold tracking-wide cursor-pointer flex items-center gap-1.5 border"
            style={{
              backgroundColor: 'var(--vt-accent)',
              color: 'var(--vt-accent-ink)',
              borderColor: 'var(--vt-border-strong)',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="8" r="4" />
              <path d="M5 20a7 7 0 0 1 14 0" />
            </svg>
            <span className="sm:hidden">Field</span>
            <span className="hidden sm:inline">Field Studio</span>
          </button>
          {(auth.lockEnabled || auth.supabaseSignedIn) && (
            <button
              type="button"
              onClick={() => void handleLockAndSignOut()}
              className="vt-tactile px-3.5 py-1.5 sm:py-2 rounded-full text-xs font-semibold tracking-wide cursor-pointer flex items-center gap-1.5 border"
              style={{
                backgroundColor: 'var(--vt-bg)',
                color: 'var(--vt-ink)',
                borderColor: 'var(--vt-border-strong)',
              }}
            >
              <span>{auth.supabaseSignedIn ? 'Sign Out' : 'Lock'}</span>
            </button>
          )}
        </footer>
      </div>

      {/* Supabase Live Settings & Schema Modal */}
      <Suspense fallback={null}>
        <SupabaseModal
          isOpen={isSupabaseModalOpen}
          onClose={() => setIsSupabaseModalOpen(false)}
          onConnectionChange={() => {
            syncSupabaseAuthListener();
            stopFieldOpsRealtime();
            startFieldOpsRealtime();
            void refreshProjectsFromDb();
            void syncFromSupabase();
          }}
        />
      </Suspense>

      {/* AI Copilot Drawer */}
      <Suspense fallback={null}>
        <AICopilotDrawer
          isOpen={isAiOpen}
          onClose={() => setIsAiOpen(false)}
          onNavigateToBoq={() => {
            setIsAiOpen(false);
            handleSelectErpTab('boq');
          }}
        />
      </Suspense>

      {/* Quick Action Modal */}
      <Suspense fallback={null}>
        <QuickCreateModal
          isOpen={isQuickCreateOpen}
          onClose={() => setIsQuickCreateOpen(false)}
          onSelectAction={handleSelectQuickAction}
        />
      </Suspense>

      {authModal}
    </div>
  );
  };

  return (
    <LanguageProvider lang={fieldLang} onChangeLang={handleSelectFieldLang}>
      {renderWorkspace()}
    </LanguageProvider>
  );
};

export default App;
