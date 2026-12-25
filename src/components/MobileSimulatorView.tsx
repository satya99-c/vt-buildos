import React, { useEffect, useRef, useState } from 'react';
import {
  Battery,
  Camera,
  Check,
  ClipboardList,
  HardHat,
  Plus,
  RotateCcw,
  Signal,
  Smartphone,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { fieldOpsActions, useFieldOps } from '../lib/fieldOpsStore';
import { getQueuedCount } from '../lib/offlineQueue';
import { stampProofPhoto } from '../lib/proofStamper';

type MobileScreen = 'tasks' | 'report' | 'attendance';
type ProofType = 'Site Progress' | 'Material Bill';

export const MobileSimulatorView: React.FC = () => {
  const ops = useFieldOps();
  const [activeScreen, setActiveScreen] = useState<MobileScreen>('attendance');
  const [isOnline, setIsOnline] = useState(true);
  const [queuedCount, setQueuedCount] = useState(() => getQueuedCount());
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [proofType, setProofType] = useState<ProofType>('Site Progress');
  const [progressNote, setProgressNote] = useState('');
  const [stamping, setStamping] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const syncQueue = () => setQueuedCount(getQueuedCount());
    const onStorage = (e: StorageEvent) => {
      if (e.key === 'vt_offline_outbox_v1') syncQueue();
    };
    window.addEventListener('vt:offline-queue', syncQueue);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('vt:offline-queue', syncQueue);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((prev) => (prev === msg ? null : prev)), 2600);
  };

  const workers = ops.workers;
  const tasks = ops.tasks;
  const presentCount = workers.filter((w) => w.status !== 'A').length;
  const totalPay = workers.reduce((sum, w) => sum + w.toPayToday, 0);
  const stampedPhotos = ops.approvals.filter((a) => Boolean(a.photoDataUrl)).slice(0, 3);
  const isSaved = isOnline && queuedCount === 0;
  const syncLabel = isSaved
    ? 'Saved'
    : `Waiting for signal${queuedCount > 0 ? ` (${queuedCount})` : ''}`;

  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    fieldOpsActions.addTask({ title: trimmed, block: 'Block A', bucket: 'today' }, 'Mobile App');
    setNewTaskTitle('');
    showFeedback('Task added');
  };

  const handlePhotoUpload = async (file: File) => {
    setStamping(true);
    try {
      const stamped = await stampProofPhoto(file, ops.siteName);
      fieldOpsActions.submitApproval({
        kind: proofType === 'Material Bill' ? 'Delivery' : 'Photo',
        title: `${proofType} proof`,
        detail: `Captured on mobile at ${ops.siteName}.`,
        from: 'Site Engineer · Mobile',
        urgent: false,
        photoDataUrl: stamped.dataUrl,
        gpsLabel: stamped.gpsLabel,
      });
      showFeedback(`${proofType} photo saved`);
    } catch {
      showFeedback('Could not process photo');
    } finally {
      setStamping(false);
    }
  };

  const handleSaveNote = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = progressNote.trim();
    if (!trimmed) return;
    fieldOpsActions.addDailyReport(
      {
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        engineer: 'Site Engineer · Mobile',
        site: ops.siteName,
        transcript: trimmed,
        tasksExtracted: [],
        materialsExtracted: [],
        status: 'Approved',
      },
      'Mobile App'
    );
    setProgressNote('');
    showFeedback('Progress note saved');
  };

  return (
    <div className="space-y-6">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            void handlePhotoUpload(file);
            e.target.value = '';
          }
        }}
      />

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl bg-[#141C2E] border border-cyan-400/40 text-cyan-400">
            <Smartphone className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl font-extrabold text-white">Site Engineer Mobile Preview</h1>
            <p className="text-xs text-slate-400">
              Live one-handed field view synced with {ops.siteName}
            </p>
          </div>
        </div>

        {/* Offline / Online Toggle */}
        <button
          type="button"
          onClick={() => setIsOnline((prev) => !prev)}
          className={`flex items-center gap-2 px-4 py-2 rounded-2xl border text-xs font-bold transition cursor-pointer ${
            isOnline
              ? 'bg-[#102422] text-emerald-300 border-emerald-500/40'
              : 'bg-[#2E1418] text-amber-300 border-amber-500/40'
          }`}
        >
          {isOnline ? <Wifi className="w-4 h-4 text-emerald-400" /> : <WifiOff className="w-4 h-4 text-amber-400" />}
          <span>{isOnline ? 'Online · Saved' : 'Offline · Waiting for signal'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Side: Live Summary & Screen Controls */}
        <div className="lg:col-span-6 space-y-4">
          <div className="bg-[#0E1424] p-6 rounded-3xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Active Site Snapshot</h3>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2.5 py-1 rounded-full bg-[#090D16] border border-slate-700 text-slate-200">
                <span className={`w-2 h-2 rounded-full ${isSaved ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                <span>{syncLabel}</span>
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => setActiveScreen('tasks')}
                className={`p-3 rounded-2xl border font-bold text-left transition cursor-pointer ${
                  activeScreen === 'tasks'
                    ? 'bg-[#141C2E] border-cyan-400 text-cyan-300'
                    : 'bg-[#111726] border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-[10px] text-slate-500">Tasks</div>
                <div className="text-base font-extrabold text-white mt-0.5">{tasks.length}</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveScreen('report')}
                className={`p-3 rounded-2xl border font-bold text-left transition cursor-pointer ${
                  activeScreen === 'report'
                    ? 'bg-[#141C2E] border-cyan-400 text-cyan-300'
                    : 'bg-[#111726] border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-[10px] text-slate-500">Photos</div>
                <div className="text-base font-extrabold text-white mt-0.5">{ops.photoCount}</div>
              </button>

              <button
                type="button"
                onClick={() => setActiveScreen('attendance')}
                className={`p-3 rounded-2xl border font-bold text-left transition cursor-pointer ${
                  activeScreen === 'attendance'
                    ? 'bg-[#141C2E] border-cyan-400 text-cyan-300'
                    : 'bg-[#111726] border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                <div className="text-[10px] text-slate-500">Crew</div>
                <div className="text-base font-extrabold text-white mt-0.5">
                  {presentCount}/{workers.length}
                </div>
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-[#090D16] border border-slate-800 space-y-2 text-xs text-slate-300">
              <div className="font-bold text-white flex items-center gap-2">
                <HardHat className="w-4 h-4 text-cyan-400" />
                <span>Live Field Sync Status</span>
              </div>
              <p className="text-slate-400 leading-relaxed">
                Changes made inside this phone frame update <span className="text-white font-medium">{ops.siteName}</span> immediately — the same store used by Crew, Tasks, and Owner Command Brief.
              </p>
              <div className="pt-2 flex items-center justify-between text-[11px] border-t border-slate-800">
                <span className="text-slate-400">Device State:</span>
                <span className={`inline-flex items-center gap-1.5 font-bold ${isSaved ? 'text-emerald-400' : 'text-amber-400'}`}>
                  <span className={`w-2 h-2 rounded-full ${isSaved ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span>{syncLabel}</span>
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Right Side: Interactive Phone Frame */}
        <div className="lg:col-span-6 flex justify-center">
          <div className="w-[360px] h-[680px] bg-black rounded-[48px] p-3 shadow-2xl border-4 border-slate-700 relative flex flex-col justify-between overflow-hidden">
            {/* Dynamic Island */}
            <div className="absolute top-4 left-1/2 -translate-x-1/2 w-28 h-6 bg-black rounded-full z-30 flex items-center justify-between px-3">
              <span className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-slate-800" />
              <span className="w-2 h-2 rounded-full bg-cyan-400/40" />
            </div>

            {/* Mobile Screen Inside */}
            <div className="w-full h-full bg-[#090D16] rounded-[38px] overflow-hidden flex flex-col justify-between relative border border-slate-800 text-white select-none">
              {/* Phone Status Bar */}
              <div className="h-10 px-6 pt-3 flex items-center justify-between text-[11px] font-semibold text-slate-300 shrink-0">
                <span>06:37</span>
                <div className="flex items-center gap-1.5">
                  <Signal className="w-3.5 h-3.5" />
                  {isOnline ? <Wifi className="w-3.5 h-3.5 text-emerald-400" /> : <WifiOff className="w-3.5 h-3.5 text-amber-400" />}
                  <Battery className="w-4 h-4" />
                </div>
              </div>

              {/* Traffic-light sync strip */}
              <div className="px-4 pb-2 flex items-center justify-between text-[11px] border-b border-slate-800/80 shrink-0">
                <span className="truncate font-semibold text-slate-200 max-w-[165px]">{ops.siteName}</span>
                <span className={`inline-flex items-center gap-1.5 font-semibold shrink-0 ${isSaved ? 'text-emerald-400' : 'text-amber-400'}`}>
                  <span className={`w-2 h-2 rounded-full ${isSaved ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span>{isSaved ? 'Saved' : 'Waiting for signal'}</span>
                </span>
              </div>

              {/* Toast Feedback */}
              {feedback && (
                <div className="mx-4 mt-2 px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-semibold text-center shrink-0 shadow-sm">
                  {feedback}
                </div>
              )}

              {/* Dynamic Screen Content */}
              <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
                {activeScreen === 'tasks' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-sm font-bold">Site Tasks</span>
                      <span className="text-[11px] text-slate-400">
                        {tasks.filter((t) => t.done).length}/{tasks.length} done
                      </span>
                    </div>

                    <form onSubmit={handleAddTask} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={newTaskTitle}
                        onChange={(e) => setNewTaskTitle(e.target.value)}
                        placeholder="Add site task…"
                        aria-label="New mobile task"
                        className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-[#111726] border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                      />
                      <button
                        type="submit"
                        className="min-h-[40px] px-3 rounded-xl bg-cyan-400 text-slate-950 font-bold text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5 stroke-[3]" />
                        <span>Add Task</span>
                      </button>
                    </form>

                    {tasks.length === 0 ? (
                      <div className="py-10 text-center text-xs text-slate-400">
                        No tasks for this site yet. Add one above.
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {tasks.map((task) => (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() => {
                              fieldOpsActions.toggleTask(task.id, 'Mobile App');
                              showFeedback(task.done ? 'Task reopened' : 'Task done');
                            }}
                            className="w-full min-h-[48px] p-3 rounded-2xl bg-[#111726] border border-slate-800 flex items-center gap-3 text-left cursor-pointer hover:border-cyan-500/40 transition"
                          >
                            <span
                              className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 border ${
                                task.done
                                  ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                                  : 'bg-[#090D16] border-slate-600'
                              }`}
                            >
                              {task.done && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className={`text-xs font-semibold truncate ${task.done ? 'line-through text-slate-500' : 'text-white'}`}>
                                {task.title}
                              </div>
                              <div className="text-[10px] text-slate-400 mt-0.5">{task.block}</div>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeScreen === 'report' && (
                  <div className="space-y-3">
                    <div className="p-3.5 rounded-2xl bg-[#141C2E] border border-cyan-400/30 space-y-2.5">
                      <div className="text-xs font-bold text-white">Photo Proof &amp; Daily Note</div>
                      <div className="grid grid-cols-2 gap-1.5 text-[11px] font-semibold">
                        {(['Site Progress', 'Material Bill'] as ProofType[]).map((type) => (
                          <button
                            key={type}
                            type="button"
                            onClick={() => setProofType(type)}
                            className={`min-h-[36px] px-2 rounded-xl border cursor-pointer transition ${
                              proofType === type
                                ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                                : 'bg-[#090D16] text-slate-300 border-slate-700'
                            }`}
                          >
                            {type}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        disabled={stamping}
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full min-h-[52px] px-4 rounded-2xl bg-cyan-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
                      >
                        <Camera className="w-4 h-4" />
                        <span>{stamping ? 'Saving photo…' : 'Take / Upload Photo'}</span>
                      </button>
                    </div>

                    <form onSubmit={handleSaveNote} className="space-y-2">
                      <input
                        type="text"
                        value={progressNote}
                        onChange={(e) => setProgressNote(e.target.value)}
                        placeholder="Quick 1-line progress note…"
                        aria-label="Progress note"
                        className="w-full px-3 py-2.5 rounded-xl bg-[#111726] border border-slate-700 text-xs text-white placeholder:text-slate-500 outline-none focus:border-cyan-400"
                      />
                      <button
                        type="submit"
                        className="w-full min-h-[40px] rounded-xl bg-[#141C2E] border border-slate-700 text-white text-xs font-semibold cursor-pointer hover:border-cyan-400"
                      >
                        Save Note
                      </button>
                    </form>

                    {stampedPhotos.length > 0 ? (
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-slate-400">Recent Photos</div>
                        <div className="grid grid-cols-3 gap-2">
                          {stampedPhotos.map((p) => (
                            <div key={p.id} className="rounded-xl overflow-hidden border border-slate-800 bg-[#111726]">
                              <img src={p.photoDataUrl} alt={p.title} className="w-full h-16 object-cover" />
                            </div>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="text-[11px] font-semibold text-slate-400">Recent Notes</div>
                        {ops.dailyReports.slice(0, 2).map((r) => (
                          <div key={r.id} className="p-2.5 rounded-xl bg-[#111726] border border-slate-800 text-[11px]">
                            <div className="text-slate-200 line-clamp-2">{r.transcript}</div>
                            <div className="text-[10px] text-slate-500 mt-1">{r.date}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {activeScreen === 'attendance' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                      <div>
                        <div className="font-bold text-white text-sm">Crew Attendance</div>
                        <div className="text-[10px] text-slate-400">
                          {presentCount}/{workers.length} here · ₹{totalPay.toLocaleString('en-IN')}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          fieldOpsActions.applySameAsYesterday('Mobile App');
                          showFeedback('Copied yesterday roll call');
                        }}
                        className="px-2.5 py-1.5 rounded-xl bg-[#141C2E] border border-slate-700 text-[10px] font-semibold text-cyan-300 inline-flex items-center gap-1 cursor-pointer shrink-0"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Same as Yesterday</span>
                      </button>
                    </div>

                    {workers.length === 0 ? (
                      <div className="py-12 text-center space-y-2 text-xs text-slate-400">
                        <Users className="w-8 h-8 text-slate-600 mx-auto" />
                        <div>No workers on this site yet.</div>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        {workers.map((w) => (
                          <div
                            key={w.id}
                            className="p-2.5 rounded-2xl bg-[#111726] border border-slate-800 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">{w.name}</div>
                                <div className="text-[10px] text-slate-400 truncate">
                                  {w.role} · ₹{w.dailyWage}/day
                                </div>
                              </div>
                              <div className="text-xs font-bold text-emerald-300 shrink-0">
                                ₹{w.toPayToday.toLocaleString('en-IN')}
                              </div>
                            </div>
                            <div className="grid grid-cols-3 gap-1.5 text-[11px] font-bold">
                              {(
                                [
                                  { code: 'P', label: 'Full', active: 'bg-emerald-500 text-slate-950 border-emerald-400' },
                                  { code: 'H', label: 'Half', active: 'bg-amber-400 text-slate-950 border-amber-300' },
                                  { code: 'A', label: 'Off', active: 'bg-rose-500 text-white border-rose-400' },
                                ] as const
                              ).map((btn) => (
                                <button
                                  key={btn.code}
                                  type="button"
                                  onClick={() => {
                                    fieldOpsActions.setWorkerStatus(w.id, btn.code, 'Mobile App');
                                    showFeedback(`${w.name} → ${btn.label}`);
                                  }}
                                  className={`min-h-[36px] rounded-xl border cursor-pointer transition ${
                                    w.status === btn.code
                                      ? btn.active
                                      : 'bg-[#090D16] text-slate-400 border-slate-700 hover:text-white'
                                  }`}
                                >
                                  {btn.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Large Thumb-Friendly Bottom Icon Bar */}
              <div className="h-16 bg-[#0C111E] border-t border-slate-800 px-3 py-1.5 flex items-center gap-1.5 shrink-0">
                {(
                  [
                    { id: 'tasks', label: 'Tasks', icon: ClipboardList },
                    { id: 'report', label: 'Photo', icon: Camera },
                    { id: 'attendance', label: 'Crew', icon: Users },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = activeScreen === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setActiveScreen(tab.id)}
                      className={`min-h-[48px] flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-bold cursor-pointer transition ${
                        active
                          ? 'bg-cyan-400/15 text-cyan-300 border border-cyan-400/40'
                          : 'text-slate-400 border border-transparent hover:text-white'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Home indicator line */}
              <div className="w-32 h-1 bg-slate-600 rounded-full mx-auto my-1 shrink-0" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
