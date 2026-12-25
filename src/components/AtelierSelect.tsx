import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface AtelierSelectOption<T extends string | number = string> {
  value: T;
  label: string;
  sublabel?: string;
}

interface AtelierSelectProps<T extends string | number = string> {
  id?: string;
  value: T;
  options: AtelierSelectOption<T>[];
  onChange: (value: T) => void;
  ariaLabel?: string;
  className?: string;
  triggerClassName?: string;
  size?: 'sm' | 'md' | 'lg';
  mono?: boolean;
}

export function AtelierSelect<T extends string | number = string>({
  id,
  value,
  options,
  onChange,
  ariaLabel,
  className = 'w-full',
  triggerClassName = '',
  size = 'md',
  mono = false,
}: AtelierSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selectedIndex = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const selected = options[selectedIndex] ?? options[0];

  useEffect(() => {
    if (!open) return;
    setHighlightedIndex(selectedIndex);
  }, [open, selectedIndex]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    const opt = options[highlightedIndex];
    if (!opt) return;
    const el = listRef.current.querySelector<HTMLElement>(`[data-opt-idx="${highlightedIndex}"]`);
    el?.scrollIntoView({ block: 'nearest' });
  }, [open, highlightedIndex, options]);

  const commitIndex = (idx: number) => {
    const opt = options[idx];
    if (!opt) return;
    onChange(opt.value);
    setOpen(false);
    buttonRef.current?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (options.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setHighlightedIndex(selectedIndex);
      } else {
        setHighlightedIndex((prev) => (prev + 1) % options.length);
      }
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (!open) {
        setOpen(true);
        setHighlightedIndex(selectedIndex);
      } else {
        setHighlightedIndex((prev) => (prev - 1 + options.length) % options.length);
      }
    } else if (e.key === 'Home' && open) {
      e.preventDefault();
      setHighlightedIndex(0);
    } else if (e.key === 'End' && open) {
      e.preventDefault();
      setHighlightedIndex(options.length - 1);
    } else if (e.key === 'Enter' || e.key === ' ') {
      if (open) {
        e.preventDefault();
        commitIndex(highlightedIndex);
      } else {
        e.preventDefault();
        setOpen(true);
        setHighlightedIndex(selectedIndex);
      }
    }
  };

  const heightCls =
    size === 'sm' ? 'h-[36px] px-3 text-[11px]' : size === 'lg' ? 'h-[42px] px-3.5 text-xs' : 'h-[38px] px-3 text-xs';

  const activeOpt = open ? options[highlightedIndex] : selected;

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        ref={buttonRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((prev) => !prev)}
        onKeyDown={handleKeyDown}
        className={`w-full rounded-xl border flex items-center justify-between gap-2.5 text-left cursor-pointer transition-colors ${heightCls} ${
          mono ? 'font-mono' : 'font-medium'
        } ${triggerClassName}`}
        style={{
          backgroundColor: 'var(--vt-surface)',
          borderColor: open ? 'var(--vt-brass)' : 'var(--vt-border-strong)',
          color: 'var(--vt-ink)',
        }}
      >
        <span className="truncate leading-normal">{selected?.label ?? ''}</span>
        <ChevronDown
          className={`w-3.5 h-3.5 shrink-0 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          style={{ color: open ? 'var(--vt-brass)' : 'var(--vt-muted)' }}
        />
      </button>

      {open && (
        <ul
          ref={listRef}
          role="listbox"
          aria-activedescendant={activeOpt ? `opt-${String(activeOpt.value)}` : undefined}
          className="absolute left-0 right-0 top-full mt-1 z-[110] rounded-xl border p-1 max-h-56 overflow-y-auto"
          style={{
            backgroundColor: 'var(--vt-surface)',
            borderColor: 'var(--vt-border-strong)',
            boxShadow: '0 8px 24px -8px rgba(0, 0, 0, 0.35)',
            backdropFilter: 'blur(12px)',
          }}
        >
          {options.map((opt, idx) => {
            const isSelected = opt.value === value;
            const isHighlighted = idx === highlightedIndex;
            return (
              <li key={String(opt.value)} role="option" aria-selected={isSelected}>
                <button
                  id={`opt-${String(opt.value)}`}
                  data-opt-idx={idx}
                  type="button"
                  onClick={() => commitIndex(idx)}
                  onMouseEnter={() => setHighlightedIndex(idx)}
                  className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-left text-xs transition-colors cursor-pointer"
                  style={
                    isSelected
                      ? {
                          backgroundColor: 'var(--vt-accent)',
                          color: 'var(--vt-accent-ink)',
                          outline: isHighlighted ? '1px solid var(--vt-brass)' : undefined,
                        }
                      : isHighlighted
                      ? {
                          backgroundColor: 'var(--vt-surface-soft)',
                          color: 'var(--vt-ink)',
                        }
                      : {
                          color: 'var(--vt-ink)',
                        }
                  }
                >
                  <div className="min-w-0 flex-1">
                    <div className={`truncate leading-normal ${isSelected ? 'font-semibold' : 'font-medium'} ${mono ? 'font-mono' : ''}`}>
                      {opt.label}
                    </div>
                    {opt.sublabel && (
                      <div className="text-[10px] opacity-70 truncate mt-0.5">{opt.sublabel}</div>
                    )}
                  </div>
                  {isSelected && <Check className="w-3.5 h-3.5 shrink-0" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
