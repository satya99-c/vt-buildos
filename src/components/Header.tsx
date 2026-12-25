import React, { useState, useEffect, useRef } from 'react';
import {
  Search,
  Database,
  Sparkles,
  Plus,
  CloudSun,
  HardHat,
  FolderKanban,
  Users2,
  Boxes,
  ReceiptIndianRupee,
  Calculator,
  MessageSquare,
  ShieldAlert,
  ArrowRight,
  X,
  Sun,
  Moon,
  Menu,
  Eye,
} from 'lucide-react';
import { Organization, UserProfile, Project } from '../types';
import { getSupabaseCredentials } from '../lib/supabase';
import { useFieldOps } from '../lib/fieldOpsStore';
import { LANGUAGE_OPTIONS, useLanguage } from '../i18n';

interface HeaderProps {
  currentOrg: Organization;
  user: UserProfile;
  projects?: Project[];
  theme?: 'dark' | 'light';
  onToggleTheme?: () => void;
  easyMode?: boolean;
  onToggleEasyMode?: () => void;
  onOpenQuickCreate: () => void;
  onOpenAiAssistant: () => void;
  onOpenSupabaseModal: () => void;
  onNavigateTab?: (tabId: string) => void;
  onOpenMobileMenu?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentOrg,
  user,
  projects = [],
  theme = 'dark',
  onToggleTheme,
  easyMode = false,
  onToggleEasyMode,
  onOpenQuickCreate,
  onOpenAiAssistant,
  onOpenSupabaseModal,
  onNavigateTab,
  onOpenMobileMenu,
}) => {
  const { url, key } = getSupabaseCredentials();
  const isConnected = Boolean(url && key);
  const ops = useFieldOps();
  const { lang, setLang, t } = useLanguage();

  const [searchQuery, setSearchQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  // Ctrl+K / Cmd+K keyboard shortcut
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
        setIsOpen(true);
      } else if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Click outside to close
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Search categories
  const searchableModules = [
    { id: 'projects', label: 'Projects & Portfolio', category: 'Module', icon: FolderKanban, desc: 'WBS, building types & site progress' },
    { id: 'workforce', label: 'Workforce & Wages', category: 'Module', icon: Users2, desc: 'Muster roll, site attendance & wages' },
    { id: 'inventory', label: 'Inventory & Materials', category: 'Module', icon: Boxes, desc: 'Cement, steel, stock balances & issues' },
    { id: 'boq', label: 'BOQ & Cost Estimator', category: 'Module', icon: Calculator, desc: 'IS 456 quantities & client quotations' },
    { id: 'finance', label: 'Finance & Audited Ledger', category: 'Module', icon: ReceiptIndianRupee, desc: 'Double-entry journal & cash flows' },
    { id: 'siteops', label: 'Daily Site Operations & Voice AI', category: 'Module', icon: HardHat, desc: 'Voice-to-Report & daily activities' },
    { id: 'quality', label: 'Quality Assurance & HSE', category: 'Module', icon: ShieldAlert, desc: 'Inspections, cube strength & defects' },
    { id: 'whatsapp-sync', label: 'WhatsApp Autonomous Sync', category: 'Integration', icon: MessageSquare, desc: 'Bidirectional phone updates & AI query bot' },
  ];

  const q = searchQuery.trim().toLowerCase();

  const filteredProjects = projects
    .filter((p) => !q || p.name.toLowerCase().includes(q) || p.location.toLowerCase().includes(q))
    .map((p) => ({
      id: 'projects',
      label: p.name,
      category: 'Project',
      icon: FolderKanban,
      desc: `${p.location} · Budget ₹${(p.budget / 10000000).toFixed(2)} Cr · ${p.status}`,
    }));

  const filteredModules = searchableModules.filter(
    (m) => !q || m.label.toLowerCase().includes(q) || m.desc.toLowerCase().includes(q)
  );

  const filteredMaterials = ops.materials
    .filter((m) => !q || m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q))
    .slice(0, q ? 8 : 3)
    .map((m) => ({
      id: 'inventory',
      label: m.name,
      category: m.closingStock <= m.minSafetyLevel ? 'Low Stock' : 'Material',
      icon: Boxes,
      desc: `${m.closingStock} ${m.unit} in stock · Min ${m.minSafetyLevel}`,
    }));

  const filteredWorkers = q
    ? ops.workers
        .filter(
          (w) =>
            w.name.toLowerCase().includes(q) ||
            w.role.toLowerCase().includes(q) ||
            w.category.toLowerCase().includes(q)
        )
        .slice(0, 5)
        .map((w) => ({
          id: 'workforce',
          label: w.name,
          category: 'Worker',
          icon: Users2,
          desc: `${w.role} · ₹${w.dailyWage}/day · Status: ${w.status}`,
        }))
    : [];

  const filteredPOs = q
    ? ops.purchaseOrders
        .filter(
          (po) =>
            po.supplier.toLowerCase().includes(q) ||
            (po.poNumber || po.id).toLowerCase().includes(q) ||
            (po.item || '').toLowerCase().includes(q)
        )
        .slice(0, 5)
        .map((po) => ({
          id: 'procurement',
          label: `${po.poNumber || po.id} · ${po.supplier}`,
          category: 'PO',
          icon: ReceiptIndianRupee,
          desc: `${po.item || po.category || 'Order'} · ₹${(po.totalAmount ?? po.amount ?? 0).toLocaleString('en-IN')} · ${po.status}`,
        }))
    : [];

  const filteredProposals = q
    ? ops.boqProposals
        .filter(
          (b) =>
            b.projectName.toLowerCase().includes(q) ||
            b.clientName.toLowerCase().includes(q) ||
            b.refCode.toLowerCase().includes(q)
        )
        .slice(0, 5)
        .map((b) => ({
          id: 'boq',
          label: `${b.refCode} · ${b.projectName}`,
          category: 'BOQ Quote',
          icon: Calculator,
          desc: `${b.clientName} · ${b.totalBuiltUpArea.toLocaleString('en-IN')} sq.ft · ₹${b.grandTotal.toLocaleString('en-IN')}`,
        }))
    : [];

  const filteredHazards = q
    ? ops.hazards
        .filter((h) => h.label.toLowerCase().includes(q) || (h.note || '').toLowerCase().includes(q))
        .slice(0, 4)
        .map((h) => ({
          id: 'quality',
          label: h.label,
          category: `Safety · ${h.status}`,
          icon: ShieldAlert,
          desc: `${h.site}${h.note ? ` · ${h.note}` : ''}`,
        }))
    : [];

  const allResults = [
    ...filteredProjects,
    ...filteredPOs,
    ...filteredProposals,
    ...filteredWorkers,
    ...filteredMaterials,
    ...filteredHazards,
    ...filteredModules,
  ];

  const handleSelectResult = (tabId: string) => {
    setIsOpen(false);
    setSearchQuery('');
    if (onNavigateTab) {
      onNavigateTab(tabId);
    }
  };

  return (
    <header className="h-16 border-b border-white/5 bg-[#090D16] px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-3 sticky top-0 z-30">
      {/* Mobile Sidebar Hamburger */}
      {onOpenMobileMenu && (
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden p-2 rounded-xl bg-[#0E1424] border border-white/10 text-slate-200 hover:text-white shrink-0 cursor-pointer"
        >
          <Menu className="w-4 h-4" />
        </button>
      )}

      {/* Search Bar with Live Dropdown */}
      <div ref={containerRef} className="relative flex-1 min-w-0 max-w-xl">
        <div className="relative w-full">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onFocus={() => setIsOpen(true)}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setIsOpen(true);
            }}
            placeholder={
              easyMode || lang !== 'en'
                ? t.header.searchSimplePlaceholder
                : 'Search projects, materials, workers…'
            }
            className={`w-full bg-[#0E1424] border border-white/10 rounded-2xl pl-9 ${
              easyMode ? 'pr-9 py-2.5 text-sm' : 'pr-9 2xl:pr-14 py-2 text-xs'
            } text-white placeholder-slate-400 focus:outline-none focus:border-cyan-400 transition-all truncate`}
          />
          {searchQuery ? (
            <button
              onClick={() => {
                setSearchQuery('');
                searchInputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            !easyMode && (
              <kbd className="hidden 2xl:inline-block absolute right-3 top-1/2 -translate-y-1/2 text-[10px] bg-[#070B14] text-slate-400 border border-white/10 px-2 py-0.5 rounded-lg font-mono">
                ⌘K
              </kbd>
            )
          )}
        </div>

        {/* Live Search Results Dropdown */}
        {isOpen && (
          <div className="absolute left-0 right-0 top-full mt-2 bg-[#090D16] border border-white/10 rounded-3xl shadow-2xl overflow-hidden z-50 p-2 space-y-1 text-xs">
            <div className="px-3 py-1.5 text-[10px] uppercase font-mono font-bold text-slate-400 border-b border-white/5 flex items-center justify-between">
              <span>{searchQuery ? `Search Results for "${searchQuery}"` : 'Quick Navigation & Shortcuts'}</span>
              <span>{allResults.length} matches</span>
            </div>

            <div className="max-h-72 overflow-y-auto space-y-1 p-1">
              {allResults.length === 0 ? (
                <div className="p-6 text-center text-slate-400">
                  No matches found for "{searchQuery}". Try searching for "Skyline", "Cement", "BOQ", or "Wages".
                </div>
              ) : (
                allResults.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={idx}
                      onClick={() => handleSelectResult(item.id)}
                      className="w-full p-2.5 rounded-2xl hover:bg-[#0E1424] flex items-center justify-between text-left transition cursor-pointer group"
                    >
                      <div className="flex items-center gap-3">
                        <div className="p-2 rounded-xl bg-[#070B14] border border-white/5 text-cyan-400 group-hover:border-cyan-500/40 transition">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div>
                          <div className="font-bold text-white group-hover:text-cyan-300 transition-colors">
                            {item.label}
                          </div>
                          <div className="text-[11px] text-slate-400">
                            {item.desc}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400">
                          {item.category}
                        </span>
                        <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-cyan-400 transition" />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>

      {/* Right Tools & Status */}
      <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
        {/* Weather & Site Live Status */}
        {!easyMode && (
          <div className="hidden 2xl:flex items-center gap-2 px-3 py-1.5 rounded-2xl bg-[#0E1424] border border-white/10 text-xs text-slate-300">
            <CloudSun className="w-4 h-4 text-amber-400" />
            <span className="font-semibold text-white">29°C</span>
            <span className="text-slate-400">Kakinada</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 ml-1"></span>
            <span className="text-[11px] text-emerald-400 font-medium">Sites Active</span>
          </div>
        )}

        {/* Supabase Connection Button / Badge */}
        {!easyMode && (
          <button
            onClick={onOpenSupabaseModal}
            aria-label={isConnected ? 'Database Live' : 'Connect Database'}
            className={`flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-2xl border text-xs font-semibold transition cursor-pointer ${
              isConnected
                ? 'bg-[#102422] border-emerald-500/40 text-emerald-300 hover:bg-[#14302d]'
                : 'bg-[#261E14] border-amber-500/40 text-amber-300 hover:bg-[#332819]'
            }`}
          >
            <Database className={`w-3.5 h-3.5 ${isConnected ? 'text-emerald-400' : 'text-amber-400'}`} />
            <span className="w-1.5 h-1.5 rounded-full bg-current hidden sm:inline-block"></span>
            <span className="hidden sm:inline">{isConnected ? 'Database Live' : 'Connect DB'}</span>
          </button>
        )}

        {/* Native-script Language Switcher */}
        <div
          role="group"
          aria-label={t.header.languageSwitcherLabel}
          className="hidden sm:flex items-center gap-0.5 p-0.5 rounded-xl sm:rounded-2xl bg-[#0E1424] border border-white/10 shrink-0"
        >
          {LANGUAGE_OPTIONS.map((opt) => {
            const active = lang === opt.code;
            return (
              <button
                key={opt.code}
                type="button"
                data-lang={opt.code}
                aria-pressed={active}
                onClick={() => setLang(opt.code)}
                className={`px-2 py-1.5 rounded-lg sm:rounded-xl text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                  easyMode ? 'min-h-[38px] px-2.5' : ''
                } ${
                  active
                    ? 'bg-emerald-600 text-white font-bold shadow-xs'
                    : 'text-slate-300 hover:text-white'
                }`}
                title={opt.nativeLabel}
              >
                {opt.shortLabel}
              </button>
            );
          })}
        </div>

        {/* Easy Mode Toggle */}
        {onToggleEasyMode && (
          <button
            type="button"
            onClick={onToggleEasyMode}
            aria-pressed={easyMode}
            aria-label="Toggle Easy Mode"
            title={easyMode ? 'Switch back to Full ERP view' : 'Switch to simple Easy Mode navigation'}
            className={`flex items-center gap-1.5 ${
              easyMode
                ? 'min-h-[44px] px-3.5 bg-emerald-600 border-emerald-500 text-white'
                : 'px-2.5 sm:px-3 py-2 sm:py-1.5 bg-[#0E1424] border-white/10 text-slate-300 hover:border-cyan-500/40'
            } rounded-xl sm:rounded-2xl border text-xs font-semibold transition cursor-pointer whitespace-nowrap`}
          >
            <Eye className="w-3.5 h-3.5 shrink-0" />
            <span className="hidden md:inline">
              {easyMode ? t.header.easyModeOn : t.header.easyModeOff}
            </span>
          </button>
        )}

        {/* Theme Mode Toggle (Dark / Light) */}
        {onToggleTheme && (
          <button
            onClick={onToggleTheme}
            title={theme === 'light' ? 'Switch to Dark Theme' : 'Switch to Light Theme'}
            aria-label="Toggle Theme"
            className={`flex items-center gap-1.5 ${
              easyMode ? 'min-h-[44px] px-3.5' : 'px-2.5 sm:px-3 py-2 sm:py-1.5'
            } rounded-xl sm:rounded-2xl bg-[#0E1424] border border-white/10 text-xs font-semibold text-slate-300 hover:text-cyan-400 hover:border-cyan-500/40 transition cursor-pointer whitespace-nowrap`}
          >
            {theme === 'light' ? (
              <>
                <Moon className="w-3.5 h-3.5 text-cyan-600" />
                <span className={`hidden md:inline text-[11px] ${lang !== 'en' ? 'font-sans' : 'font-mono'}`}>
                  {easyMode || lang !== 'en' ? t.header.dark : 'Dark'}
                </span>
              </>
            ) : (
              <>
                <Sun className="w-3.5 h-3.5 text-amber-400" />
                <span className={`hidden md:inline text-[11px] ${lang !== 'en' ? 'font-sans' : 'font-mono'}`}>
                  {easyMode || lang !== 'en' ? t.header.light : 'Light'}
                </span>
              </>
            )}
          </button>
        )}

        {/* AI Copilot Button */}
        {!easyMode && (
          <button
            onClick={onOpenAiAssistant}
            aria-label="Open BuildOS AI Assistant"
            className="flex items-center gap-1.5 px-2.5 sm:px-3.5 py-2 sm:py-1.5 rounded-xl sm:rounded-2xl bg-[#0E1424] border border-cyan-400/30 text-cyan-300 text-xs font-semibold hover:border-cyan-400 hover:bg-[#141C30] transition cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">BuildOS AI</span>
          </button>
        )}

        {/* Quick Action Button */}
        <button
          onClick={onOpenQuickCreate}
          aria-label="Quick Action"
          className={`flex items-center gap-1.5 ${
            easyMode ? 'min-h-[48px] px-4 text-sm' : 'px-2.5 sm:px-4 py-2 text-xs'
          } rounded-xl sm:rounded-2xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold shadow-sm transition cursor-pointer whitespace-nowrap`}
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span className="hidden sm:inline">
            {easyMode || lang !== 'en' ? t.header.quickAction : 'Quick Action'}
          </span>
        </button>
      </div>
    </header>
  );
};
