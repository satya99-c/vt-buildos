import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Boxes,
  MessageSquare,
  Pencil,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useFieldOps, fieldOpsActions } from '../lib/fieldOpsStore';
import { InventoryItem } from '../types';

interface InventoryViewProps {
  autoOpenAddModal?: boolean;
  onModalConsumed?: () => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  autoOpenAddModal,
  onModalConsumed,
}) => {
  const ops = useFieldOps();
  const inventory = ops.materials;
  const [selectedCategory] = useState<string>('All');
  const [searchTerm] = useState('');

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

        <button
          onClick={openAddModal}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-lg shadow-cyan-500/20 transition cursor-pointer self-start md:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          <span>Add Material Item</span>
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-3xl bg-[#0E1424] border border-white/5">
          <div className="text-xs text-slate-400 font-medium">Total Material Stock Valuation</div>
          <div className="text-2xl font-bold text-white mt-1 font-mono-numbers">
            ₹{(totalInventoryValuation / 10000000).toFixed(2)} Cr
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Live warehouse & site balances</div>
        </div>

        <div className="p-5 rounded-3xl bg-[#0E1424] border border-white/5">
          <div className="text-xs text-slate-400 font-medium">Safety Stock Threshold Alerts</div>
          <div className="text-2xl font-bold text-slate-200 mt-1 font-mono-numbers">
            {lowStockCount} {lowStockCount === 1 ? 'Item' : 'Items'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Awaiting re-order quantity</div>
        </div>

        <div className="p-5 rounded-3xl bg-[#0E1424] border border-white/5">
          <div className="text-xs text-slate-400 font-medium">Total Materials Registered</div>
          <div className="text-2xl font-bold text-cyan-400 mt-1 font-mono-numbers">
            {inventory.length} {inventory.length === 1 ? 'Item' : 'Items'}
          </div>
          <div className="text-[11px] text-slate-500 mt-1">Ready for site dispatch</div>
        </div>
      </div>

      {/* Table / Empty State */}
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
