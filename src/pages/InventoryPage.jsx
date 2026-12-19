import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, AlertTriangle, ArrowUpCircle, ArrowDownCircle, History } from 'lucide-react';
import { inventoryApi } from '../services/api';
import { useApp } from '../hooks/useAppContext';
import { SimulatedBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { LoadingState, ErrorState, EmptyState } from '../components/LoadingState';
import { RESOURCE_TYPES, formatNumber } from '../utils/formatters';

export function InventoryPage() {
  const { permissions, globalSearch, addToast } = useApp();
  const [items, setItems] = useState([]);
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [healthTab, setHealthTab] = useState('All');

  const [createOpen, setCreateOpen] = useState(false);
  const [adjustItem, setAdjustItem] = useState(null);
  const [adjustDelta, setAdjustDelta] = useState(50);
  const [adjustReason, setAdjustReason] = useState('');

  const [form, setForm] = useState({
    resourceType: 'Blankets',
    itemName: '',
    quantity: 100,
    unit: 'units',
    minThreshold: 200,
    warehouseLocation: 'Central Logistics Hub — Islamabad',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await inventoryApi.list();
      setItems(res.items || []);
      setHistory(res.history || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = (search || globalSearch).toLowerCase();
    return items.filter((i) => {
      const isLow = i.quantity < i.minThreshold;
      if (healthTab === 'Low Stock' && !isLow) return false;
      if (healthTab === 'Healthy' && isLow) return false;
      if (typeFilter !== 'All' && i.resourceType !== typeFilter) return false;
      if (q && !`${i.id} ${i.itemName} ${i.resourceType} ${i.warehouseLocation}`.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [items, search, globalSearch, typeFilter, healthTab]);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await inventoryApi.create({
        ...form,
        quantity: Number(form.quantity),
        minThreshold: Number(form.minThreshold),
      });
      addToast('Inventory item added');
      setCreateOpen(false);
      setForm({
        resourceType: 'Blankets',
        itemName: '',
        quantity: 100,
        unit: 'units',
        minThreshold: 200,
        warehouseLocation: 'Central Logistics Hub — Islamabad',
      });
      await load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleAdjust = async (e) => {
    e.preventDefault();
    try {
      await inventoryApi.update(adjustItem.id, {
        delta: Number(adjustDelta),
        reason: adjustReason || 'Manual stock adjustment',
      });
      addToast(`Stock updated for ${adjustItem.itemName}`);
      setAdjustItem(null);
      setAdjustReason('');
      await load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingState message="Loading warehouse inventory..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-ink tracking-tight">Inventory Management</h1>
            <SimulatedBadge />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Transactional depot stock control with non-negative enforcement and audit history.
          </p>
        </div>
        {permissions.canAddInventory && (
          <button
            onClick={() => setCreateOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover shadow-sm self-start"
          >
            <Plus className="w-4 h-4" />
            Add Inventory Item
          </button>
        )}
      </div>

      {/* Filters & Health Tabs */}
      <div className="enterprise-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 bg-surface p-1 rounded-lg border border-slate-200">
          {['All', 'Healthy', 'Low Stock'].map((tab) => (
            <button
              key={tab}
              onClick={() => setHealthTab(tab)}
              className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors ${
                healthTab === tab
                  ? 'bg-navy text-white shadow-sm'
                  : 'text-slate-600 hover:text-ink'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <div className="relative flex-1 min-w-[180px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search products or depots..."
              className="w-full pl-9 pr-3 py-1.5 text-xs bg-surface border border-slate-200 rounded-lg"
            />
          </div>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="px-3 py-1.5 text-xs bg-surface border border-slate-200 rounded-lg"
          >
            <option value="All">All Resource Types</option>
            {RESOURCE_TYPES.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="enterprise-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-surface text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">ID</th>
                  <th className="py-3 px-4 font-semibold">Item Name</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">Depot Location</th>
                  <th className="py-3 px-4 font-semibold text-right">Stock</th>
                  <th className="py-3 px-4 font-semibold text-right">Safety Min</th>
                  <th className="py-3 px-4 font-semibold">Health</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((item) => {
                  const isLow = item.quantity < item.minThreshold;
                  return (
                    <tr key={item.id} className="hover:bg-surface/60">
                      <td className="py-3 px-4 font-bold text-navy">{item.id}</td>
                      <td className="py-3 px-4 font-semibold text-ink">{item.itemName}</td>
                      <td className="py-3 px-4">{item.resourceType}</td>
                      <td className="py-3 px-4 text-slate-600">{item.warehouseLocation}</td>
                      <td className="py-3 px-4 text-right font-bold text-ink">
                        {formatNumber(item.quantity)} {item.unit}
                      </td>
                      <td className="py-3 px-4 text-right text-slate-500">
                        {formatNumber(item.minThreshold)}
                      </td>
                      <td className="py-3 px-4">
                        {isLow ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-danger/10 text-danger font-semibold text-[11px]">
                            <AlertTriangle className="w-3 h-3" /> Low Stock
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded-full bg-success/10 text-success font-semibold text-[11px]">
                            Healthy
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          {permissions.canAddInventory && (
                            <button
                              onClick={() => {
                                setAdjustItem(item);
                                setAdjustDelta(50);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-ice text-navy font-semibold hover:bg-accent hover:text-white transition-colors"
                              title="Add Stock"
                            >
                              <ArrowUpCircle className="w-3.5 h-3.5" />
                              +Stock
                            </button>
                          )}
                          {permissions.canRemoveInventory && (
                            <button
                              onClick={() => {
                                setAdjustItem(item);
                                setAdjustDelta(-25);
                              }}
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-danger/10 text-danger font-semibold hover:bg-danger hover:text-white transition-colors"
                              title="Remove Stock (Admin)"
                            >
                              <ArrowDownCircle className="w-3.5 h-3.5" />
                              -Stock
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Stock History */}
      <div className="enterprise-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <History className="w-4 h-4 text-accent" />
          <h2 className="text-sm font-semibold text-ink">Stock Audit History</h2>
        </div>
        <div className="space-y-2 max-h-64 overflow-y-auto">
          {history.map((h) => (
            <div
              key={h.id}
              className="p-2.5 rounded-lg bg-surface border border-slate-200/70 flex items-center justify-between text-xs"
            >
              <div>
                <span className="font-semibold text-ink">{h.reason}</span>
                <p className="text-[11px] text-slate-500">
                  {h.inventoryId} • {h.resourceType} • Prev: {h.previousQty} → New: {h.newQty} • By{' '}
                  {h.actor}
                </p>
              </div>
              <span className={`font-bold ${h.delta >= 0 ? 'text-success' : 'text-danger'}`}>
                {h.delta >= 0 ? `+${h.delta}` : h.delta}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Add Inventory Modal */}
      <Modal open={createOpen} onClose={() => setCreateOpen(false)} title="Add Inventory Item">
        <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold mb-1">Item Name *</label>
            <input
              required
              value={form.itemName}
              onChange={(e) => setForm({ ...form, itemName: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              placeholder="e.g., Thermal Fleece Blankets"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Category</label>
              <select
                value={form.resourceType}
                onChange={(e) => setForm({ ...form, resourceType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                {RESOURCE_TYPES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold mb-1">Initial Quantity *</label>
              <input
                type="number"
                min={0}
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Unit</label>
              <input
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Safety Min Threshold</label>
              <input
                type="number"
                min={0}
                value={form.minThreshold}
                onChange={(e) => setForm({ ...form, minThreshold: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Depot Location *</label>
            <input
              required
              value={form.warehouseLocation}
              onChange={(e) => setForm({ ...form, warehouseLocation: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-accent text-white font-semibold">
              Add Item
            </button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        open={Boolean(adjustItem)}
        onClose={() => setAdjustItem(null)}
        title={adjustItem ? `Adjust Stock — ${adjustItem.itemName}` : ''}
      >
        {adjustItem && (
          <form onSubmit={handleAdjust} className="space-y-3.5 text-xs">
            <p className="text-slate-600">
              Current Stock: <strong>{adjustItem.quantity}</strong> {adjustItem.unit}. Negative stock is blocked.
            </p>
            <div>
              <label className="block font-semibold mb-1">Quantity Change (+ to add, - to remove)</label>
              <input
                type="number"
                required
                value={adjustDelta}
                onChange={(e) => setAdjustDelta(e.target.value)}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Authorization Reason *</label>
              <input
                required
                value={adjustReason}
                onChange={(e) => setAdjustReason(e.target.value)}
                placeholder="e.g., Batch intake verification or damaged goods write-off"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAdjustItem(null)}
                className="px-4 py-2 rounded-lg border border-slate-200"
              >
                Cancel
              </button>
              <button type="submit" className="px-4 py-2 rounded-lg bg-navy text-white font-semibold">
                Apply Adjustment
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
