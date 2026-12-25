import React from 'react';
import { useDialogA11y } from '../hooks/useDialogA11y';
import { createPortal } from 'react-dom';
import {
  X,
  Building,
  Receipt,
  Calculator,
  ShoppingCart,
  Users,
  Camera,
  Boxes,
} from 'lucide-react';

interface QuickCreateModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectAction: (actionId: string) => void;
}

export const QuickCreateModal: React.FC<QuickCreateModalProps> = ({
  isOpen,
  onClose,
  onSelectAction,
}) => {
  const dialogRef = useDialogA11y(isOpen, onClose);

  if (!isOpen || typeof document === 'undefined') return null;

  const actions = [
    { id: 'workforce', label: 'Mark Crew Attendance', desc: "Record today's workers & daily wages", icon: Users, color: 'text-emerald-400' },
    { id: 'inventory', label: 'Add or Issue Materials', desc: 'Update cement, steel, sand & brick stock', icon: Boxes, color: 'text-cyan-300' },
    { id: 'siteops', label: 'Log Site Update or Photo', desc: "Speak or upload today's site progress", icon: Camera, color: 'text-yellow-400' },
    { id: 'projects', label: 'New Construction Site', desc: 'Create a site with location & budget', icon: Building, color: 'text-cyan-400' },
    { id: 'boq', label: 'Estimate Building Cost', desc: 'Calculate cement, steel & labour quote', icon: Calculator, color: 'text-purple-400' },
    { id: 'procurement', label: 'Order Materials (PO)', desc: 'Request delivery from suppliers', icon: ShoppingCart, color: 'text-amber-400' },
    { id: 'finance', label: 'Record Payment or Bill', desc: 'Log advance, wage payout or vendor bill', icon: Receipt, color: 'text-rose-400' },
  ];

  return createPortal(
    <div
      ref={dialogRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-create-title"
      onClick={onClose}
      className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-[#090D16] border border-white/10 rounded-3xl w-full max-w-xl p-6 space-y-4 shadow-2xl"
      >
        <div className="flex justify-between items-center border-b border-white/5 pb-3">
          <div>
            <h3 id="quick-create-title" className="text-base font-bold text-white tracking-wide">Quick Actions</h3>
            <p className="text-xs text-slate-400">Tap an action to jump straight into daily site work</p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close Quick Actions"
            className="p-2 rounded-full bg-slate-900 border border-white/10 text-slate-400 hover:text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          {actions.map((act) => {
            const Icon = act.icon;
            return (
              <button
                key={act.id}
                onClick={() => {
                  onSelectAction(act.id);
                  onClose();
                }}
                className="min-h-[72px] p-3.5 rounded-2xl bg-[#0E1424] border border-white/5 hover:border-cyan-500/50 hover:bg-[#141C30] transition text-left cursor-pointer flex items-center gap-3.5 group"
              >
                <div className={`w-11 h-11 rounded-2xl shrink-0 flex items-center justify-center bg-[#070B14] border border-white/5 group-hover:scale-105 transition ${act.color}`}>
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-white group-hover:text-cyan-300 transition-colors leading-snug">
                    {act.label}
                  </div>
                  <div className="text-[11px] text-slate-400 mt-0.5 line-clamp-2">
                    {act.desc}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        <div className="pt-2 text-center text-[11px] text-slate-500">
          Tip: You can also press <kbd className="bg-slate-900 border border-white/10 text-slate-300 px-2 py-0.5 rounded-md font-mono">⌘K</kbd> anywhere to search or run actions.
        </div>
      </div>
    </div>,
    document.body
  );
};
