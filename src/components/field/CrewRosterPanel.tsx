import React from 'react';
import { WorkerAttendance } from '../../types';
import { FieldStudioCopy } from '../../data/i18n/fieldStudioCopy';

interface CrewRosterPanelProps {
  copy: FieldStudioCopy;
  theme: 'dark' | 'light';
  workers: WorkerAttendance[];
  totalPayout: number;
  fullWidth: boolean;
  onSameAsYesterday: () => void;
  onSetWorkerStatus: (id: string, status: 'P' | 'H' | 'A') => void;
}

export const CrewRosterPanel: React.FC<CrewRosterPanelProps> = ({
  copy: c,
  theme,
  workers,
  totalPayout,
  fullWidth,
  onSameAsYesterday,
  onSetWorkerStatus,
}) => (
  <section
    id="vt-section-crew"
    className={`${fullWidth ? 'lg:col-span-12' : 'lg:col-span-6'} vt-surface rounded-3xl p-6 space-y-5`}
  >
    <div className="flex flex-wrap items-end justify-between gap-3 border-b pb-4" style={{ borderColor: 'var(--vt-border)' }}>
      <div>
        <div className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
          {c.rosterEyebrow}
        </div>
        <h2 className="vt-display text-2xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
          {c.rosterTitle}
        </h2>
        <button
          type="button"
          onClick={onSameAsYesterday}
          className="vt-tactile mt-2.5 min-h-[36px] px-3 rounded-lg text-[11px] font-semibold uppercase tracking-[0.1em] cursor-pointer"
          style={{
            backgroundColor: 'var(--vt-bg)',
            border: '1px solid var(--vt-border)',
            color: 'var(--vt-ink)',
          }}
        >
          ↺ Same as Yesterday
        </button>
      </div>
      <div className="text-right">
        <div className="text-xs" style={{ color: 'var(--vt-muted)' }}>
          {c.payout}
        </div>
        <div className="vt-num text-2xl font-semibold" style={{ color: 'var(--vt-ink)' }}>
          ₹{totalPayout.toLocaleString('en-IN')}
        </div>
      </div>
    </div>

    <div className="space-y-3">
      {workers.map((w) => {
        const initials = w.name
          .split(' ')
          .map((p) => p[0])
          .join('')
          .slice(0, 2);
        const opts: { id: 'P' | 'H' | 'A'; label: string; bg: string }[] = [
          { id: 'P', label: c.full, bg: 'var(--vt-accent)' },
          { id: 'H', label: c.half, bg: 'var(--vt-warn)' },
          { id: 'A', label: c.off, bg: 'var(--vt-danger)' },
        ];

        return (
          <div
            key={w.id}
            className="rounded-2xl p-4 space-y-3.5"
            style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}
          >
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-11 h-11 rounded-full vt-display text-sm flex items-center justify-center shrink-0"
                  style={{
                    backgroundColor: theme === 'dark' ? 'rgba(14, 14, 12, 0.92)' : 'rgba(244, 241, 236, 0.94)',
                    backdropFilter: 'blur(20px)',
                    border: '1px solid var(--vt-border-strong)',
                  }}
                >
                  {initials}
                </div>
                <div className="min-w-0">
                  <div className="font-semibold text-sm truncate" style={{ color: 'var(--vt-ink)' }}>
                    {w.name}
                  </div>
                  <div className="text-xs" style={{ color: 'var(--vt-muted)' }}>
                    {w.role} · <span className="vt-num">₹{w.dailyWage}</span>
                  </div>
                </div>
              </div>
              <div className="vt-num text-base font-semibold" style={{ color: 'var(--vt-ink)' }}>
                ₹{w.toPayToday}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {opts.map((opt) => {
                const active = w.status === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onSetWorkerStatus(w.id, opt.id)}
                    className="vt-tactile min-h-[48px] rounded-xl text-xs font-semibold cursor-pointer flex items-center justify-center gap-1.5 border"
                    style={
                      active
                        ? {
                            backgroundColor: opt.bg,
                            color: opt.id === 'P' ? 'var(--vt-accent-ink)' : '#ffffff',
                            borderColor: 'transparent',
                          }
                        : {
                            backgroundColor: 'var(--vt-surface)',
                            color: 'var(--vt-muted)',
                            borderColor: 'var(--vt-border)',
                          }
                    }
                  >
                    {opt.id === 'P' && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                    )}
                    {opt.id === 'H' && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9">
                        <circle cx="12" cy="12" r="9" />
                        <path d="M12 3a9 9 0 0 1 0 18Z" fill="currentColor" stroke="none" />
                      </svg>
                    )}
                    {opt.id === 'A' && (
                      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M18 6 6 18M6 6l12 12" />
                      </svg>
                    )}
                    <span>{opt.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  </section>
);
