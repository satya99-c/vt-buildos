import React from 'react';
import { InventoryItem } from '../../types';
import { FieldStudioCopy } from '../../data/i18n/fieldStudioCopy';

const getTextureClass = (category: InventoryItem['category']): string => {
  if (category === 'Cement') return 'vt-tex-cement';
  if (category === 'Steel') return 'vt-tex-steel';
  if (category === 'Aggregates') return 'vt-tex-sand';
  if (category === 'Masonry') return 'vt-tex-brick';
  return '';
};

const MaterialIcon: React.FC<{ category: InventoryItem['category'] }> = ({ category }) => {
  const props = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5 };
  if (category === 'Steel') {
    return (
      <svg {...props}>
        <line x1="4" y1="20" x2="20" y2="4" />
        <line x1="4" y1="14" x2="14" y2="4" />
        <line x1="10" y1="20" x2="20" y2="10" />
      </svg>
    );
  }
  if (category === 'Aggregates') {
    return (
      <svg {...props}>
        <path d="M3 19l6-10 4 6 3-4 5 8Z" />
      </svg>
    );
  }
  if (category === 'Masonry') {
    return (
      <svg {...props}>
        <rect x="3" y="5" width="18" height="14" rx="1" />
        <line x1="3" y1="12" x2="21" y2="12" />
        <line x1="12" y1="5" x2="12" y2="12" />
        <line x1="8" y1="12" x2="8" y2="19" />
        <line x1="16" y1="12" x2="16" y2="19" />
      </svg>
    );
  }
  return (
    <svg {...props}>
      <rect x="5" y="4" width="14" height="16" rx="2" />
      <path d="M8 9h8M8 13h8M8 17h5" />
    </svg>
  );
};

interface MaterialsPanelProps {
  copy: FieldStudioCopy;
  theme: 'dark' | 'light';
  materials: InventoryItem[];
  fullWidth: boolean;
  onRequestStock: () => void;
  onStepMaterial: (id: string, delta: number) => void;
}

export const MaterialsPanel: React.FC<MaterialsPanelProps> = ({
  copy: c,
  theme,
  materials,
  fullWidth,
  onRequestStock,
  onStepMaterial,
}) => (
  <section
    id="vt-section-materials"
    className={`${fullWidth ? 'lg:col-span-12' : 'lg:col-span-6'} vt-surface rounded-3xl p-6 space-y-5`}
  >
    <div className="flex items-end justify-between border-b pb-4" style={{ borderColor: 'var(--vt-border)' }}>
      <div>
        <div className="text-xs uppercase tracking-[0.16em]" style={{ color: 'var(--vt-muted)' }}>
          {c.stockEyebrow}
        </div>
        <h2 className="vt-display text-2xl font-medium mt-1" style={{ color: 'var(--vt-ink)' }}>
          {c.stockTitle}
        </h2>
      </div>
      <button
        type="button"
        onClick={onRequestStock}
        className="vt-tactile min-h-[44px] px-4 rounded-xl text-xs font-semibold tracking-wide cursor-pointer flex items-center gap-1.5"
        style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <line x1="12" y1="5" x2="12" y2="19" />
          <line x1="5" y1="12" x2="19" y2="12" />
        </svg>
        <span>{c.reqStock}</span>
      </button>
    </div>

    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
      {materials.map((m) => {
        const shortName =
          m.category === 'Cement'
            ? 'Cement'
            : m.category === 'Steel'
            ? m.name.includes('12mm')
              ? 'Steel 12mm'
              : 'Steel 16mm'
            : m.category === 'Aggregates'
            ? 'River Sand'
            : m.category === 'Masonry'
            ? 'Red Bricks'
            : m.name;
        const shortUnit =
          m.category === 'Cement'
            ? 'bags'
            : m.category === 'Steel'
            ? 'MT'
            : m.category === 'Aggregates'
            ? 'loads'
            : m.category === 'Masonry'
            ? 'pcs'
            : m.unit.split(' ')[0];
        const step = m.category === 'Cement' ? 10 : m.category === 'Masonry' ? 500 : 1;

        return (
          <div
            key={m.id}
            className={`rounded-2xl p-4 flex flex-col justify-between gap-4 min-h-[154px] ${getTextureClass(m.category)}`}
            style={{ backgroundColor: 'var(--vt-bg)', border: '1px solid var(--vt-border)' }}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="font-semibold text-sm" style={{ color: 'var(--vt-ink)' }}>
                  {shortName}
                </div>
                <div className="vt-num text-2xl font-semibold mt-1" style={{ color: 'var(--vt-ink)' }}>
                  {m.closingStock.toLocaleString('en-IN')}{' '}
                  <span className="text-xs font-sans font-normal" style={{ color: 'var(--vt-muted)' }}>
                    {shortUnit}
                  </span>
                </div>
              </div>
              <div
                className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: theme === 'dark' ? 'rgba(14, 14, 12, 0.92)' : 'rgba(244, 241, 236, 0.94)',
                  backdropFilter: 'blur(20px)',
                  border: '1px solid var(--vt-border-strong)',
                }}
              >
                <MaterialIcon category={m.category} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onStepMaterial(m.id, -step)}
                className="vt-tactile min-h-[48px] rounded-xl text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: 'var(--vt-surface)',
                  color: 'var(--vt-ink)',
                  border: '1px solid var(--vt-border)',
                }}
              >
                − {c.usedLabel}
              </button>
              <button
                type="button"
                onClick={() => onStepMaterial(m.id, step)}
                className="vt-tactile min-h-[48px] rounded-xl text-xs font-semibold cursor-pointer"
                style={{ backgroundColor: 'var(--vt-accent)', color: 'var(--vt-accent-ink)' }}
              >
                + {c.inLabel}
              </button>
            </div>
          </div>
        );
      })}
    </div>
  </section>
);
