import React, { useEffect, useState } from 'react';
import {
  Building2,
  LayoutDashboard,
  FolderKanban,
  Users2,
  Boxes,
  ShoppingCart,
  ReceiptIndianRupee,
  Calculator,
  HardHat,
  ShieldAlert,
  CalendarDays,
  UserCheck,
  Smartphone,
  FileSpreadsheet,
  Building,
  Image as ImageIcon,
  MessageSquare,
  Sun,
  Moon,
  X,
  ChevronDown,
  ChevronRight,
  Wrench,
  Camera,
  HelpCircle,
} from 'lucide-react';
import { Organization, TenantId, UserRole } from '../types';
import { useFieldOps } from '../lib/fieldOpsStore';
import { AtelierSelect } from './AtelierSelect';
import { SpeakButton } from './SpeakButton';
import { useLanguage } from '../i18n';

interface SidebarProps {
  currentOrg: Organization;
  organizations: Organization[];
  onSelectOrg: (id: TenantId) => void;
  currentRole: UserRole;
  onSelectRole: (role: UserRole) => void;
  activeTab: string;
  onSelectTab: (tab: string) => void;
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  easyMode?: boolean;
  onToggleEasyMode?: () => void;
  projectsCount?: number;
  isOpenMobile?: boolean;
  onCloseMobile?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentOrg,
  organizations,
  onSelectOrg,
  currentRole,
  onSelectRole,
  activeTab,
  onSelectTab,
  theme = 'dark',
  onToggleTheme,
  easyMode = false,
  onToggleEasyMode,
  projectsCount,
  isOpenMobile = false,
  onCloseMobile,
}) => {
  const ops = useFieldOps();
  const { lang, t } = useLanguage();

  useEffect(() => {
    if (!isOpenMobile || !onCloseMobile) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpenMobile, onCloseMobile]);
  const DEV_TOOLS_KEY = 'vt_dev_tools_open_v1';
  const isDevTabActive = activeTab === 'mobile-app' || activeTab === 'references';
  const [devToolsOpen, setDevToolsOpen] = useState<boolean>(() => {
    if (isDevTabActive) return true;
    try {
      return typeof window !== 'undefined' && window.localStorage.getItem(DEV_TOOLS_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (isDevTabActive && !devToolsOpen) {
      setDevToolsOpen(true);
    }
  }, [isDevTabActive, devToolsOpen]);

  const toggleDevTools = () => {
    setDevToolsOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(DEV_TOOLS_KEY, String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const roles: UserRole[] = [
    'Owner',
    'Site Engineer',
    'Supervisor',
    'Customer',
    'Supplier',
  ];

  const navSections = [
    {
      title: 'CORE PLATFORM',
      items: [
        { id: 'dashboard', label: 'Executive Dashboard', icon: LayoutDashboard, badge: 'WBS' },
        { id: 'projects', label: 'Projects & Portfolio', icon: FolderKanban, count: projectsCount ?? currentOrg.activeProjectsCount },
        { id: 'workforce', label: 'Workforce & Wages', icon: Users2, badge: 'Muster' },
        { id: 'inventory', label: 'Inventory & Materials', icon: Boxes, badge: 'Ledger' },
        { id: 'procurement', label: 'Procurement & Orders', icon: ShoppingCart, badge: 'RFQ' },
        { id: 'finance', label: 'Finance & Audited Ledger', icon: ReceiptIndianRupee, badge: '₹ GAAP' },
      ],
    },
    {
      title: 'OPERATIONS & ENGINEERING',
      items: [
        { id: 'boq', label: 'BOQ & Cost Estimator', icon: Calculator, badge: 'IS 456' },
        { id: 'siteops', label: 'Site Operations & AI Voice', icon: HardHat, badge: 'AI Voice' },
        { id: 'quality', label: 'Quality & Safety', icon: ShieldAlert, badge: 'HSE' },
        { id: 'scheduling', label: 'Scheduling & Timeline', icon: CalendarDays },
        { id: 'crm', label: 'CRM & Client Pipeline', icon: UserCheck, count: ops.leads.length },
      ],
    },
    {
      title: 'PORTALS & UTILITIES',
      items: [
        { id: 'whatsapp-sync', label: 'WhatsApp Autonomous Sync', icon: MessageSquare, badge: 'Live Bot' },
        { id: 'customer-portal', label: 'Customer Portal', icon: Building, badge: 'Escrow' },
        { id: 'import-center', label: 'Data Import Center', icon: FileSpreadsheet, badge: 'CSV / Excel' },
      ],
    },
  ];

  const devToolsItems = [
    { id: 'mobile-app', label: 'Site Engineer Mobile App', icon: Smartphone, badge: 'Demo' },
    { id: 'references', label: 'Reference Blueprints', icon: ImageIcon, badge: '8 Designs' },
  ];

  const easyNavItems = [
    { id: 'dashboard', label: t.nav.work, icon: HardHat },
    { id: 'workforce', label: t.nav.workers, icon: Users2 },
    { id: 'inventory', label: t.nav.materials, icon: Boxes },
    { id: 'siteops', label: t.nav.photos, icon: Camera },
    { id: 'whatsapp-sync', label: t.nav.help, icon: HelpCircle },
  ];

  return (
    <>
      {isOpenMobile && (
        <div
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs lg:hidden"
          aria-hidden="true"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] transform transition-transform duration-200 ease-out lg:relative lg:z-40 lg:w-68 lg:translate-x-0 bg-[#070B14] border-r border-slate-800/80 flex flex-col h-screen select-none shrink-0 backdrop-blur-xl ${
          isOpenMobile ? 'translate-x-0 shadow-2xl' : '-translate-x-full'
        }`}
      >
        {/* Brand & Platform Header */}
        <div className="p-4 border-b border-slate-800/80 bg-[#0C111E]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-[#141C2E] border border-cyan-400/40 flex items-center justify-center shrink-0">
                <Building2 className="w-5 h-5 text-cyan-400" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="vt-display font-medium text-lg tracking-tight text-white">VT BuildOS</span>
                  {!easyMode && (
                    <span className="text-[9px] px-2 py-0.5 font-bold rounded-lg border" style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)', borderColor: 'transparent' }}>ERP</span>
                  )}
                </div>
                <p className="text-[11px] text-slate-400 font-medium truncate">
                  {easyMode ? t.nav.simpleSubtitle : 'Construction Management OS'}
                </p>
              </div>
            </div>
            {onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                aria-label="Close navigation menu"
                className="lg:hidden p-2 rounded-xl bg-[#111726] border border-slate-700/60 text-slate-300 hover:text-white cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {!easyMode && (
            <>
              {/* Tenant Selector */}
              <div className="mt-3.5 pt-3 border-t border-slate-800/60">
                <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1">
                  Active Tenant / Company
                </label>
                <AtelierSelect<TenantId>
                  size="sm"
                  ariaLabel="Active Tenant"
                  value={currentOrg.id}
                  onChange={onSelectOrg}
                  options={organizations.map((org) => ({
                    value: org.id,
                    label: org.name,
                    sublabel: org.plan,
                  }))}
                />
              </div>

              {/* Role Switcher */}
              <div className="mt-2.5">
                <label className="text-[10px] uppercase tracking-wider text-slate-400 font-bold block mb-1">
                  Simulate Role (RBAC)
                </label>
                <AtelierSelect<UserRole>
                  size="sm"
                  ariaLabel="Simulate Role"
                  value={currentRole}
                  onChange={onSelectRole}
                  options={roles.map((r) => ({ value: r, label: `Role: ${r}` }))}
                />
              </div>
            </>
          )}
        </div>

        {/* Navigation Links */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-4">
          {easyMode ? (
            <nav aria-label="Simple site navigation" className="space-y-2.5 pt-1">
              {easyNavItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <div key={item.id} className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onSelectTab(item.id);
                        onCloseMobile?.();
                      }}
                      className={`flex-1 min-w-0 min-h-[54px] flex items-center gap-3.5 px-4 rounded-2xl text-sm font-bold transition-all cursor-pointer border ${
                        isActive
                          ? 'bg-[#141C2E] text-cyan-300 border-cyan-400/50'
                          : 'text-slate-200 border-transparent hover:bg-[#111726]'
                      }`}
                    >
                      <Icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                      <span className="truncate">{item.label}</span>
                    </button>
                    <SpeakButton
                      text={item.label}
                      label={t.audio.listenTo(item.label)}
                      size="sm"
                      className="w-10 h-10 rounded-xl"
                    />
                  </div>
                );
              })}
            </nav>
          ) : (
            <>
              {navSections.map((section) => (
                <div key={section.title}>
                  <div className="text-[10px] font-bold text-slate-400 px-3 py-1 uppercase tracking-wider">
                    {section.title}
                  </div>
                  <div className="space-y-1 mt-1">
                    {section.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            onSelectTab(item.id);
                            onCloseMobile?.();
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-semibold transition-all cursor-pointer ${
                            isActive
                              ? 'bg-[#141C2E] text-cyan-300 border border-cyan-400/40 font-bold'
                              : 'text-slate-400 hover:text-slate-200 hover:bg-[#111726]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                            <span>{item.label}</span>
                          </div>
                          {item.badge && (
                            <span
                              className={`text-[9px] px-2 py-0.5 rounded-xl font-mono font-medium whitespace-nowrap shrink-0 ${
                                isActive
                                  ? 'bg-cyan-400 text-slate-950 font-bold'
                                  : 'bg-[#141C2E] text-slate-400 border border-slate-700/60'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                          {item.count !== undefined && (
                            <span className="text-[10px] bg-[#141C2E] text-cyan-400 font-mono px-2 py-0.5 rounded-xl border border-slate-700/60">
                              {item.count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Collapsible Developer & Demo Tools */}
              <div className="pt-2 border-t border-slate-800/60">
                <button
                  type="button"
                  onClick={toggleDevTools}
                  aria-expanded={devToolsOpen}
                  aria-controls="sidebar-dev-tools"
                  className="w-full flex items-center justify-between px-3 py-1.5 rounded-xl text-[10px] font-bold text-slate-400 hover:text-slate-200 uppercase tracking-wider cursor-pointer transition-colors"
                >
                  <span className="flex items-center gap-1.5">
                    <Wrench className="w-3 h-3" />
                    <span>Developer &amp; Demo Tools</span>
                  </span>
                  {devToolsOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
                </button>
                {devToolsOpen && (
                  <div id="sidebar-dev-tools" className="space-y-1 mt-1">
                    {devToolsItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            onSelectTab(item.id);
                            onCloseMobile?.();
                          }}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-2xl text-xs font-semibold transition-all cursor-pointer ${
                            isActive
                              ? 'bg-[#141C2E] text-cyan-300 border border-cyan-400/40 font-bold'
                              : 'text-slate-400 hover:text-slate-200 hover:bg-[#111726]'
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <Icon className={`w-4 h-4 ${isActive ? 'text-cyan-400' : 'text-slate-400'}`} />
                            <span>{item.label}</span>
                          </div>
                          <span
                            className={`text-[9px] px-2 py-0.5 rounded-xl font-mono font-medium whitespace-nowrap shrink-0 ${
                              isActive
                                ? 'bg-cyan-400 text-slate-950 font-bold'
                                : 'bg-[#141C2E] text-slate-400 border border-slate-700/60'
                            }`}
                          >
                            {item.badge}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Switch back to Full ERP when Easy Mode is ON */}
        {easyMode && onToggleEasyMode && (
          <div className="px-3 pt-2 bg-[#090D16] border-t border-slate-800/80">
            <button
              type="button"
              onClick={onToggleEasyMode}
              className="w-full min-h-[48px] px-4 rounded-xl bg-[#0E1424] border border-white/10 hover:border-cyan-400/40 text-xs font-semibold text-slate-200 hover:text-white transition cursor-pointer"
            >
              {t.nav.switchToFullErp}
            </button>
          </div>
        )}

        {/* Theme Switcher in Sidebar */}
        {onToggleTheme && (
          <div className={`px-3 py-2 ${easyMode ? 'bg-[#090D16]' : 'border-t border-slate-800/80 bg-[#090D16]'}`}>
            <button
              onClick={onToggleTheme}
              className={`w-full flex items-center justify-between px-3 ${
                easyMode ? 'min-h-[48px]' : 'py-2'
              } rounded-xl bg-[#0E1424] border border-white/5 hover:border-cyan-400/30 text-xs text-slate-300 hover:text-white transition cursor-pointer`}
            >
              <span className="flex items-center gap-2">
                {theme === 'light' ? (
                  <Sun className="w-3.5 h-3.5 text-amber-500" />
                ) : (
                  <Moon className="w-3.5 h-3.5 text-cyan-400" />
                )}
                <span className="text-[11px] font-medium">
                  {theme === 'light'
                    ? lang !== 'en'
                      ? t.nav.lightTheme
                      : 'Light Theme'
                    : lang !== 'en'
                      ? t.nav.darkTheme
                      : 'Dark Theme'}
                </span>
              </span>
              <span
                className={`text-[10px] ${
                  lang !== 'en' ? 'font-sans' : 'font-mono'
                } px-2 py-0.5 rounded-lg bg-[#141C2E] text-cyan-400 border border-white/5`}
              >
                {theme === 'light'
                  ? lang !== 'en'
                    ? t.nav.switchDark
                    : 'Switch Dark'
                  : lang !== 'en'
                    ? t.nav.switchLight
                    : 'Switch Light'}
              </span>
            </button>
          </div>
        )}

        {/* Footer Info */}
        <div className="p-3 border-t border-slate-800/80 bg-[#0C111E] text-[11px] text-slate-400 flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
            <span className={easyMode ? 'text-slate-300 font-medium' : 'font-mono text-slate-300 font-medium'}>
              {easyMode ? t.nav.savedOnDevice : 'PostgreSQL RLS Active'}
            </span>
          </div>
          {!easyMode && <span className="font-mono text-cyan-400 text-[10px]">v1.0.4-prod</span>}
        </div>
      </aside>
    </>
  );
};
