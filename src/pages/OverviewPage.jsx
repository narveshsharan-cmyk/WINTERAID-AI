import { useEffect, useState } from 'react';
import {
  ClipboardList,
  ShieldCheck,
  Layers,
  Shirt,
  Truck,
  CheckCircle2,
  Users,
  HeartHandshake,
  AlertTriangle,
  Sparkles,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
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
import { StatusBadge, SimulatedBadge } from '../components/StatusBadge';
import { LoadingState, ErrorState } from '../components/LoadingState';
import { formatNumber } from '../utils/formatters';

const PIE_COLORS = ['#101D35', '#3987D8', '#21966B', '#E6A23C', '#6366F1', '#D94D55'];

export function OverviewPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await analyticsApi.getOverview();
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

  if (loading) return <LoadingState message="Loading WINTERAID AI command overview..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { kpis, charts, lowStockAlerts, urgentVerifiedRequests, insights, recentActivity } = data;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-ink tracking-tight">Operations Overview</h1>
            <SimulatedBadge />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Live metrics computed directly from application data across relief requests, depots, and convoys.
          </p>
        </div>
        <button
          onClick={load}
          className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-ink hover:bg-slate-50 transition-colors self-start"
        >
          <RefreshCw className="w-3.5 h-3.5 text-accent" />
          Refresh Metrics
        </button>
      </div>

      {/* 8 Statistics Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Relief Requests"
          value={formatNumber(kpis.totalRequests)}
          subtitle={`${kpis.pendingRequests} active in pipeline`}
          icon={ClipboardList}
          tone="navy"
        />
        <StatCard
          title="Verified Requests"
          value={formatNumber(kpis.verifiedRequests)}
          subtitle={`${kpis.fulfilledRequests} fulfilled`}
          icon={ShieldCheck}
          tone="success"
        />
        <StatCard
          title="Available Blankets"
          value={formatNumber(kpis.availableBlankets)}
          subtitle="Across all depots"
          icon={Layers}
          tone="default"
        />
        <StatCard
          title="Available Warm Clothes"
          value={formatNumber(kpis.availableWarmClothes)}
          subtitle="Jackets, sweaters, socks & kits"
          icon={Shirt}
          tone="default"
        />
        <StatCard
          title="Pending Deliveries"
          value={formatNumber(kpis.pendingDeliveries)}
          subtitle="Assigned & in transit"
          icon={Truck}
          tone="warning"
        />
        <StatCard
          title="Completed Deliveries"
          value={formatNumber(kpis.completedDeliveries)}
          subtitle={`${kpis.deliverySuccessRate}% completion rate`}
          icon={CheckCircle2}
          tone="success"
        />
        <StatCard
          title="Active Volunteers"
          value={formatNumber(kpis.activeVolunteers)}
          subtitle="Available, assigned & field"
          icon={Users}
          tone="navy"
        />
        <StatCard
          title="Total Donations"
          value={formatNumber(kpis.totalDonations)}
          subtitle={`${formatNumber(kpis.totalDonatedUnits)} total units pledged`}
          icon={HeartHandshake}
          tone="success"
        />
      </div>

      {/* AI Insights & Low-Stock Alerts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 enterprise-card p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" />
              <h2 className="text-sm font-semibold text-ink">AI-Generated Operational Insights</h2>
            </div>
            <span className="text-[11px] font-medium text-slate-400">Live Analysis</span>
          </div>
          <div className="space-y-2.5">
            {insights.map((ins) => (
              <div
                key={ins.id}
                className={`p-3 rounded-lg border text-xs ${
                  ins.severity === 'critical'
                    ? 'bg-danger/5 border-danger/20'
                    : ins.severity === 'warning'
                    ? 'bg-warning/10 border-warning/25'
                    : 'bg-ice/50 border-accent/20'
                }`}
              >
                <p className="font-semibold text-ink">{ins.title}</p>
                <p className="text-slate-600 mt-0.5 leading-relaxed">{ins.detail}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="enterprise-card p-5">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="w-4 h-4 text-warning" />
            <h2 className="text-sm font-semibold text-ink">Low-Stock Alerts</h2>
          </div>
          {lowStockAlerts.length === 0 ? (
            <p className="text-xs text-slate-500 py-6 text-center">
              All inventory items are above minimum safety thresholds.
            </p>
          ) : (
            <div className="space-y-2.5">
              {lowStockAlerts.map((item) => (
                <div
                  key={item.id}
                  className="p-3 rounded-lg bg-surface border border-slate-200/80 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-ink truncate">{item.itemName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{item.warehouseLocation}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="text-xs font-bold text-danger">{item.quantity}</span>
                    <span className="text-[11px] text-slate-400"> / {item.minThreshold}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 5 Data Visualization Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. Daily Relief Requests */}
        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-ink mb-4">Daily Relief Requests</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={charts.dailyRequests}>
                <defs>
                  <linearGradient id="reqFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3987D8" stopOpacity={0.25} />
                    <stop offset="95%" stopColor="#3987D8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="unitsRequested"
                  name="Units Requested"
                  stroke="#3987D8"
                  fill="url(#reqFill)"
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 2. Resource Demand Comparison */}
        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-ink mb-4">
            Verified Demand vs. Available Stock
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.resourceComparison}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="resourceType" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="requested" name="Verified Demand" fill="#101D35" radius={[4, 4, 0, 0]} />
                <Bar dataKey="available" name="Available Stock" fill="#3987D8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="shortage" name="Shortage" fill="#D94D55" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 3. Inventory Distribution */}
        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-ink mb-4">Inventory Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={charts.inventoryDistribution}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={88}
                  paddingAngle={3}
                >
                  {charts.inventoryDistribution.map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 4. Donation Trends */}
        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-ink mb-4">Donation Intake Trends</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={charts.donationTrends}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Line
                  type="monotone"
                  dataKey="quantity"
                  name="Donated Units"
                  stroke="#21966B"
                  strokeWidth={2.5}
                  dot={{ r: 4 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 5. Delivery Completion Statistics + Regional Summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-ink mb-4">Delivery Completion Statistics</h3>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={charts.deliveryStats} layout="vertical">
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="status" width={90} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="count" name="Deliveries" fill="#3987D8" radius={[0, 4, 4, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-ink mb-4">Regional Demand Summary</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead className="text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="pb-2 font-semibold">Region</th>
                  <th className="pb-2 font-semibold text-right">Requests</th>
                  <th className="pb-2 font-semibold text-right">Required</th>
                  <th className="pb-2 font-semibold text-right">Fulfilled</th>
                  <th className="pb-2 font-semibold text-right">Beneficiaries</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {charts.regionalDistribution.map((r) => (
                  <tr key={r.region} className="hover:bg-surface/60">
                    <td className="py-2.5 font-medium text-ink">{r.region}</td>
                    <td className="py-2.5 text-right">{r.requests}</td>
                    <td className="py-2.5 text-right">{formatNumber(r.requiredUnits)}</td>
                    <td className="py-2.5 text-right text-success font-medium">
                      {formatNumber(r.fulfilledUnits)}
                    </td>
                    <td className="py-2.5 text-right">{formatNumber(r.beneficiaries)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Urgent Verified Requests & Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-ink mb-4">Urgent Verified Requests</h3>
          <div className="space-y-2.5">
            {urgentVerifiedRequests.map((req) => (
              <div
                key={req.id}
                className="p-3 rounded-lg bg-surface border border-slate-200/70 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-navy">{req.id}</span>
                    <span className="text-xs font-semibold text-ink truncate">{req.location}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {req.resourceType} • {formatNumber(req.requiredQuantity - (req.fulfilledQuantity || 0))} remaining
                  </p>
                </div>
                <StatusBadge value={req.urgency} />
              </div>
            ))}
          </div>
        </div>

        <div className="enterprise-card p-5">
          <h3 className="text-sm font-semibold text-ink mb-4">Recent Stock & Allocation Activity</h3>
          <div className="space-y-2.5">
            {recentActivity.map((act) => (
              <div
                key={act.id}
                className="p-3 rounded-lg bg-surface border border-slate-200/70 flex items-center justify-between gap-3 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-medium text-ink truncate">{act.reason}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {act.resourceType} • By {act.actor}
                  </p>
                </div>
                <span
                  className={`font-bold shrink-0 ${
                    act.delta > 0 ? 'text-success' : 'text-danger'
                  }`}
                >
                  {act.delta > 0 ? `+${act.delta}` : act.delta}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
