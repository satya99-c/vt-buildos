import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Boxes,
  MessageSquare,
  Pencil,
  Plus,
  Minus,
  Trash2,
  X,
  LayoutGrid,
  Table2,
  AlertTriangle,
  CheckCircle2,
  IndianRupee,
  Package,
  Layers,
  Mountain,
  BrickWall,
  Zap,
  Droplets,
  PaintBucket,
} from 'lucide-react';
import { useFieldOps, fieldOpsActions } from '../lib/fieldOpsStore';
import {
  CORE_MATERIAL_PRESETS,
  getMaterialStep,
} from '../lib/visualUiHelpers';
import { InventoryItem } from '../types';
import { SpeakButton } from './SpeakButton';
import { useLanguage } from '../i18n';

interface InventoryViewProps {
  easyMode?: boolean;
  autoOpenAddModal?: boolean;
  onModalConsumed?: () => void;
}

function getMaterialVisual(category: string, name: string): {
  Icon: React.ComponentType<{ className?: string }>;
  tileClass: string;
} {
  const key = `${category} ${name}`.toLowerCase();
  if (key.includes('cement')) {
    return { Icon: Package, tileClass: 'bg-amber-500/15 border-amber-500/30 text-amber-500' };
  }
  if (key.includes('steel') || key.includes('rebar') || key.includes('tmt')) {
    return { Icon: Layers, tileClass: 'bg-cyan-500/15 border-cyan-500/30 text-cyan-500' };
  }
  if (key.includes('sand') || key.includes('aggregate') || key.includes('metal') || key.includes('gravel')) {
    return { Icon: Mountain, tileClass: 'bg-orange-500/15 border-orange-500/30 text-orange-500' };
  }
  if (key.includes('brick') || key.includes('block') || key.includes('masonry')) {
    return { Icon: BrickWall, tileClass: 'bg-rose-500/15 border-rose-500/30 text-rose-500' };
  }
  if (key.includes('electric')) {
    return { Icon: Zap, tileClass: 'bg-yellow-500/15 border-yellow-500/30 text-yellow-500' };
  }
  if (key.includes('plumb') || key.includes('pipe')) {
    return { Icon: Droplets, tileClass: 'bg-blue-500/15 border-blue-500/30 text-blue-500' };
  }
  if (key.includes('paint') || key.includes('finish') || key.includes('tile')) {
    return { Icon: PaintBucket, tileClass: 'bg-indigo-500/15 border-indigo-500/30 text-indigo-500' };
  }
  return { Icon: Boxes, tileClass: 'bg-emerald-500/15 border-emerald-500/30 text-emerald-500' };
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  easyMode = false,
  autoOpenAddModal,
  onModalConsumed,
}) => {
  const ops = useFieldOps();
  const { t } = useLanguage();
  const inventory = ops.materials;
  const [selectedCategory] = useState<string>('All');
  const [searchTerm] = useState('');
  const [viewMode, setViewMode] = useState<'visual' | 'table'>(easyMode ? 'visual' : 'table');

  useEffect(() => {
    setViewMode(easyMode ? 'visual' : 'table');
  }, [easyMode]);

  // Add / Edit material modal
  const [showAddItemModal, setShowAddItemModal] = useState(false);
  const [editingItemId, setEditingItemId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (autoOpenAddModal) {
      setEditingItemId(null);
      setShowAddItemModal(true);
      if (onModalConsumed) onModalConsumed();
    }
  }, [autoOpenAddModal, onModalConsumed]);

  useEffect(() => {
    if (!showAddItemModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowAddItemModal(false);
        setEditingItemId(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showAddItemModal]);

  const [newItemName, setNewItemName] = useState('');
  const [newItemCat, setNewItemCat] = useState<'Cement' | 'Steel' | 'Aggregates' | 'Masonry' | 'Electrical' | 'Plumbing' | 'Finishes'>('Cement');
  const [newItemUnit, setNewItemUnit] = useState('Bags');
  const [newItemStock, setNewItemStock] = useState(0);
  const [newItemPurchased, setNewItemPurchased] = useState(0);
  const [newItemIssued, setNewItemIssued] = useState(0);
  const [newItemRate, setNewItemRate] = useState(0);
  const [newItemMin, setNewItemMin] = useState(50);

  const openAddModal = () => {
    setEditingItemId(null);
    setNewItemName('');
    setNewItemCat('Cement');
    setNewItemUnit('Bags');
    setNewItemStock(0);
    setNewItemPurchased(0);
    setNewItemIssued(0);
    setNewItemRate(0);
    setNewItemMin(50);
    setShowAddItemModal(true);
  };

  const openEditModal = (item: InventoryItem) => {
    setEditingItemId(item.id);
    setNewItemName(item.name);
    setNewItemCat(item.category);
    setNewItemUnit(item.unit);
    setNewItemStock(item.openingStock);
    setNewItemPurchased(item.purchased);
    setNewItemIssued(item.issued);
    setNewItemRate(item.unitRate);
    setNewItemMin(item.minSafetyLevel);
    setConfirmDeleteId(null);
    setShowAddItemModal(true);
  };

  const handleSaveItem = () => {
    if (!newItemName.trim()) return;
    if (editingItemId) {
      fieldOpsActions.updateMaterial(editingItemId, {
        name: newItemName,
        category: newItemCat,
        unit: newItemUnit,
        openingStock: Number(newItemStock),
        purchased: Number(newItemPurchased),
        issued: Number(newItemIssued),
        minSafetyLevel: Number(newItemMin),
        unitRate: Number(newItemRate),
      });
    } else {
      fieldOpsActions.addMaterial({
        name: newItemName,
        category: newItemCat,
        unit: newItemUnit,
        openingStock: Number(newItemStock),
        minSafetyLevel: Number(newItemMin),
        unitRate: Number(newItemRate),
      });
    }
    setEditingItemId(null);
    setNewItemName('');
    setNewItemStock(0);
    setNewItemPurchased(0);
    setNewItemIssued(0);
    setNewItemRate(0);
    setShowAddItemModal(false);
  };

  const previewClosingStock = Math.max(0, Number(newItemStock) + Number(newItemPurchased) - Number(newItemIssued));

  const categories = ['All', 'Cement', 'Steel', 'Aggregates', 'Masonry', 'Electrical', 'Plumbing', 'Finishes'];

  const filteredItems = inventory.filter((item) => {
    const matchesCat = selectedCategory === 'All' || item.category === selectedCategory;
    const matchesSearch = item.name.toLowerCase().includes(searchTerm.toLowerCase());
    return matchesCat && matchesSearch;
  });

  const totalInventoryValuation = inventory.reduce(
    (acc, item) => acc + item.closingStock * item.unitRate,
    0
  );
  const lowStockCount = inventory.filter((i) => i.closingStock <= i.minSafetyLevel).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-xl bg-cyan-500/10 border border-cyan-500/30 text-cyan-400">
              <Boxes className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-xl font-extrabold text-white">Construction Inventory & Materials</h1>
              <p className="text-xs text-slate-400">
                Audited stock movements formula: <code>Opening + Purchased − Issued = Closing Stock</code>
              </p>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
          <div
            role="group"
            aria-label="Inventory view mode"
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
              <span>Tiles</span>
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
            text={`${inventory.length} materials tracked. ${lowStockCount} low stock alerts.`}
            label={t.audio.listenTo('Stock summary')}
            size="md"
          />
          <button
            onClick={openAddModal}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 transition cursor-pointer"
          >
            <Plus className="w-4 h-4 stroke-[3]" />
            <span>Add Material Item</span>
          </button>
        </div>
      </div>

      {/* KPI Stats with Icons + Large Numerals (never color alone) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-3xl bg-[#0E1424] border border-white/5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <IndianRupee className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>Total Stock Value</span>
          </div>
          <div className="text-3xl font-extrabold text-white mt-1.5 font-mono-numbers">
            ₹{(totalInventoryValuation / 10000000).toFixed(2)} Cr
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Live warehouse & site balances</div>
        </div>

        <div className="p-5 rounded-3xl bg-[#0E1424] border border-white/5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <AlertTriangle className={`w-4 h-4 shrink-0 ${lowStockCount > 0 ? 'text-rose-500' : 'text-emerald-500'}`} />
            <span>Low Stock Alerts</span>
          </div>
          <div className="text-3xl font-extrabold text-white mt-1.5 font-mono-numbers">
            {lowStockCount} {lowStockCount === 1 ? 'Item' : 'Items'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            {lowStockCount > 0 ? 'Needs re-order soon' : 'All stock above safe level'}
          </div>
        </div>

        <div className="p-5 rounded-3xl bg-[#0E1424] border border-white/5">
          <div className="flex items-center gap-1.5 text-xs text-slate-400 font-medium">
            <Boxes className="w-4 h-4 text-emerald-500 shrink-0" />
            <span>Total Materials</span>
          </div>
          <div className="text-3xl font-extrabold text-white mt-1.5 font-mono-numbers">
            {inventory.length} {inventory.length === 1 ? 'Item' : 'Items'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Ready for site dispatch</div>
        </div>
      </div>

      {/* Visual Material Tiles OR Detailed Inventory Table */}
      {viewMode === 'visual' ? (
        filteredItems.length === 0 ? (
          <div className="rounded-3xl border border-white/5 bg-[#0E1424] p-6 sm:p-8 space-y-5">
            <div className="text-center space-y-2">
              <Boxes className="w-10 h-10 text-slate-600 mx-auto" />
              <div className="text-base font-bold text-white">Add Core Site Materials in 1 Tap</div>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                No typing needed — tap any tile below to start tracking Cement, Steel, Sand, or Bricks.
              </p>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {CORE_MATERIAL_PRESETS.map((preset) => {
                const { Icon, tileClass } = getMaterialVisual(preset.category, preset.name);
                return (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() =>
                      fieldOpsActions.addMaterial({
                        name: preset.name,
                        category: preset.category,
                        unit: preset.unit,
                        openingStock: preset.openingStock,
                        minSafetyLevel: preset.minSafetyLevel,
                        unitRate: preset.unitRate,
                      })
                    }
                    className="p-4 rounded-2xl bg-[#090D16] border border-white/10 hover:border-cyan-400/50 flex flex-col items-center gap-2 transition cursor-pointer"
                  >
                    <div className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${tileClass}`}>
                      <Icon className="w-6 h-6" />
                    </div>
                    <span className="text-sm font-bold text-white">{preset.shortLabel}</span>
                    <span className="text-[11px] text-slate-400">
                      + Add {preset.openingStock} {preset.unit}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4" data-testid="inventory-visual-grid">
            {filteredItems.map((item) => {
              const isLow = item.closingStock <= item.minSafetyLevel;
              const step = getMaterialStep(item.unit, item.category);
              const { Icon, tileClass } = getMaterialVisual(item.category, item.name);
              return (
                <div
                  key={item.id}
                  data-material-card={item.id}
                  className="bg-[#0E1424] rounded-3xl border border-white/10 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-14 h-14 rounded-2xl border flex items-center justify-center shrink-0 ${tileClass}`}>
                        <Icon className="w-7 h-7" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-base font-extrabold text-white leading-snug">{item.name}</div>
                        <div className="flex items-center flex-wrap gap-1.5 mt-1">
                          <span className="text-[11px] text-slate-400 font-medium">{item.category}</span>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-bold whitespace-nowrap ${
                              isLow
                                ? 'bg-rose-500/15 text-rose-500 border-rose-500/30'
                                : 'bg-emerald-500/15 text-emerald-500 border-emerald-500/30'
                            }`}
                          >
                            {isLow ? (
                              <>
                                <AlertTriangle className="w-3 h-3 shrink-0" />
                                <span>Low Stock</span>
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="w-3 h-3 shrink-0" />
                                <span>Stock OK</span>
                              </>
                            )}
                          </span>
                        </div>
                      </div>
                    </div>
                    <SpeakButton
                      text={`${item.name}: ${item.closingStock} ${item.unit}, ${isLow ? 'low stock' : 'stock okay'}`}
                      label={t.audio.listenTo(item.name)}
                      size="sm"
                    />
                  </div>

                  <div className="flex items-baseline justify-between gap-3 px-4 py-3 rounded-2xl bg-[#090D16] border border-white/5">
                    <div className="flex items-baseline gap-2 min-w-0">
                      <span
                        data-testid={`stock-count-${item.id}`}
                        className="text-2xl font-extrabold text-white font-mono-numbers whitespace-nowrap"
                      >
                        {item.closingStock.toLocaleString('en-IN')}
                      </span>
                      <span className="text-sm font-semibold text-slate-400 truncate">{item.unit}</span>
                    </div>
                    <span className="text-[11px] text-slate-400 font-mono-numbers whitespace-nowrap shrink-0">
                      Min {item.minSafetyLevel.toLocaleString('en-IN')}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      disabled={item.closingStock <= 0}
                      onClick={() => fieldOpsActions.stepMaterial(item.id, -step, 'Visual Stock')}
                      className="min-h-[54px] rounded-2xl bg-rose-600 border border-rose-500 hover:bg-rose-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Minus className="w-5 h-5 stroke-[2.5] shrink-0" />
                      <span>Used (−{step})</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fieldOpsActions.stepMaterial(item.id, step, 'Visual Stock')}
                      className="min-h-[54px] rounded-2xl bg-emerald-600 border border-emerald-500 hover:bg-emerald-500 text-white font-bold text-sm flex items-center justify-center gap-2 transition cursor-pointer"
                    >
                      <Plus className="w-5 h-5 stroke-[2.5] shrink-0" />
                      <span>Came In (+{step})</span>
                    </button>
                  </div>

                  {isLow && (
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(
                        `VT BuildOS Purchase Request\nSite: ${ops.siteName}\nMaterial: ${item.name}\nCurrent Stock: ${item.closingStock} ${item.unit} (Min: ${item.minSafetyLevel})\nSuggested Order: ${Math.max(10, item.minSafetyLevel * 2 - item.closingStock)} ${item.unit}\nPlease share rate & delivery ETA.`
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-500 border border-emerald-500/30 text-xs font-bold transition"
                    >
                      <MessageSquare className="w-4 h-4" />
                      <span>Order More on WhatsApp</span>
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="rounded-3xl border border-white/5 bg-[#0E1424] overflow-hidden">
          {filteredItems.length === 0 ? (
            <div className="p-12 text-center space-y-3">
              <Boxes className="w-10 h-10 text-slate-600 mx-auto" />
              <div className="text-sm font-semibold text-slate-300">Inventory Catalog is Empty</div>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Ready to record your construction materials (Cement, Steel, Aggregates, Bricks, MEP). Click "+ Add Material Item" to add your opening stock.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-white/5 bg-[#090D16] text-slate-400 font-semibold">
                    <th className="p-4">Material Description</th>
                    <th className="p-4">Category</th>
                    <th className="p-4 text-right font-mono">Opening Stock</th>
                    <th className="p-4 text-right font-mono text-emerald-400">Purchased (+)</th>
                    <th className="p-4 text-right font-mono text-rose-400">Issued to Sites (−)</th>
                    <th className="p-4 text-right font-mono text-cyan-300 font-bold">Closing Stock</th>
                    <th className="p-4 text-right font-mono">Unit Rate</th>
                    <th className="p-4 text-center">Quick Adjust</th>
                    <th className="p-4 text-center">Safety Level</th>
                    <th className="p-4 text-center">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-medium">
                  {filteredItems.map((item) => {
                    const isLow = item.closingStock <= item.minSafetyLevel;
                    return (
                    <tr key={item.id} className="hover:bg-white/[0.02] transition">
                      <td className="p-4 font-bold text-white">
                        <div>{item.name}</div>
                        <div className="text-[10px] text-slate-500 font-normal">Unit: {item.unit}</div>
                      </td>
                      <td className="p-4 text-slate-300">{item.category}</td>
                      <td className="p-4 text-right font-mono text-slate-300">{item.openingStock}</td>
                      <td className="p-4 text-right font-mono text-emerald-400">+{item.purchased}</td>
                      <td className="p-4 text-right font-mono text-rose-400">−{item.issued}</td>
                      <td className="p-4 text-right font-mono text-cyan-300 font-bold">{item.closingStock}</td>
                      <td className="p-4 text-right font-mono text-slate-300">₹{item.unitRate}</td>
                      <td className="p-4 text-center">
                        <div className="inline-flex items-center gap-1 bg-[#090D16] p-1 rounded-xl border border-white/10">
                          <button
                            type="button"
                            onClick={() => fieldOpsActions.stepMaterial(item.id, -10, 'Inventory ERP')}
                            className="px-2 py-1 rounded-lg text-[10px] font-mono font-bold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                          >
                            −10
                          </button>
                          <button
                            type="button"
                            onClick={() => fieldOpsActions.stepMaterial(item.id, 10, 'Inventory ERP')}
                            className="px-2 py-1 rounded-lg text-[10px] font-mono font-bold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                          >
                            +10
                          </button>
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] border whitespace-nowrap ${
                              isLow
                                ? 'bg-rose-500/15 text-rose-300 border-rose-500/30 font-bold'
                                : 'text-slate-300 border-white/10'
                            }`}
                            style={
                              !isLow
                                ? { backgroundColor: 'var(--vt-surface-soft)', color: 'var(--vt-muted)', borderColor: 'var(--vt-border)' }
                                : undefined
                            }
                          >
                            {isLow ? `LOW · Min ${item.minSafetyLevel}` : `Min ${item.minSafetyLevel}`}
                          </span>
                          {isLow && (
                            <a
                              href={`https://wa.me/?text=${encodeURIComponent(
                                `VT BuildOS Purchase Request\nSite: ${ops.siteName}\nMaterial: ${item.name}\nCurrent Stock: ${item.closingStock} ${item.unit} (Min: ${item.minSafetyLevel})\nSuggested Order: ${Math.max(10, item.minSafetyLevel * 2 - item.closingStock)} ${item.unit}\nPlease share rate & delivery ETA.`
                              )}`}
                              target="_blank"
                              rel="noreferrer"
                              title="Draft supplier PO on WhatsApp"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold transition whitespace-nowrap"
                            >
                              <MessageSquare className="w-3 h-3" />
                              <span>WA PO</span>
                            </a>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-center">
                        {confirmDeleteId === item.id ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                fieldOpsActions.deleteMaterial(item.id);
                                setConfirmDeleteId(null);
                              }}
                              className="px-2 py-1 rounded-lg bg-rose-500/20 border border-rose-500/40 text-rose-300 text-[10px] font-bold cursor-pointer"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-2 py-1 rounded-lg border border-white/10 text-slate-400 text-[10px] cursor-pointer"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(item)}
                              aria-label={`Edit ${item.name}`}
                              title="Edit material details"
                              className="p-1.5 rounded-lg border border-white/10 text-slate-300 hover:text-cyan-300 hover:border-cyan-400/40 transition cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(item.id)}
                              aria-label={`Delete ${item.name}`}
                              title="Delete material"
                              className="p-1.5 rounded-lg border border-white/10 text-slate-400 hover:text-rose-300 hover:border-rose-400/40 transition cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add Item Modal (portaled above Sidebar stacking context) */}
      {showAddItemModal &&
        typeof document !== 'undefined' &&
        createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="add-material-title"
          onClick={() => {
            setShowAddItemModal(false);
            setEditingItemId(null);
          }}
          className="fixed inset-0 z-[100] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-[#090D16] border border-white/10 rounded-3xl w-full max-w-md p-6 space-y-4 shadow-2xl"
          >
            <div className="flex justify-between items-center border-b border-white/5 pb-3">
              <h3 id="add-material-title" className="text-base font-bold text-white">
                {editingItemId ? 'Edit Material Details' : 'Add New Material Item'}
              </h3>
              <button
                onClick={() => {
                  setShowAddItemModal(false);
                  setEditingItemId(null);
                }}
                aria-label="Close material modal"
                className="p-1.5 rounded-full bg-slate-900 border border-white/10 text-slate-400 hover:text-white transition cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              {!editingItemId && (
                <div>
                  <label className="text-slate-400 block mb-1.5">Quick Pick Material</label>
                  <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto pr-1">
                    {[
                      { name: 'Cement', category: 'Cement', unit: 'Qty', min: 0, rate: 0 },
                      { name: 'Sand', category: 'Aggregates', unit: 'Units', min: 0, rate: 0 },
                      { name: 'Bricks', category: 'Masonry', unit: 'Pieces', min: 0, rate: 0 },
                      { name: '8mm Iron', category: 'Steel', unit: 'Tons', min: 0, rate: 0 },
                      { name: '10mm Iron', category: 'Steel', unit: 'Tons', min: 0, rate: 0 },
                      { name: '12mm Iron', category: 'Steel', unit: 'Tons', min: 0, rate: 0 },
                      { name: '16mm Iron', category: 'Steel', unit: 'Tons', min: 0, rate: 0 },
                      { name: '20mm Iron', category: 'Steel', unit: 'Tons', min: 0, rate: 0 },
                      { name: '25mm Iron', category: 'Steel', unit: 'Tons', min: 0, rate: 0 },
                      { name: 'Binding Wire', category: 'Steel', unit: 'Kg', min: 0, rate: 0 },
                      { name: '20mm Metal / Aggregate', category: 'Aggregates', unit: 'Units', min: 0, rate: 0 },
                      { name: 'Electrical Pipes & Conduits', category: 'Electrical', unit: 'Pieces', min: 0, rate: 0 },
                      { name: 'Plumbing PVC Pipes', category: 'Plumbing', unit: 'Pieces', min: 0, rate: 0 },
                    ].map((preset) => (
                      <button
                        key={preset.name}
                        type="button"
                        onClick={() => {
                          setNewItemName(preset.name);
                          setNewItemCat(preset.category as InventoryItem['category']);
                          setNewItemUnit(preset.unit);
                          setNewItemMin(preset.min);
                          setNewItemRate(preset.rate);
                        }}
                        className="px-2.5 py-1 rounded-full bg-[#0E1424] hover:bg-cyan-500/20 border border-white/10 hover:border-cyan-500/40 text-slate-200 hover:text-cyan-200 transition cursor-pointer"
                      >
                        {preset.name}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="text-slate-400 block mb-1">Material Name</label>
                <input
                  type="text"
                  value={newItemName}
                  onChange={(e) => setNewItemName(e.target.value)}
                  placeholder="e.g. UltraTech PPC Cement (50kg Bag)"
                  className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-500/50"
                />
              </div>

              <div>
                <label className="text-slate-400 block mb-1">Category</label>
                <select
                  value={newItemCat}
                  onChange={(e) => setNewItemCat(e.target.value as any)}
                  className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-500/50"
                >
                  <option value="Cement">Cement</option>
                  <option value="Steel">Steel</option>
                  <option value="Aggregates">Aggregates</option>
                  <option value="Masonry">Masonry</option>
                  <option value="Electrical">Electrical</option>
                  <option value="Plumbing">Plumbing</option>
                  <option value="Finishes">Finishes</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">Unit</label>
                  <input
                    type="text"
                    value={newItemUnit}
                    onChange={(e) => setNewItemUnit(e.target.value)}
                    placeholder="Bags, MT, Pcs"
                    className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Unit Rate (₹)</label>
                  <input
                    type="number"
                    value={newItemRate === 0 ? '' : newItemRate}
                    placeholder="0"
                    onChange={(e) => setNewItemRate(e.target.value === '' ? 0 : Number(e.target.value))}
                    className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-slate-400 block mb-1">Opening Stock</label>
                  <input
                    type="number"
                    min={0}
                    value={newItemStock === 0 ? '' : newItemStock}
                    placeholder="0"
                    onChange={(e) => setNewItemStock(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
                    className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Min Safety Threshold</label>
                  <input
                    type="number"
                    min={0}
                    value={newItemMin === 0 ? '' : newItemMin}
                    placeholder="0"
                    onChange={(e) => setNewItemMin(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
                    className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
              </div>

              {editingItemId && (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-slate-400 block mb-1">Purchased (+)</label>
                      <input
                        type="number"
                        min={0}
                        value={newItemPurchased === 0 ? '' : newItemPurchased}
                        placeholder="0"
                        onChange={(e) => setNewItemPurchased(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
                        className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-cyan-500/50"
                      />
                    </div>
                    <div>
                      <label className="text-slate-400 block mb-1">Issued to Sites (−)</label>
                      <input
                        type="number"
                        min={0}
                        value={newItemIssued === 0 ? '' : newItemIssued}
                        placeholder="0"
                        onChange={(e) => setNewItemIssued(e.target.value === '' ? 0 : Math.max(0, Number(e.target.value)))}
                        className="w-full bg-[#0E1424] border border-white/10 rounded-xl p-2.5 text-white font-mono focus:outline-none focus:border-cyan-500/50"
                      />
                    </div>
                  </div>
                  <div className="rounded-xl px-3 py-2 border border-white/10 bg-[#0E1424] flex items-center justify-between text-[11px] font-mono">
                    <span className="text-slate-400">Closing Stock (auto):</span>
                    <strong className="text-cyan-300">
                      {previewClosingStock.toLocaleString('en-IN')} {newItemUnit}
                    </strong>
                  </div>
                </>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-white/5 text-xs">
              <button
                onClick={() => {
                  setShowAddItemModal(false);
                  setEditingItemId(null);
                }}
                className="px-4 py-2 rounded-xl bg-slate-900 border border-white/10 text-slate-300 hover:text-white transition cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveItem}
                className="px-5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 font-bold text-slate-950 transition cursor-pointer"
              >
                {editingItemId ? 'Save Changes' : 'Save Material'}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
