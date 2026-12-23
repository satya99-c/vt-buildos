import React, { useState, useRef, useEffect } from 'react';
import { Plus, X, Trash2 } from 'lucide-react';
import { useFieldOps, fieldOpsActions } from '../lib/fieldOpsStore';
import { stampProofPhoto } from '../lib/proofStamper';
import { FieldLang } from './VoiceAperture';

interface MyWorkTodayViewProps {
  lang: FieldLang;
  actor: string;
  onNotify: (msg: string) => void;
}

const BLOCK_PRESETS = ['Block A', 'Block B', 'Block C', 'Site Gate', 'Terrace'];

export const MyWorkTodayView: React.FC<MyWorkTodayViewProps> = ({ lang, actor, onNotify }) => {
  const ops = useFieldOps();
  const [tab, setTab] = useState<'today' | 'upcoming' | 'done'>('today');
  const [activePhotoTaskId, setActivePhotoTaskId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newBlock, setNewBlock] = useState('Block A');
  const [newBucket, setNewBucket] = useState<'today' | 'upcoming'>('today');
  const fileRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!showAddForm) return;
    titleInputRef.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAddForm(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAddForm]);

  const filtered = ops.tasks.filter((t) => t.bucket === tab);

  const handlePhotoFile = async (file: File) => {
    if (!activePhotoTaskId) return;
    try {
      const stamped = await stampProofPhoto(file, ops.siteName);
      fieldOpsActions.attachTaskPhoto(activePhotoTaskId, stamped.dataUrl, stamped.gpsLabel, actor);
      onNotify(`Proof attached · ${stamped.gpsLabel}`);
    } catch {
      onNotify('Could not read photo — please retake or pick JPG/PNG');
    } finally {
      setActivePhotoTaskId(null);
    }
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    if (!title) return;
    fieldOpsActions.addTask({ title, block: newBlock, bucket: newBucket }, actor);
    setTab(newBucket);
    setNewTitle('');
    setNewBlock('Block A');
    setNewBucket('today');
    setShowAddForm(false);
    onNotify(
      lang === 'te'
        ? `కొత్త పని జోడించబడింది: ${title}`
        : lang === 'hi'
          ? `नया काम जोड़ा गया: ${title}`
          : `Task added · ${title}`
    );
  };

  const tabLabel = (id: 'today' | 'upcoming' | 'done') => {
    if (lang === 'te') return id === 'today' ? 'ఈరోజు' : id === 'upcoming' ? 'తర్వాత' : 'పూర్తయినవి';
    if (lang === 'hi') return id === 'today' ? 'आज' : id === 'upcoming' ? 'आगे' : 'पूर्ण';
    return id === 'today' ? 'Today' : id === 'upcoming' ? 'Coming Up' : 'Done';
  };

  const addTaskLabel = lang === 'te' ? 'పని జోడించు' : lang === 'hi' ? 'काम जोड़ें' : 'Add Task';

  return (
    <section id="vt-section-tasks" className="vt-surface rounded-3xl p-6 space-y-5">
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void handlePhotoFile(file);
          e.target.value = '';
        }}
      />

      <div className="flex flex-wrap items-end justify-between gap-4 border-b pb-4" style={{ borderColor: 'var(--vt-border)' }}>
        <div>
          <div className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
            {lang === 'te' ? 'రోజువారీ పనులు · ఇష్యూ #14' : lang === 'hi' ? 'दैनिक सूची · इश्यू #14' : 'Daily Checklist · Issue #14'}
          </div>
          <h2 className="vt-display text-2xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
            {lang === 'te' ? 'ఈరోజు పనులు' : lang === 'hi' ? 'आज के काम' : 'My Work Today'}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setNewBucket(tab === 'upcoming' ? 'upcoming' : 'today');
              setShowAddForm((prev) => !prev);
            }}
            className="vt-tactile inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer border whitespace-nowrap"
            style={
              showAddForm
                ? { backgroundColor: 'var(--vt-bg)', borderColor: 'var(--vt-accent)', color: 'var(--vt-ink)' }
                : { backgroundColor: 'var(--vt-accent)', borderColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
            }
          >
            {showAddForm ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5 stroke-[2.5]" />}
            <span>{showAddForm ? (lang === 'te' ? 'మూసివేయి' : lang === 'hi' ? 'बंद करें' : 'Close') : addTaskLabel}</span>
          </button>

          <div
            className="inline-flex rounded-xl p-1 text-xs font-semibold"
            style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}
          >
            {(['today', 'upcoming', 'done'] as const).map((b) => {
              const count = ops.tasks.filter((t) => t.bucket === b).length;
              const active = tab === b;
              return (
                <button
                  key={b}
                  type="button"
                  onClick={() => setTab(b)}
                  className="vt-tactile px-3.5 py-2 rounded-lg cursor-pointer whitespace-nowrap"
                  style={
                    active
                      ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                      : { color: 'var(--vt-muted)' }
                  }
                >
                  {tabLabel(b)} ({count})
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {showAddForm && (
        <form
          onSubmit={handleCreateTask}
          className="rounded-2xl p-4 sm:p-5 space-y-4"
          style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="text-xs uppercase tracking-[0.14em] font-semibold" style={{ color: 'var(--vt-ink)' }}>
              {lang === 'te' ? 'కొత్త పనిని సృష్టించండి' : lang === 'hi' ? 'नया काम बनाएँ' : 'Create New Task'}
            </div>
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="p-1 rounded-lg cursor-pointer"
              style={{ color: 'var(--vt-muted)' }}
              aria-label="Close add task form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            <div className="md:col-span-6">
              <label className="block text-[11px] uppercase tracking-[0.1em] mb-1.5" style={{ color: 'var(--vt-muted)' }}>
                {lang === 'te' ? 'పని వివరాలు *' : lang === 'hi' ? 'काम का विवरण *' : 'Task Title *'}
              </label>
              <input
                ref={titleInputRef}
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={
                  lang === 'te'
                    ? 'ఉదా: 3వ అంతస్తు క్యూరింగ్ తనిఖీ'
                    : lang === 'hi'
                      ? 'उदा: तीसरी मंजिल क्योरिंग जाँच'
                      : 'e.g. Check 3rd floor curing water levels'
                }
                className="w-full min-h-[44px] px-3.5 rounded-xl text-sm border focus:outline-none"
                style={{
                  backgroundColor: 'var(--vt-surface)',
                  borderColor: 'var(--vt-border)',
                  color: 'var(--vt-ink)',
                }}
              />
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] uppercase tracking-[0.1em] mb-1.5" style={{ color: 'var(--vt-muted)' }}>
                {lang === 'te' ? 'బ్లాక్ / ప్రదేశం' : lang === 'hi' ? 'ब्लॉक / स्थान' : 'Block / Area'}
              </label>
              <input
                type="text"
                list="vt-block-presets"
                value={newBlock}
                onChange={(e) => setNewBlock(e.target.value)}
                placeholder="Block A"
                className="w-full min-h-[44px] px-3.5 rounded-xl text-sm border focus:outline-none"
                style={{
                  backgroundColor: 'var(--vt-surface)',
                  borderColor: 'var(--vt-border)',
                  color: 'var(--vt-ink)',
                }}
              />
              <datalist id="vt-block-presets">
                {BLOCK_PRESETS.map((b) => (
                  <option key={b} value={b} />
                ))}
              </datalist>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] uppercase tracking-[0.1em] mb-1.5" style={{ color: 'var(--vt-muted)' }}>
                {lang === 'te' ? 'ఎప్పుడు' : lang === 'hi' ? 'कब' : 'Schedule'}
              </label>
              <div
                className="grid grid-cols-2 rounded-xl p-1 min-h-[44px]"
                style={{ backgroundColor: 'var(--vt-surface)', border: '1px solid var(--vt-border)' }}
              >
                {(['today', 'upcoming'] as const).map((b) => (
                  <button
                    key={b}
                    type="button"
                    onClick={() => setNewBucket(b)}
                    className="rounded-lg text-xs font-semibold cursor-pointer transition"
                    style={
                      newBucket === b
                        ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                        : { color: 'var(--vt-muted)' }
                    }
                  >
                    {tabLabel(b)}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="vt-tactile min-h-[42px] px-4 rounded-xl text-xs font-medium cursor-pointer border"
              style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-muted)' }}
            >
              {lang === 'te' ? 'రద్దు' : lang === 'hi' ? 'रद्द करें' : 'Cancel'}
            </button>
            <button
              type="submit"
              className="vt-tactile min-h-[42px] px-5 rounded-xl text-xs font-semibold cursor-pointer inline-flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
            >
              <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
              <span>{lang === 'te' ? 'సేవ్ చేయండి' : lang === 'hi' ? 'सेव करें' : 'Save Task'}</span>
            </button>
          </div>
        </form>
      )}

      {filtered.length === 0 ? (
        <div
          className="rounded-2xl p-8 text-center text-sm"
          style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)', color: 'var(--vt-muted)' }}
        >
          {lang === 'te' ? 'ఈ విభాగంలో పనులు లేవు.' : lang === 'hi' ? 'यहाँ कोई काम नहीं बचा है।' : 'All clear in this view.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {filtered.map((task) => (
            <div
              key={task.id}
              className="rounded-2xl p-4 sm:p-5 flex flex-col justify-between gap-4"
              style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.12em]" style={{ color: 'var(--vt-muted)' }}>
                    <span
                      className="w-2 h-2 rounded-full"
                      style={{ backgroundColor: task.done ? 'var(--vt-ok)' : 'var(--vt-warn)' }}
                    />
                    <span>{task.block}</span>
                    {task.createdBy && <span>· Added by {task.createdBy}</span>}
                    {task.photoDataUrl && <span>· Proof attached</span>}
                  </div>
                  {task.createdBy && (
                    <button
                      type="button"
                      onClick={() => {
                        fieldOpsActions.deleteTask(task.id, actor);
                        onNotify(`Removed task · ${task.title}`);
                      }}
                      title="Remove task"
                      aria-label={`Remove task ${task.title}`}
                      className="p-1 rounded-lg opacity-60 hover:opacity-100 cursor-pointer transition"
                      style={{ color: 'var(--vt-muted)' }}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div
                  className={`font-semibold text-sm sm:text-base ${task.done ? 'line-through opacity-60' : ''}`}
                  style={{ color: 'var(--vt-ink)' }}
                >
                  {task.title}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setActivePhotoTaskId(task.id);
                    fileRef.current?.click();
                  }}
                  className="vt-tactile min-h-[44px] px-3.5 rounded-xl text-xs font-medium cursor-pointer border"
                  style={{ backgroundColor: 'var(--vt-surface)', borderColor: 'var(--vt-border)', color: 'var(--vt-ink)' }}
                >
                  {task.photoDataUrl ? 'Update Photo' : 'Add Photo'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    fieldOpsActions.toggleTask(task.id, actor);
                    onNotify(task.done ? 'Moved back to Today' : 'Task complete · Homeowner view updated');
                  }}
                  className="vt-tactile flex-1 min-h-[44px] px-4 rounded-xl text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5"
                  style={
                    task.done
                      ? { backgroundColor: 'var(--vt-surface)', border: '1px solid var(--vt-border)', color: 'var(--vt-ink)' }
                      : { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                  }
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  <span>{task.done ? 'Completed' : 'Mark Done'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
};
