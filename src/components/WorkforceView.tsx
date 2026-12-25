import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Users2,
  Plus,
  X,
  Calendar,
  UserPlus,
  LayoutGrid,
  Table2,
  CheckCircle2,
  Clock,
  XCircle,
  IndianRupee,
  HardHat,
  Hammer,
  Wrench,
  Zap,
  Paintbrush,
  User,
} from 'lucide-react';
import { useFieldOps, fieldOpsActions } from '../lib/fieldOpsStore';
import { getWorkerInitials } from '../lib/visualUiHelpers';
import { SpeakButton } from './SpeakButton';
import { useLanguage } from '../i18n';

interface WorkforceViewProps {
  easyMode?: boolean;
  autoOpenAddModal?: boolean;
  onModalConsumed?: () => void;
}

const ROLE_ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  mason: HardHat,
  carpenter: Hammer,
  'bar bender': Wrench,
  plumber: Wrench,
  electrician: Zap,
  painter: Paintbrush,
};

function getRoleIcon(role: string): React.ComponentType<{ className?: string }> {
  const key = role.trim().toLowerCase();
  for (const [match, Icon] of Object.entries(ROLE_ICONS)) {
    if (key.includes(match)) return Icon;
  }
  return User;
}

export const WorkforceView: React.FC<WorkforceViewProps> = ({
  easyMode = false,
  autoOpenAddModal,
  onModalConsumed,
}) => {
  const ops = useFieldOps();
  const { t } = useLanguage();
  const workers = ops.workers;
  const [selectedSite] = useState<string>('All');
  const [searchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'visual' | 'table'>(easyMode ? 'visual' : 'table');

  useEffect(() => {
    setViewMode(easyMode ? 'visual' : 'table');
  }, [easyMode]);

  // Date Range Selector
  const [dateRangePreset, setDateRangePreset] = useState<'today' | 'week' | 'month' | 'custom'>('month');
  const [startDate, setStartDate] = useState('2026-11-01');
  const [endDate, setEndDate] = useState('2026-11-21');

  // New worker modal state
  const [showAddModal, setShowAddModal] = useState(false);

  useEffect(() => {
    if (autoOpenAddModal) {
      setShowAddModal(true);
      if (onModalConsumed) onModalConsumed();
    }
  }, [autoOpenAddModal, onModalConsumed]);

  useEffect(() => {
    if (!showAddModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAddModal(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showAddModal]);

  const [newWorkerName, setNewWorkerName] = useState('');
  const [newWorkerRole, setNewWorkerRole] = useState('Mason');
  const [newWorkerWage, setNewWorkerWage] = useState<number>(0); // default 0 with manual typing
  const [newWorkerSite, setNewWorkerSite] = useState(ops.siteName);

  const handleApplyPreset = (preset: 'today' | 'week' | 'month') => {
    setDateRangePreset(preset);
    const today = '2026-11-21';
    if (preset === 'today') {
      setStartDate(today);
      setEndDate(today);
    } else if (preset === 'week') {
      setStartDate('2026-11-15');
      setEndDate(today);
    } else if (preset === 'month') {
      setStartDate('2026-11-01');
      setEndDate(today);
    }
  };

  const handleToggleStatus = (workerId: string, newStatus: 'P' | 'A' | 'H') => {
    fieldOpsActions.setWorkerStatus(workerId, newStatus, 'HR / Muster');
  };

  const handleAddWorker = () => {
    if (!newWorkerName.trim()) return;
    const wageVal = Number(newWorkerWage) || 0;
    fieldOpsActions.addWorker({
      name: newWorkerName.trim(),
      role: newWorkerRole,
      category: 'Skilled',
      dailyWage: wageVal,
      assignedSite: newWorkerSite.trim() || ops.siteName,
      status: 'P',
      mobile: '+91 98480 00000',
    });
    setNewWorkerName('');
    setNewWorkerWage(0);
    setShowAddModal(false);
  };

  const filteredWorkers = workers.filter((w) => {
    const matchesSite = selectedSite === 'All' || w.assignedSite === selectedSite;
    const matchesSearch =
      w.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      w.role.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesSite && matchesSearch;
  });

  const presentCount = workers.filter((w) => w.status === 'P').length;
  const halfdayCount = workers.filter((w) => w.status === 'H').length;
  const absentCount = workers.filter((w) => w.status === 'A').length;

  // Calculate days difference in range for cumulative wage payout
  const startMs = new Date(startDate).getTime();
  const endMs = new Date(endDate).getTime();
  const diffDays =
    Number.isFinite(startMs) && Number.isFinite(endMs)
      ? Math.max(1, Math.round((endMs - startMs) / (1000 * 60 * 60 * 24)) + 1)
      : 1;

  const totalWagesToPayToday = workers.reduce((sum, w) => sum + w.toPayToday, 0);
  const totalEstimatedRangePayout = totalWagesToPayToday * diffDays;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2.5 rounded-2xl bg-[#0E1424] border border-cyan-400/40 text-cyan-400">
              <Users2 className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white">{t.workforce.heading === 'Workers & Wages' ? 'Workforce & Site Labour Attendance' : t.workforce.heading}</h1>
              <p className="text-xs text-slate-400">
                Daily site allocation, muster roll, P/A/H attendance status, and automated wage settlement
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <div
            role="group"
            aria-label="Workforce view mode"
            className="inline-flex items-center p-1 rounded-2xl bg-[#0E1424] border border-white/10"
          >
            <button
              type="button"
              onClick={() => setViewMode('visual')}
              aria-pressed={viewMode === 'visual'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                viewMode === 'visual'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Cards</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              aria-pressed={viewMode === 'table'}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                viewMode === 'table'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Table2 className="w-3.5 h-3.5" />
              <span>Table</span>
            </button>
          </div>
          <SpeakButton
            text={t.workforce.wagesSpeech(presentCount, halfdayCount, totalWagesToPayToday)}
            label={t.workforce.readWagesLabel}
            size="md"
          />
          <button
            onClick={() => setShowAddModal(true)}
            className="flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold transition cursor-pointer shadow-sm"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Add Worker</span>
          </button>
        </div>
      </div>

      {/* Date Range Selector Toolbar (hidden in Easy Mode visual view to reduce clutter) */}
      {!(easyMode && viewMode === 'visual') && (
        <div className="p-4 rounded-3xl bg-[#0E1424] border border-white/5 flex flex-wrap items-center justify-between gap-4 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-slate-400 font-medium flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-cyan-400" />
              <span>Attendance Date Range:</span>
            </span>

            <div className="flex items-center gap-2 bg-[#090D16] p-1 rounded-2xl border border-white/10">
              <button
                onClick={() => handleApplyPreset('today')}
                className={`px-3 py-1 rounded-xl font-semibold transition cursor-pointer ${
                  dateRangePreset === 'today' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Today
              </button>
              <button
                onClick={() => handleApplyPreset('week')}
                className={`px-3 py-1 rounded-xl font-semibold transition cursor-pointer ${
                  dateRangePreset === 'week' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Last 7 Days
              </button>
              <button
                onClick={() => handleApplyPreset('month')}
                className={`px-3 py-1 rounded-xl font-semibold transition cursor-pointer ${
                  dateRangePreset === 'month' ? 'bg-cyan-400 text-slate-950 font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Current Month
              </button>
            </div>
          </div>

          {/* Custom Start & End Date Inputs */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1.5 bg-[#090D16] border border-white/10 hover:border-cyan-400/40 rounded-2xl px-3 py-1.5 transition">
              <span className="text-slate-500 text-[10px] uppercase font-mono">From:</span>
              <input
                type="date"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setDateRangePreset('custom');
                }}
                className="bg-transparent text-white font-mono focus:outline-none cursor-pointer [color-scheme:dark]"
              />
            </div>

            <span className="text-slate-500 font-bold">→</span>

            <div className="flex items-center gap-1.5 bg-[#090D16] border border-white/10 hover:border-cyan-400/40 rounded-2xl px-3 py-1.5 transition">
              <span className="text-slate-500 text-[10px] uppercase font-mono">To:</span>
              <input
                type="date"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setDateRangePreset('custom');
                }}
                className="bg-transparent text-white font-mono focus:outline-none cursor-pointer [color-scheme:dark]"
              />
            </div>

            <span className="text-[11px] font-mono text-cyan-300 bg-[#090D16] px-2.5 py-1.5 rounded-xl border border-cyan-400/30">
              {diffDays} {diffDays === 1 ? 'Day' : 'Days'}
            </span>
          </div>
        </div>
      )}

      {/* Summary Stats with Icons + Large Numerals (never color alone) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-[#0E1424] p-5 rounded-3xl border border-white/5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Full Day</span>
          </div>
          <div className="text-3xl font-extrabold text-white mt-1.5 font-mono-numbers">{presentCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Full day wage credited</div>
        </div>

        <div className="bg-[#0E1424] p-5 rounded-3xl border border-white/5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <Clock className="w-4 h-4 text-amber-500 shrink-0" />
            <span>Half Day</span>
          </div>
          <div className="text-3xl font-extrabold text-white mt-1.5 font-mono-numbers">{halfdayCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">Half day (50%) wage</div>
        </div>

        <div className="bg-[#0E1424] p-5 rounded-3xl border border-white/5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <XCircle className="w-4 h-4 text-rose-500 shrink-0" />
            <span>Absent</span>
          </div>
          <div className="text-3xl font-extrabold text-white mt-1.5 font-mono-numbers">{absentCount}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">No wage applied</div>
        </div>

        <div className="bg-[#0E1424] p-5 rounded-3xl border border-cyan-400/30">
          <div className="flex items-center gap-1.5 text-xs text-cyan-300 font-bold uppercase tracking-wider">
            <IndianRupee className="w-4 h-4 shrink-0" />
            <span>
              {easyMode && viewMode === 'visual'
                ? 'Total Pay Today'
                : diffDays === 1
                  ? 'Total Wage Payout Today'
                  : `Payout (${diffDays} Days)`}
            </span>
          </div>
          <div className="text-3xl font-extrabold text-white mt-1.5 font-mono-numbers">
            ₹{(easyMode && viewMode === 'visual'
              ? totalWagesToPayToday
              : diffDays === 1
                ? totalWagesToPayToday
                : totalEstimatedRangePayout
            ).toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-emerald-500 font-medium mt-0.5">
            Updates live on every tap
          </div>
        </div>
      </div>

      {/* Visual Worker Cards OR Detailed Muster Table */}
      {viewMode === 'visual' ? (
        filteredWorkers.length === 0 ? (
          <div className="bg-[#0E1424] rounded-3xl border border-white/5 p-12 text-center space-y-3">
            <Users2 className="w-10 h-10 text-slate-600 mx-auto" />
            <div className="text-sm font-semibold text-slate-300">No Workers Added Yet</div>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Tap "+ Add Worker" above to add your team and mark Full Day, Half Day, or Absent with one tap.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4" data-testid="workforce-visual-grid">
            {filteredWorkers.map((w) => {
              const RoleIcon = getRoleIcon(w.role);
              const initials = getWorkerInitials(w.name);
              const statusLabel =
                w.status === 'P' ? 'Full Day' : w.status === 'H' ? 'Half Day' : 'Absent';
              const StatusIcon =
                w.status === 'P' ? CheckCircle2 : w.status === 'H' ? Clock : XCircle;
              const statusPillClass =
                w.status === 'P'
                  ? 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                  : w.status === 'H'
                    ? 'bg-amber-500/15 text-amber-600 border-amber-500/30'
                    : 'bg-rose-500/15 text-rose-500 border-rose-500/30';

              return (
                <div
                  key={w.id}
                  data-worker-card={w.id}
                  className="bg-[#0E1424] rounded-3xl border border-white/10 p-5 flex flex-col gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="relative w-12 h-12 rounded-2xl bg-[#141C2E] border border-cyan-400/30 flex items-center justify-center shrink-0">
                        <span className="text-sm font-extrabold text-white">{initials}</span>
                        <span className="absolute -bottom-1 -right-1 w-5 h-5 rounded-lg bg-[#090D16] border border-white/15 flex items-center justify-center text-cyan-400">
                          <RoleIcon className="w-3 h-3" />
                        </span>
                      </div>
                      <div className="min-w-0">
                        <div className="text-base font-extrabold text-white truncate">{w.name}</div>
                        <div className="text-xs text-slate-400 truncate">
                          {w.role} · {w.assignedSite}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="text-xl font-extrabold text-white font-mono-numbers">
                        ₹{w.toPayToday.toLocaleString('en-IN')}
                      </div>
                      <div className="text-[11px] text-slate-400 font-mono-numbers">
                        ₹{w.dailyWage}/day
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold ${statusPillClass}`}
                    >
                      <StatusIcon className="w-3.5 h-3.5 shrink-0" />
                      <span>{statusLabel}</span>
                    </span>
                    <SpeakButton
                      text={`${w.name}, ${w.role}, ${statusLabel}, ${w.toPayToday} rupees`}
                      label={t.audio.listenTo(w.name)}
                      size="sm"
                    />
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      aria-pressed={w.status === 'P'}
                      onClick={() => handleToggleStatus(w.id, 'P')}
                      className={`min-h-[54px] rounded-2xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                        w.status === 'P'
                          ? 'bg-emerald-600 border-emerald-500 text-white shadow-sm'
                          : 'bg-[#090D16] border-white/10 text-slate-300 hover:border-emerald-500/40'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Full Day</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={w.status === 'H'}
                      onClick={() => handleToggleStatus(w.id, 'H')}
                      className={`min-h-[54px] rounded-2xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                        w.status === 'H'
                          ? 'bg-amber-500 border-amber-400 text-slate-950 shadow-sm'
                          : 'bg-[#090D16] border-white/10 text-slate-300 hover:border-amber-400/40'
                      }`}
                    >
                      <Clock className="w-4 h-4 shrink-0" />
                      <span>Half Day</span>
                    </button>
                    <button
                      type="button"
                      aria-pressed={w.status === 'A'}
                      onClick={() => handleToggleStatus(w.id, 'A')}
                      className={`min-h-[54px] rounded-2xl border text-xs font-bold flex flex-col items-center justify-center gap-1 transition cursor-pointer ${
                        w.status === 'A'
                          ? 'bg-rose-600 border-rose-500 text-white shadow-sm'
                          : 'bg-[#090D16] border-white/10 text-slate-300 hover:border-rose-500/40'
                      }`}
                    >
                      <XCircle className="w-4 h-4 shrink-0" />
                      <span>Absent</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="bg-[#0E1424] rounded-3xl border border-white/5 overflow-hidden">
          <div className="p-4 border-b border-white/5 bg-[#090D16] flex items-center justify-between">
            <div className="text-xs text-slate-300">
              Showing <strong className="text-white">{filteredWorkers.length}</strong> registered site workers on muster
            </div>
            <span className="text-xs text-slate-400 font-mono">
              {startDate} to {endDate}
            </span>
          </div>

          {filteredWorkers.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <Users2 className="w-10 h-10 text-slate-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-300">Muster Roll is Currently Empty</div>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Ready to receive your workforce details. Click "+ Add Worker" above to add labour muster records.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/5 bg-[#070B14] text-slate-400 font-semibold">
                    <th className="p-4">Worker Name</th>
                    <th className="p-4">Trade & Role</th>
                    <th className="p-4">Assigned Site</th>
                    <th className="p-4 text-right font-mono">Daily Wage (₹)</th>
                    <th className="p-4 text-center">Muster Status</th>
                    <th className="p-4 text-right font-mono text-cyan-300">Net Payable</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-medium">
                  {filteredWorkers.map((w) => (
                    <tr key={w.id} className="hover:bg-white/[0.02] transition">
                      <td className="p-4 font-bold text-white">
                        <div>{w.name}</div>
                        <div className="text-[10px] text-slate-500 font-normal">{w.mobile}</div>
                      </td>
                      <td className="p-4 text-slate-300">{w.role}</td>
                      <td className="p-4 text-slate-300">{w.assignedSite}</td>
                      <td className="p-4 text-right font-mono text-slate-300">₹{w.dailyWage}</td>
                      <td className="p-4 text-center">
                        <div className="inline-flex items-center gap-1.5 p-1 rounded-2xl bg-[#090D16] border border-white/10">
                          <button
                            onClick={() => handleToggleStatus(w.id, 'P')}
                            className={`w-7 h-7 rounded-xl font-bold font-mono transition cursor-pointer ${
                              w.status === 'P'
                                ? 'bg-emerald-500 text-slate-950 font-black'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            P
                          </button>
                          <button
                            onClick={() => handleToggleStatus(w.id, 'H')}
                            className={`w-7 h-7 rounded-xl font-bold font-mono transition cursor-pointer ${
                              w.status === 'H'
                                ? 'bg-amber-400 text-slate-950 font-black'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            H
                          </button>
                          <button
                            onClick={() => handleToggleStatus(w.id, 'A')}
                            className={`w-7 h-7 rounded-xl font-bold font-mono transition cursor-pointer ${
                              w.status === 'A'
                                ? 'bg-rose-500 text-white font-black'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            A
                          </button>
                        </div>
                      </td>
                      <td className="p-4 text-right font-mono font-bold text-white">
                        ₹{w.toPayToday.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add Worker Modal (portaled above Sidebar stacking context) */}
      {showAddModal &&
        typeof document !== 'undefined' &&
        createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-worker-title"
          onClick={() => setShowAddModal(false)}
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#090D16] border border-white/10 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl"
          >
            <div className="flex justify-between items-center border-b border-white/5 pb-3">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-cyan-400" />
                <h3 id="add-worker-title" className="text-base font-bold text-white">Add Worker to Muster</h3>
              </div>
              <button
                onClick={() => setShowAddModal(false)}
                aria-label="Close add worker modal"
                className="p-1.5 rounded-full bg-slate-900 border border-white/10 text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-slate-400 block mb-1">Worker Name *</label>
                <input
                  type="text"
                  value={newWorkerName}
                  onChange={(e) => setNewWorkerName(e.target.value)}
                  placeholder="e.g. M. Rajesh"
                  className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-slate-400 block mb-1">Role / Trade</label>
                  <select
                    value={newWorkerRole}
                    onChange={(e) => setNewWorkerRole(e.target.value)}
                    className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-400 cursor-pointer"
                  >
                    <option value="Mason">Mason</option>
                    <option value="Carpenter">Carpenter</option>
                    <option value="Bar Bender">Bar Bender</option>
                    <option value="Electrician">Electrician</option>
                    <option value="Plumber">Plumber</option>
                    <option value="Painter">Painter</option>
                    <option value="General Labour">General Labour</option>
                  </select>
                </div>

                <div>
                  <label className="text-slate-400 block mb-1">Daily Wage (₹)</label>
                  <input
                    type="number"
                    value={newWorkerWage === 0 ? '' : newWorkerWage}
                    placeholder="0"
                    onChange={(e) => setNewWorkerWage(e.target.value === '' ? 0 : Number(e.target.value))}
                    className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Assigned Site</label>
                <input
                  type="text"
                  value={newWorkerSite}
                  onChange={(e) => setNewWorkerSite(e.target.value)}
                  placeholder="e.g. Skyline Luxury Villa - Site A"
                  className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/5 text-xs">
              <button
                onClick={() => setShowAddModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-white/10 text-slate-300 hover:text-white transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleAddWorker}
                disabled={!newWorkerName.trim()}
                className="px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 font-bold text-slate-950 transition cursor-pointer disabled:opacity-50"
              >
                Save Worker
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
