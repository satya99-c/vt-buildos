import React, { useEffect, useRef, useState } from 'react';
import { Building2, Check, ChevronDown, Plus } from 'lucide-react';
import type { SiteRecord } from '../lib/fieldOpsStore';

interface SiteSwitcherProps {
  activeSiteId: string;
  activeSiteName: string;
  sites: SiteRecord[];
  onSelectSite: (siteIdOrName: string) => void;
  onCreateSite: (name: string) => SiteRecord | null;
  locked?: boolean;
  compact?: boolean;
  statusOnline?: boolean;
  suffixLabel?: string;
}

export const SiteSwitcher: React.FC<SiteSwitcherProps> = ({
  activeSiteId,
  activeSiteName,
  sites,
  onSelectSite,
  onCreateSite,
  locked = false,
  compact = false,
  statusOnline = true,
  suffixLabel,
}) => {
  const [open, setOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [draftName, setDraftName] = useState('');
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
        setCreating(false);
        setDraftName('');
      }
    };

    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setCreating(false);
        setDraftName('');
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const dotColor = statusOnline ? 'var(--vt-ok)' : 'var(--vt-warn)';

  if (locked) {
    return (
      <div
        className={`flex items-center gap-1.5 mt-1 truncate ${compact ? 'text-[11px] sm:text-xs' : 'text-xs'}`}
        style={{ color: 'var(--vt-muted)' }}
      >
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
        <span className="truncate">
          {activeSiteName}
          {suffixLabel ?? ''}
        </span>
      </div>
    );
  }

  const handleSubmitCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = draftName.trim();
    if (!trimmed) return;
    onCreateSite(trimmed);
    setDraftName('');
    setCreating(false);
    setOpen(false);
  };

  return (
    <div ref={wrapperRef} className="relative mt-1 min-w-0">
      <button
        type="button"
        onClick={() => {
          setOpen((prev) => !prev);
          setCreating(false);
        }}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label="Switch construction site"
        className={`vt-tactile inline-flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 -ml-1.5 cursor-pointer max-w-full hover:opacity-90 transition-opacity ${
          compact ? 'text-[11px] sm:text-xs' : 'text-xs'
        }`}
        style={{
          color: 'var(--vt-muted)',
          backgroundColor: open ? 'var(--vt-bg)' : 'transparent',
        }}
      >
        <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: dotColor }} />
        <span className="truncate max-w-[175px] sm:max-w-[260px] font-medium" style={{ color: 'var(--vt-ink)' }}>
          {activeSiteName}
        </span>
        {suffixLabel && (
          <span className="hidden sm:inline truncate" style={{ color: 'var(--vt-muted)' }}>
            {suffixLabel}
          </span>
        )}
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`}
          style={{ color: 'var(--vt-muted)' }}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label="Construction sites"
          className="absolute -left-12 sm:left-0 top-full mt-2 z-50 w-72 max-w-[calc(100vw-2rem)] rounded-2xl p-2 space-y-1.5"
          style={{
            backgroundColor: 'var(--vt-bg)',
            border: '1px solid var(--vt-border)',
            boxShadow: 'var(--vt-shadow), 0 18px 40px rgba(0, 0, 0, 0.16)',
          }}
        >
          <div className="flex items-center justify-between px-2 pt-1 pb-0.5">
            <span className="text-[10px] font-semibold uppercase tracking-[0.14em]" style={{ color: 'var(--vt-muted)' }}>
              Sites ({sites.length})
            </span>
            <Building2 className="w-3.5 h-3.5" style={{ color: 'var(--vt-muted)' }} />
          </div>

          <div className="max-h-56 overflow-y-auto space-y-0.5">
            {sites.map((site) => {
              const isActive = site.id === activeSiteId;
              return (
                <button
                  key={site.id}
                  type="button"
                  role="option"
                  aria-selected={isActive}
                  onClick={() => {
                    onSelectSite(site.id);
                    setOpen(false);
                    setCreating(false);
                    setDraftName('');
                  }}
                  className="vt-tactile w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left text-xs cursor-pointer transition-colors"
                  style={
                    isActive
                      ? { backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }
                      : { color: 'var(--vt-ink)', backgroundColor: 'transparent' }
                  }
                >
                  <span className="truncate font-medium">{site.name}</span>
                  {isActive && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>

          <div className="pt-1.5 border-t" style={{ borderColor: 'var(--vt-border)' }}>
            {creating ? (
              <form onSubmit={handleSubmitCreate} className="flex items-center gap-1.5 px-1">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="e.g. Skyline Block B"
                  aria-label="New site name"
                  autoFocus
                  className="flex-1 min-w-0 rounded-lg px-2.5 py-1.5 text-xs outline-none"
                  style={{
                    backgroundColor: 'var(--vt-surface-soft)',
                    border: '1px solid var(--vt-border)',
                    color: 'var(--vt-ink)',
                  }}
                />
                <button
                  type="submit"
                  className="vt-tactile px-2.5 py-1.5 rounded-lg text-xs font-semibold cursor-pointer shrink-0"
                  style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
                >
                  Add
                </button>
              </form>
            ) : (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="vt-tactile w-full flex items-center gap-2 px-2.5 py-2 rounded-xl text-xs font-medium cursor-pointer"
                style={{
                  color: 'var(--vt-ink)',
                  backgroundColor: 'var(--vt-surface-soft)',
                  border: '1px solid var(--vt-border)',
                }}
              >
                <Plus className="w-3.5 h-3.5 shrink-0" />
                <span>New Site</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
