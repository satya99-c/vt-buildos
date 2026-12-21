import React, { useState, useRef } from 'react';
import { useFieldOps, fieldOpsActions } from '../lib/fieldOpsStore';
import { stampProofPhoto } from '../lib/proofStamper';
import { FieldLang } from './VoiceAperture';

interface MyWorkTodayViewProps {
  lang: FieldLang;
  actor: string;
  onNotify: (msg: string) => void;
}

export const MyWorkTodayView: React.FC<MyWorkTodayViewProps> = ({ lang, actor, onNotify }) => {
  const ops = useFieldOps();
  const [tab, setTab] = useState<'today' | 'upcoming' | 'done'>('today');
  const [activePhotoTaskId, setActivePhotoTaskId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = ops.tasks.filter((t) => t.bucket === tab);

  const handlePhotoFile = async (file: File) => {
    if (!activePhotoTaskId) return;
    try {
      const stamped = await stampProofPhoto(file, ops.siteName);
      fieldOpsActions.attachTaskPhoto(activePhotoTaskId, stamped.dataUrl, stamped.gpsLabel, actor);
      onNotify(`Proof attached · ${stamped.gpsLabel}`);
    } finally {
      setActivePhotoTaskId(null);
    }
  };

  const tabLabel = (id: 'today' | 'upcoming' | 'done') => {
    if (lang === 'te') return id === 'today' ? 'ఈరోజు' : id === 'upcoming' ? 'తర్వాత' : 'పూర్తయినవి';
    if (lang === 'hi') return id === 'today' ? 'आज' : id === 'upcoming' ? 'आगे' : 'पूर्ण';
    return id === 'today' ? 'Today' : id === 'upcoming' ? 'Coming Up' : 'Done';
  };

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
                <div className="flex items-center gap-2 text-[11px] uppercase tracking-[0.12em]" style={{ color: 'var(--vt-muted)' }}>
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ backgroundColor: task.done ? 'var(--vt-ok)' : 'var(--vt-warn)' }}
                  />
                  <span>{task.block}</span>
                  {task.photoDataUrl && <span>· Proof attached</span>}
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
