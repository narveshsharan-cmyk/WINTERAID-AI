import { useEffect, useMemo, useState } from 'react';
import { Plus, Search, CheckCircle2, XCircle, Eye, Edit2 } from 'lucide-react';
import { needsApi } from '../services/api';
import { useApp } from '../hooks/useAppContext';
import { StatusBadge, SimulatedBadge } from '../components/StatusBadge';
import { Modal } from '../components/Modal';
import { LoadingState, ErrorState, EmptyState } from '../components/LoadingState';
import { RESOURCE_TYPES, URGENCY_LEVELS, formatNumber } from '../utils/formatters';

const EMPTY_FORM = {
  location: '',
  region: 'Gilgit-Baltistan',
  resourceType: 'Blankets',
  requiredQuantity: 100,
  urgency: 'High',
  description: '',
  beneficiaries: 250,
};

export function RequestsPage() {
  const { permissions, globalSearch, addToast } = useApp();
  const [needs, setNeeds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [search, setSearch] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('All');
  const [locationFilter, setLocationFilter] = useState('All');

  const [modalOpen, setModalOpen] = useState(false);
  const [detailItem, setDetailItem] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await needsApi.list();
      setNeeds(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const locations = useMemo(
    () => ['All', ...Array.from(new Set(needs.map((n) => n.region || 'Other')))],
    [needs]
  );

  const filtered = useMemo(() => {
    const q = (search || globalSearch).toLowerCase();
    return needs.filter((n) => {
      if (urgencyFilter !== 'All' && n.urgency !== urgencyFilter) return false;
      if (locationFilter !== 'All' && n.region !== locationFilter) return false;
      if (
        q &&
        !`${n.id} ${n.location} ${n.region} ${n.resourceType} ${n.description}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [needs, search, globalSearch, urgencyFilter, locationFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditingId(item.id);
    setForm({
      location: item.location,
      region: item.region,
      resourceType: item.resourceType,
      requiredQuantity: item.requiredQuantity,
      urgency: item.urgency,
      description: item.description,
      beneficiaries: item.beneficiaries || 100,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        ...form,
        requiredQuantity: Number(form.requiredQuantity),
        beneficiaries: Number(form.beneficiaries),
      };
      if (editingId) {
        await needsApi.update(editingId, payload);
        addToast(`Request ${editingId} updated`);
      } else {
        await needsApi.create(payload);
        addToast('New relief request submitted');
      }
      setModalOpen(false);
      await load();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleVerify = async (id, verificationStatus, status) => {
    try {
      await needsApi.update(id, { verificationStatus, status });
      addToast(`Request ${id} marked ${status}`);
      await load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  const handleStatusChange = async (id, status) => {
    try {
      await needsApi.update(id, { status });
      addToast(`Request ${id} status updated to ${status}`);
      await load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingState message="Loading relief requests..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-ink tracking-tight">Relief Requests</h1>
            <SimulatedBadge />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Intake, field verification, and status tracking for winter relief requests.
          </p>
        </div>
        {permissions.canEditNeeds && (
          <button
            onClick={openCreate}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover shadow-sm self-start"
          >
            <Plus className="w-4 h-4" />
            New Relief Request
          </button>
        )}
      </div>

      {/* Filters */}
      <div className="enterprise-card p-4 flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by ID, location, resource..."
            className="w-full pl-9 pr-3 py-1.5 text-xs bg-surface border border-slate-200 rounded-lg focus:outline-none focus:border-accent"
          />
        </div>
        <select
          value={locationFilter}
          onChange={(e) => setLocationFilter(e.target.value)}
          className="px-3 py-1.5 text-xs bg-surface border border-slate-200 rounded-lg"
        >
          {locations.map((loc) => (
            <option key={loc} value={loc}>
              {loc === 'All' ? 'All Regions' : loc}
            </option>
          ))}
        </select>
        <select
          value={urgencyFilter}
          onChange={(e) => setUrgencyFilter(e.target.value)}
          className="px-3 py-1.5 text-xs bg-surface border border-slate-200 rounded-lg"
        >
          <option value="All">All Urgencies</option>
          {URGENCY_LEVELS.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="enterprise-card overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="bg-surface text-slate-600 border-b border-slate-200">
                <tr>
                  <th className="py-3 px-4 font-semibold">Request ID</th>
                  <th className="py-3 px-4 font-semibold">Location & Region</th>
                  <th className="py-3 px-4 font-semibold">Resource</th>
                  <th className="py-3 px-4 font-semibold text-right">Qty (Fulfilled/Req)</th>
                  <th className="py-3 px-4 font-semibold">Urgency</th>
                  <th className="py-3 px-4 font-semibold">Verification</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                  <th className="py-3 px-4 font-semibold">Submitted</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((n) => (
                  <tr key={n.id} className="hover:bg-surface/60">
                    <td className="py-3 px-4 font-bold text-navy">{n.id}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-ink">{n.location}</p>
                      <p className="text-[11px] text-slate-500">{n.region}</p>
                    </td>
                    <td className="py-3 px-4 font-medium">{n.resourceType}</td>
                    <td className="py-3 px-4 text-right">
                      <span className="font-semibold text-ink">
                        {formatNumber(n.fulfilledQuantity || 0)}
                      </span>{' '}
                      / {formatNumber(n.requiredQuantity)}
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={n.urgency} />
                    </td>
                    <td className="py-3 px-4">
                      <StatusBadge value={n.verificationStatus} />
                    </td>
                    <td className="py-3 px-4">
                      {permissions.canEditNeeds ? (
                        <select
                          value={n.status}
                          onChange={(e) => handleStatusChange(n.id, e.target.value)}
                          className="text-xs border border-slate-200 rounded px-2 py-1 bg-white"
                        >
                          {['Pending', 'Under Review', 'Verified', 'Approved', 'Fulfilled', 'Rejected'].map(
                            (st) => (
                              <option
                                key={st}
                                value={st}
                                disabled={st === 'Rejected' && !permissions.canVerifyNeeds}
                              >
                                {st}
                              </option>
                            )
                          )}
                        </select>
                      ) : (
                        <StatusBadge value={n.status} />
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-500">{n.submissionDate}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => setDetailItem(n)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-accent hover:bg-ice/60"
                          title="View Details"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        {permissions.canEditNeeds && (
                          <button
                            onClick={() => openEdit(n)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-navy hover:bg-slate-100"
                            title="Edit Request"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                        )}
                        {permissions.canVerifyNeeds && n.verificationStatus === 'Pending' && (
                          <>
                            <button
                              onClick={() => handleVerify(n.id, 'Verified', 'Verified')}
                              className="p-1.5 rounded-lg text-success hover:bg-success/10"
                              title="Verify Request"
                            >
                              <CheckCircle2 className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => handleVerify(n.id, 'Rejected', 'Rejected')}
                              className="p-1.5 rounded-lg text-danger hover:bg-danger/10"
                              title="Reject Request"
                            >
                              <XCircle className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingId ? `Edit Relief Request ${editingId}` : 'Submit Relief Request'}
      >
        <form onSubmit={handleSubmit} className="space-y-3.5 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-ink mb-1">Location *</label>
              <input
                required
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                placeholder="e.g., Skardu Valley"
              />
            </div>
            <div>
              <label className="block font-semibold text-ink mb-1">Region *</label>
              <input
                required
                value={form.region}
                onChange={(e) => setForm({ ...form, region: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-ink mb-1">Resource Type</label>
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
              <label className="block font-semibold text-ink mb-1">Required Qty *</label>
              <input
                type="number"
                min={1}
                required
                value={form.requiredQuantity}
                onChange={(e) => setForm({ ...form, requiredQuantity: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-semibold text-ink mb-1">Urgency</label>
              <select
                value={form.urgency}
                onChange={(e) => setForm({ ...form, urgency: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              >
                {URGENCY_LEVELS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block font-semibold text-ink mb-1">Estimated Beneficiaries</label>
            <input
              type="number"
              min={1}
              value={form.beneficiaries}
              onChange={(e) => setForm({ ...form, beneficiaries: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
            />
          </div>

          <div>
            <label className="block font-semibold text-ink mb-1">Field Description *</label>
            <textarea
              required
              rows={3}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3 py-2 border border-slate-200 rounded-lg"
              placeholder="Describe weather conditions, access constraints, and affected households..."
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 text-slate-600 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-lg bg-accent text-white font-semibold hover:bg-accent-hover disabled:opacity-50"
            >
              {submitting ? 'Saving...' : editingId ? 'Update Request' : 'Submit Request'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailItem)}
        onClose={() => setDetailItem(null)}
        title={detailItem ? `Request Details — ${detailItem.id}` : ''}
      >
        {detailItem && (
          <div className="space-y-3 text-xs">
            <div className="flex items-center justify-between">
              <span className="font-bold text-base text-ink">{detailItem.location}</span>
              <StatusBadge value={detailItem.urgency} />
            </div>
            <p className="text-slate-600">{detailItem.description}</p>
            <div className="grid grid-cols-2 gap-3 p-3 bg-surface rounded-xl border border-slate-200">
              <div>
                <p className="text-slate-400">Region</p>
                <p className="font-semibold text-ink">{detailItem.region}</p>
              </div>
              <div>
                <p className="text-slate-400">Resource</p>
                <p className="font-semibold text-ink">{detailItem.resourceType}</p>
              </div>
              <div>
                <p className="text-slate-400">Progress</p>
                <p className="font-semibold text-ink">
                  {detailItem.fulfilledQuantity || 0} / {detailItem.requiredQuantity} units
                </p>
              </div>
              <div>
                <p className="text-slate-400">Beneficiaries</p>
                <p className="font-semibold text-ink">{formatNumber(detailItem.beneficiaries)}</p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
