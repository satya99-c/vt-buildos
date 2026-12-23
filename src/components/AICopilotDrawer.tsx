import React, { useEffect, useState } from 'react';
import { X, Sparkles, Send, Bot } from 'lucide-react';
import { useFieldOps } from '../lib/fieldOpsStore';

interface AICopilotDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  onNavigateToBoq: () => void;
}

export const AICopilotDrawer: React.FC<AICopilotDrawerProps> = ({
  isOpen,
  onClose,
  onNavigateToBoq,
}) => {
  const ops = useFieldOps();
  const [messages, setMessages] = useState<{ sender: 'ai' | 'user'; text: string; time: string }[]>([
    {
      sender: 'ai',
      text: `Hello! I'm your VT BuildOS Copilot connected live to ${ops.siteName}. Ask about today's crew, cement stock, urgent safety alerts, pending deliveries, demo leads, or BOQ estimates.`,
      time: 'Just now',
    },
  ]);
  const [input, setInput] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const quickPrompts = [
    "What's urgent today?",
    'How much cement is left?',
    'Crew attendance today?',
    'Pending deliveries & leads?',
    'Calculate BOQ estimate',
  ];

  const answerFromLiveStore = (query: string): string => {
    const q = query.toLowerCase();
    const present = ops.workers.filter((w) => w.status !== 'A').length;
    const total = ops.workers.length;
    const payroll = ops.workers.reduce((sum, w) => sum + w.toPayToday, 0);
    const pending = ops.approvals.filter((a) => a.status === 'pending');
    const urgent = pending.filter((a) => a.urgent);
    const deliveries = pending.filter((a) => a.kind === 'Delivery');
    const cement = ops.materials[0];
    const doneTasks = ops.tasks.filter((t) => t.done).length;

    if (q.includes('urgent') || q.includes('safety') || q.includes('hazard') || q.includes('alert')) {
      if (urgent.length === 0) {
        return `No urgent hazards right now on ${ops.siteName}. You have ${pending.length} routine approval(s) pending in Command Suite.`;
      }
      return `${urgent.length} urgent alert(s) on ${ops.siteName}: "${urgent[0].title}" (from ${urgent[0].from}). Open Command Suite → Approvals to act on it immediately.`;
    }
    if (q.includes('cement') || q.includes('stock') || q.includes('material') || q.includes('bag')) {
      if (!cement) return 'No materials are loaded yet for this site.';
      const low = ops.materials.filter((m) => m.closingStock <= m.minSafetyLevel);
      return `Cement closing stock: ${cement.closingStock} ${cement.unit} (${cement.closingStock < 50 ? 'LOW — reorder recommended' : 'healthy'}). ${low.length > 0 ? `${low.length} item(s) are at/below safety threshold.` : 'All tracked items are above safety levels.'}`;
    }
    if (q.includes('crew') || q.includes('worker') || q.includes('attendance') || q.includes('muster') || q.includes('payroll')) {
      return `Today's crew on ${ops.siteName}: ${present}/${total} workers present (${total > 0 ? Math.round((present / total) * 100) : 0}%). Estimated payout today: ₹${payroll.toLocaleString('en-IN')}.`;
    }
    if (q.includes('deliver') || q.includes('lead') || q.includes('demo') || q.includes('crm')) {
      return `Pending deliveries: ${deliveries.length}. CRM leads logged: ${ops.leads.length}. Demo approvals waiting: ${pending.filter((a) => a.kind === 'Demo').length}.`;
    }
    if (q.includes('task') || q.includes('progress') || q.includes('work')) {
      return `Site tasks: ${doneTasks}/${ops.tasks.length} complete (${ops.tasks.length > 0 ? Math.round((doneTasks / ops.tasks.length) * 100) : 0}%), with ${ops.photoCount} stamped proof photo(s).`;
    }
    if (q.includes('boq') || q.includes('estimate') || q.includes('cost')) {
      onNavigateToBoq();
      return 'Opening the BOQ & Cost Estimator! Enter plot dimensions, floors, and finish quality to compute concrete, steel, sand, bricks, and PDF quote.';
    }
    if (q.includes('project')) {
      return 'Click "+ Add New Project" under Projects & Portfolio or use Quick Create in the header to add a new construction site.';
    }
    return `Live snapshot for ${ops.siteName}: ${present}/${total} crew present · ${cement?.closingStock ?? 0} ${cement?.unit ?? 'units'} cement · ${urgent.length} urgent · ${deliveries.length} deliveries · ${ops.leads.length} CRM leads.`;
  };

  const handleSend = (userText?: string) => {
    const textToSend = userText || input;
    if (!textToSend.trim()) return;

    const newMsg = { sender: 'user' as const, text: textToSend, time: 'Just now' };
    setMessages((prev) => [...prev, newMsg]);
    setInput('');

    const reply = answerFromLiveStore(textToSend);
    setTimeout(() => {

      setMessages((prev) => [...prev, { sender: 'ai', text: reply, time: 'Just now' }]);
    }, 220);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-y-0 right-0 z-50 w-full sm:w-[420px] bg-[#0A0E1A] border-l border-slate-800 shadow-2xl flex flex-col justify-between"
      role="dialog"
      aria-label="BuildOS AI Assistant"
    >
      {/* Header */}
      <div className="p-4 border-b border-slate-800 bg-[#0E1424] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-[#141C2E] text-cyan-400 border border-cyan-400/40 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-white">BuildOS AI Assistant</h3>
            <span className="text-[10px] text-cyan-400 font-mono">Live · {ops.siteName}</span>
          </div>
        </div>

        <button
          onClick={onClose}
          aria-label="Close AI Assistant"
          className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-white transition cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3.5">
        {messages.map((m, i) => (
          <div key={i} className={`flex gap-2.5 ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            {m.sender === 'ai' && (
              <div className="w-7 h-7 rounded-2xl bg-[#141C2E] text-cyan-300 border border-cyan-400/40 flex items-center justify-center shrink-0 mt-0.5">
                <Bot className="w-3.5 h-3.5" />
              </div>
            )}
            <div
              className={`p-3.5 rounded-2xl text-xs max-w-[85%] leading-relaxed ${
                m.sender === 'user'
                  ? 'bg-cyan-400 text-slate-950 font-bold'
                  : 'bg-[#111726] border border-slate-800 text-slate-200'
              }`}
            >
              <div>{m.text}</div>
              <div className={`text-[9px] mt-1 font-mono text-right ${m.sender === 'user' ? 'text-slate-800 font-medium' : 'text-slate-500'}`}>
                {m.time}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Quick Prompts */}
      <div className="px-4 py-2.5 border-t border-slate-800 bg-[#0C111E]">
        <div className="text-[10px] text-slate-400 mb-1.5 font-bold uppercase">Live Quick Checks:</div>
        <div className="flex flex-wrap gap-1.5">
          {quickPrompts.map((p, idx) => (
            <button
              key={idx}
              onClick={() => handleSend(p)}
              className="text-[10px] bg-[#141C2E] hover:bg-[#1a253d] text-cyan-300 border border-cyan-400/30 px-3 py-1 rounded-xl transition cursor-pointer"
            >
              {p}
            </button>
          ))}
        </div>
      </div>

      {/* Input */}
      <div className="p-3 border-t border-slate-800 bg-[#0E1424] flex items-center gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && handleSend()}
          placeholder="Ask about crew, cement, alerts, deliveries, BOQ..."
          className="flex-1 bg-[#111726] border border-slate-700/80 rounded-2xl px-3.5 py-2 text-xs text-white focus:outline-none focus:border-cyan-400"
        />
        <button
          onClick={() => handleSend()}
          aria-label="Send message"
          className="p-2.5 rounded-2xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 transition cursor-pointer shadow-sm"
        >
          <Send className="w-4 h-4 stroke-[2.5]" />
        </button>
      </div>
    </div>
  );
};
