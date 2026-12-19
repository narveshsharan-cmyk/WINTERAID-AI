import { useEffect, useState } from 'react';
import { Plus, Truck, CheckCircle2, Clock, Info } from 'lucide-react';
import { deliveriesApi, volunteersApi } from '../services/api';
import { useApp } from '../hooks/useAppContext';
import { StatusBadge, SimulatedBadge } from '../components/StatusBadge';
import { StatCard } from '../components/StatCard';
import { Modal } from '../components/Modal';
import { LoadingState, ErrorState } from '../components/LoadingState';
import { RESOURCE_TYPES, formatNumber } from '../utils/formatters';

export function DeliveriesPage() {
  const { permissions, role, addToast } = useApp();
  const [deliveries, setDeliveries] = useState([]);
  const [volunteers, setVolunteers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedDelivery, setSelectedDelivery] = useState(null);

  const [form, setForm] = useState({
    resourceType: 'Blankets',
    quantity: 100,
    volunteerId: '',
    pickupLocation: 'Central Logistics Hub — Islamabad',
    destination: '',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [delRes, volRes] = await Promise.all([
        deliveriesApi.list(),
        volunteersApi.list(),
      ]);
      setDeliveries(delRes);
      setVolunteers(volRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    try {
      await deliveriesApi.create({
        ...form,
        quantity: Number(form.quantity),
        volunteerId: form.volunteerId || null,
      });
      addToast('Delivery dispatch created');
      setModalOpen(false);
      setForm({
        resourceType: 'Blankets',
        quantity: 100,
        volunteerId: '',
        pickupLocation: 'Central Logistics Hub — Islamabad',
        destination: '',
      });
      await load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleStatusUpdate = async (id, status) => {
    try {
      await deliveriesApi.update(id, { status });
      addToast(`Delivery ${id} updated to ${status}`);
      await load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingState message="Loading delivery tracking..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const deliveredCount = deliveries.filter((d) => d.status === 'Delivered').length;
  const inTransitCount = deliveries.filter((d) => d.status === 'In Transit').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-ink tracking-tight">Delivery Tracking</h1>
            <SimulatedBadge />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Milestone-based dispatch coordination and volunteer convoy sign-offs (checkpoint status, not live GPS telemetry).
          </p>
        </div>
        {permissions.canCreateDeliveries && (
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover shadow-sm self-start"
          >
            <Plus className="w-4 h-4" />
            Create Dispatch
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Dispatches" value={deliveries.length} icon={Truck} tone="navy" />
        <StatCard title="In Transit" value={inTransitCount} icon={Clock} tone="warning" />
        <StatCard title="Completed Deliveries" value={deliveredCount} icon={CheckCircle2} tone="success" />
      </div>

      <div className="enterprise-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-surface text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">Delivery ID</th>
                <th className="py-3 px-4 font-semibold">Resource & Qty</th>
                <th className="py-3 px-4 font-semibold">Route</th>
                <th className="py-3 px-4 font-semibold">Volunteer</th>
                <th className="py-3 px-4 font-semibold">Assigned / Completed</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold text-right">Timeline</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {deliveries.map((d) => (
                <tr key={d.id} className="hover:bg-surface/60">
                  <td className="py-3 px-4 font-bold text-navy">{d.id}</td>
                  <td className="py-3 px-4">
                    <span className="font-semibold text-ink">{formatNumber(d.quantity)}</span>{' '}
                    {d.resourceType}
                  </td>
                  <td className="py-3 px-4">
                    <p className="font-medium text-ink">{d.destination}</p>
                    <p className="text-[11px] text-slate-500">From: {d.pickupLocation}</p>
                  </td>
                  <td className="py-3 px-4">{d.volunteerName}</td>
                  <td className="py-3 px-4 text-slate-500">
                    {d.assignmentDate}
                    {d.completionDate ? ` → ${d.completionDate}` : ''}
                  </td>
                  <td className="py-3 px-4">
                    {permissions.canUpdateDeliveryStatus ? (
                      <select
                        value={d.status}
                        onChange={(e) => handleStatusUpdate(d.id, e.target.value)}
                        className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                      >
                        {['Pending', 'Assigned', 'In Transit', 'Delivered', 'Cancelled'].map(
                          (st) => (
                            <option
                              key={st}
                              value={st}
                              disabled={
                                role === 'Volunteer' && !['In Transit', 'Delivered'].includes(st)
                              }
                            >
                              {st}
                            </option>
                          )
                        )}
                      </select>
                    ) : (
                      <StatusBadge value={d.status} />
                    )}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      onClick={() => setSelectedDelivery(d)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface border border-slate-200 text-ink hover:border-accent hover:text-accent"
                    >
                      <Info className="w-3.5 h-3.5" />
                      View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Create Modal */}
      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Create Delivery Dispatch">
        <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Resource Type</label>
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
              <label className="block font-semibold mb-1">Quantity *</label>
              <input
                type="number"
                min={1}
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Pickup Location *</label>
            <input
              required
              value={form.pickupLocation}
              onChange={(e) => setForm({ ...form, pickupLocation: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Destination *</label>
            <input
              required
              value={form.destination}
              onChange={(e) => setForm({ ...form, destination: e.target.value })}
              placeholder="e.g., Skardu Valley"
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-semibold mb-1">Assign Volunteer (Optional)</label>
            <select
              value={form.volunteerId}
              onChange={(e) => setForm({ ...form, volunteerId: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            >
              <option value="">Unassigned (Pending)</option>
              {volunteers
                .filter((v) => v.status !== 'Inactive')
                .map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.area} — {v.status})
                  </option>
                ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200"
            >
              Cancel
            </button>
            <button type="submit" className="px-4 py-2 rounded-lg bg-accent text-white font-semibold">
              Create Dispatch
            </button>
          </div>
        </form>
      </Modal>

      {/* Timeline Modal */}
      <Modal
        open={Boolean(selectedDelivery)}
        onClose={() => setSelectedDelivery(null)}
        title={selectedDelivery ? `Delivery Timeline — ${selectedDelivery.id}` : ''}
      >
        {selectedDelivery && (
          <div className="space-y-4 text-xs">
            <div className="p-3 rounded-lg bg-surface border border-slate-200 flex items-center justify-between">
              <div>
                <p className="font-semibold text-ink">
                  {selectedDelivery.pickupLocation} → {selectedDelivery.destination}
                </p>
                <p className="text-slate-500 mt-0.5">
                  {selectedDelivery.quantity} {selectedDelivery.resourceType} • Volunteer:{' '}
                  {selectedDelivery.volunteerName}
                </p>
              </div>
              <StatusBadge value={selectedDelivery.status} />
            </div>
            <div className="space-y-3 pl-2 border-l-2 border-accent/30 ml-2">
              {(selectedDelivery.timeline || []).map((step, i) => (
                <div key={i} className="relative pl-4">
                  <span className="absolute -left-[9px] top-1 w-3.5 h-3.5 rounded-full bg-accent border-2 border-white" />
                  <p className="font-semibold text-ink">{step.status}</p>
                  <p className="text-slate-600">{step.note}</p>
                  <p className="text-[10px] text-slate-400">
                    {new Date(step.date).toLocaleString()}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
