import { useEffect, useState } from 'react';
import { Plus, Users, UserCheck, Briefcase } from 'lucide-react';
import { volunteersApi } from '../services/api';
import { useApp } from '../hooks/useAppContext';
import { StatusBadge, SimulatedBadge } from '../components/StatusBadge';
import { StatCard } from '../components/StatCard';
import { Modal } from '../components/Modal';
import { LoadingState, ErrorState } from '../components/LoadingState';

export function VolunteersPage() {
  const { permissions, addToast } = useApp();
  const [volunteers, setVolunteers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    area: 'Gilgit-Baltistan',
    availability: 'Full-Time',
    skills: '',
  });

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await volunteersApi.list();
      setVolunteers(res);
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
      await volunteersApi.create(form);
      addToast('Volunteer registered');
      setModalOpen(false);
      setForm({
        name: '',
        email: '',
        phone: '',
        area: 'Gilgit-Baltistan',
        availability: 'Full-Time',
        skills: '',
      });
      await load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await volunteersApi.update(id, { status });
      addToast(`Volunteer ${id} status updated to ${status}`);
      await load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingState message="Loading volunteer roster..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const availableCount = volunteers.filter((v) => v.status === 'Available').length;
  const assignedCount = volunteers.filter((v) => v.status === 'Assigned').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-ink tracking-tight">Volunteer Management</h1>
            <SimulatedBadge />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Coordinate regional field volunteers, skills, availability, and dispatch readiness.
          </p>
        </div>
        {permissions.canManageVolunteers && (
          <button
            onClick={() => setModalOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover shadow-sm self-start"
          >
            <Plus className="w-4 h-4" />
            Register Volunteer
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Volunteers" value={volunteers.length} icon={Users} tone="navy" />
        <StatCard title="Available for Dispatch" value={availableCount} icon={UserCheck} tone="success" />
        <StatCard title="Currently Assigned" value={assignedCount} icon={Briefcase} tone="default" />
      </div>

      <div className="enterprise-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-surface text-slate-600 border-b border-slate-200">
              <tr>
                <th className="py-3 px-4 font-semibold">ID</th>
                <th className="py-3 px-4 font-semibold">Name & Contact</th>
                <th className="py-3 px-4 font-semibold">Area</th>
                <th className="py-3 px-4 font-semibold">Availability</th>
                <th className="py-3 px-4 font-semibold">Skills</th>
                <th className="py-3 px-4 font-semibold">Assigned Tasks</th>
                <th className="py-3 px-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {volunteers.map((v) => (
                <tr key={v.id} className="hover:bg-surface/60">
                  <td className="py-3 px-4 font-bold text-navy">{v.id}</td>
                  <td className="py-3 px-4">
                    <p className="font-semibold text-ink">{v.name}</p>
                    <p className="text-[11px] text-slate-500">
                      {v.email} • {v.phone}
                    </p>
                  </td>
                  <td className="py-3 px-4">{v.area}</td>
                  <td className="py-3 px-4">{v.availability}</td>
                  <td className="py-3 px-4">
                    <div className="flex flex-wrap gap-1">
                      {(v.skills || []).map((s) => (
                        <span
                          key={s}
                          className="px-2 py-0.5 rounded bg-ice/70 text-navy text-[10px] font-medium"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 px-4 text-slate-600">
                    {(v.assignedTasks || []).length > 0 ? v.assignedTasks.join(', ') : '—'}
                  </td>
                  <td className="py-3 px-4">
                    {permissions.canManageVolunteers ? (
                      <select
                        value={v.status}
                        onChange={(e) => handleStatusChange(v.id, e.target.value)}
                        className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                      >
                        {['Available', 'Assigned', 'Busy', 'Inactive'].map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <StatusBadge value={v.status} />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={modalOpen} onClose={() => setModalOpen(false)} title="Register Volunteer">
        <form onSubmit={handleCreate} className="space-y-3.5 text-xs">
          <div>
            <label className="block font-semibold mb-1">Full Name *</label>
            <input
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Email *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Phone *</label>
              <input
                required
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold mb-1">Area *</label>
              <input
                required
                value={form.area}
                onChange={(e) => setForm({ ...form, area: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold mb-1">Availability</label>
              <select
                value={form.availability}
                onChange={(e) => setForm({ ...form, availability: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                <option value="Full-Time">Full-Time</option>
                <option value="Part-Time">Part-Time</option>
                <option value="Weekends">Weekends</option>
                <option value="On-Call">On-Call</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block font-semibold mb-1">Skills (comma-separated)</label>
            <input
              value={form.skills}
              onChange={(e) => setForm({ ...form, skills: e.target.value })}
              placeholder="e.g., 4x4 Driving, First Aid, Inventory Audit"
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
              Register
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
