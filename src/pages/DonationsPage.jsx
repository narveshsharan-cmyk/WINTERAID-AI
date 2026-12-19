import { useEffect, useMemo, useState } from 'react';
import { Plus, HeartHandshake, CheckCircle2, Clock } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { donationsApi } from '../services/api';
import { useApp } from '../hooks/useAppContext';
import { StatusBadge, SimulatedBadge } from '../components/StatusBadge';
import { StatCard } from '../components/StatCard';
import { Modal } from '../components/Modal';
import { LoadingState, ErrorState } from '../components/LoadingState';
import { RESOURCE_TYPES, formatNumber } from '../utils/formatters';

export function DonationsPage() {
  const { permissions, addToast } = useApp();
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    donorName: '',
    donorType: 'Organization',
    contact: '',
    category: 'Blankets',
    quantity: 100,
    status: 'Received',
    notes: '',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await donationsApi.list();
      setDonations(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const summary = useMemo(() => {
    const totalUnits = donations.reduce((s, d) => s + d.quantity, 0);
    const pendingCount = donations.filter((d) => d.status === 'Pending').length;
    const byCategory = RESOURCE_TYPES.map((cat) => ({
      category: cat,
      quantity: donations.filter((d) => d.category === cat).reduce((s, d) => s + d.quantity, 0),
    }));
    return { totalUnits, pendingCount, byCategory };
  }, [donations]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await donationsApi.create({ ...form, quantity: Number(form.quantity) });
      addToast('Donation registered and inventory credited if Received/Verified');
      setModalOpen(false);
      setForm({
        donorName: '',
        donorType: 'Organization',
        contact: '',
        category: 'Blankets',
        quantity: 100,
        status: 'Received',
        notes: '',
      });
      await load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingState message="Loading donation registry..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-ink tracking-tight">Donation Management</h1>
            <SimulatedBadge />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            In-kind winter resource pledges, intake verification, and automatic depot credit (no payment processing).
          </p>
        </div>
        {permissions.canManageDonations && (
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover shadow-sm self-start"
          >
            <Plus className="w-4 h-4" />
            Register Donation
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard
          title="Total Donations"
          value={formatNumber(donations.length)}
          subtitle="Registered pledges"
          icon={HeartHandshake}
          tone="navy"
        />
        <StatCard
          title="Total Units Contributed"
          value={formatNumber(summary.totalUnits)}
          subtitle="Across all categories"
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          title="Pending Intake"
          value={formatNumber(summary.pendingCount)}
          subtitle="Awaiting warehouse check-in"
          icon={Clock}
          tone="warning"
        />
      </div>

      <div className="enterprise-card p-5">
        <h2 className="text-sm font-semibold text-ink mb-4">Resource-Wise Donations</h2>
        <div className="h-60">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={summary.byCategory}>
              <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
              <XAxis dataKey="category" tick={{ fontSize: 11 }} />
              <YAxis tick={{ fontSize: 11 }} />
              <Tooltip />
              <Bar dataKey="quantity" name="Donated Units" fill="#21966B" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="enterprise-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-surface text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">ID</th>
                <th className="py-3 px-4 font-semibold">Donor</th>
                <th className="py-3 px-4 font-semibold">Category</th>
                <th className="py-3 px-4 font-semibold text-right">Quantity</th>
                <th className="py-3 px-4 font-semibold">Date</th>
                <th className="py-3 px-4 font-semibold">Status</th>
                <th className="py-3 px-4 font-semibold">Inventory Link</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {donations.map((d) => (
                <tr key={d.id} className="hover:bg-surface/60">
                  <td className="py-3 px-4 font-bold text-navy">{d.id}</td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-ink">{d.donorName}</p>
                    <p className="text-[11px] text-slate-500">
                      {d.donorType} • {d.contact}
                    </p>
                  </td>
                  <td className="py-3 px-4">{d.category}</td>
                  <td className="py-3 px-4 text-right font-semibold">{formatNumber(d.quantity)}</td>
                  <td className="py-3 px-4 text-slate-500">{d.date}</td>
                  <td className="py-3 px-4">
                    <StatusBadge value={d.status} />
                  </td>
                  <td className="py-3 px-4 text-slate-500">{d.inventoryItemId || 'Pending Link'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register In-Kind Donation">
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Donor Name *</label>
              <input
                required
                value={form.donorName}
                onChange={(e) => setForm({ ...form, donorName: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Donor Type</label>
              <select
                value={form.donorType}
                onChange={(e) => setForm({ ...form, donorType: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                <option value="Organization">Organization</option>
                <option value="Corporate">Corporate</option>
                <option value="Individual">Individual</option>
                <option value="Community">Community</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Contact Email / Phone *</label>
              <input
                required
                value={form.contact}
                onChange={(e) => setForm({ ...form, contact: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Category</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                {RESOURCE_TYPES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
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
            <div>
              <label className="block font-semibold mb-1">Intake Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                <option value="Received">Received (Credits Inventory)</option>
                <option value="Verified">Verified (Credits Inventory)</option>
                <option value="Pending">Pending Intake</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Notes</label>
            <input
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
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
              Save Donation
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
