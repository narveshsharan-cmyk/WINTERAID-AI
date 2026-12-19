import { useEffect, useState } from 'react';
import { Download, Filter, PackageCheck, CheckCircle2, Clock, Percent } from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { analyticsApi } from '../services/api';
import { StatCard } from '../components/StatCard';
import { SimulatedBadge } from '../components/StatusBadge';
import { LoadingState, ErrorState } from '../components/LoadingState';
import { exportToCsv, formatNumber } from '../utils/formatters';

export function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const load = async (filters = {}) => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.getOverview(filters);
      setData(res);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const applyFilter = (e) => {
    e.preventDefault();
    load({
      ...(startDate ? { startDate } : {}),
      ...(endDate ? { endDate } : {}),
    });
  };

  if (loading) return <LoadingState message="Computing impact analytics..." />;
  if (error) return <ErrorState message={error} onRetry={() => load()} />;

  const { kpis, charts } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-ink tracking-tight">Impact Analytics</h1>
            <SimulatedBadge />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Distribution performance, regional coverage, and downloadable CSV impact datasets.
          </p>
        </div>

        <button
          onClick={() => exportToCsv('winteraid-regional-impact.csv', charts.regionalDistribution)}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy text-white text-xs font-semibold hover:bg-navy-light self-start"
        >
          <Download className="w-4 h-4" />
          Export Regional CSV
        </button>
      </div>

      {/* Date Filter Bar */}
      <form onSubmit={applyFilter} className="enterprise-card p-4 flex flex-wrap items-end gap-3 text-xs">
        <div>
          <label className="block font-semibold text-slate-600 mb-1">Start Date</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-1.5 border border-slate-200 rounded-lg bg-surface"
          />
        </div>
        <div>
          <label className="block font-semibold text-slate-600 mb-1">End Date</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-1.5 border border-slate-200 rounded-lg bg-surface"
          />
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-accent text-white font-semibold hover:bg-accent-hover"
        >
          <Filter className="w-3.5 h-3.5" />
          Apply Date Range
        </button>
        {(startDate || endDate) && (
          <button
            type="button"
            onClick={() => {
              setStartDate('');
              setEndDate('');
              load();
            }}
            className="px-3 py-2 rounded-lg border border-slate-200 text-slate-600"
          >
            Clear
          </button>
        )}
      </form>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Resources Distributed"
          value={formatNumber(kpis.totalResourcesDistributed)}
          subtitle="Delivered units"
          icon={PackageCheck}
          tone="success"
        />
        <StatCard
          title="Requests Fulfilled"
          value={formatNumber(kpis.fulfilledRequests)}
          subtitle={`Out of ${kpis.totalRequests} total`}
          icon={CheckCircle2}
          tone="navy"
        />
        <StatCard
          title="Pending Requests"
          value={formatNumber(kpis.pendingRequests)}
          subtitle="Open pipeline"
          icon={Clock}
          tone="warning"
        />
        <StatCard
          title="Delivery Success Rate"
          value={`${kpis.deliverySuccessRate}%`}
          subtitle={`${kpis.completedDeliveries} completed`}
          icon={Percent}
          tone="default"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-ink mb-4">Regional Distribution & Fulfillment</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.regionalDistribution}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="region" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="requiredUnits" name="Required Units" fill="#101D35" radius={[4, 4, 0, 0]} />
                <Bar dataKey="fulfilledUnits" name="Fulfilled Units" fill="#21966B" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-ink mb-4">Historical Weekly Demand Trends</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data.forecast.historicalSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="week" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="Blankets" stroke="#101D35" strokeWidth={2} />
                <Line type="monotone" dataKey="Jackets" stroke="#3987D8" strokeWidth={2} />
                <Line type="monotone" dataKey="Winter Kits" stroke="#D94D55" strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    </div>
  );
}
