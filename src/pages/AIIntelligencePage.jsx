import { useEffect, useState } from 'react';
import {
  BrainCircuit,
  Play,
  Check,
  X,
  Info,
  TrendingUp,
  AlertCircle,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { allocationsApi, analyticsApi } from '../services/api';
import { useApp } from '../hooks/useAppContext';
import { StatusBadge, SimulatedBadge } from '../components/StatusBadge';
import { LoadingState, ErrorState } from '../components/LoadingState';
import { AIAssistantPanel } from '../components/AIAssistantPanel';
import { formatNumber } from '../utils/formatters';

export function AIIntelligencePage() {
  const { permissions, addToast } = useApp();
  const [allocData, setAllocData] = useState(null);
  const [forecastData, setForecastData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [allocRes, forecastRes] = await Promise.all([
        allocationsApi.list(),
        analyticsApi.getForecast(),
      ]);
      setAllocData(allocRes);
      setForecastData(forecastRes);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleRunSmartAllocation = async () => {
    setRunning(true);
    try {
      await allocationsApi.runSmartAllocation();
      addToast('Smart Allocation recommendations generated and ranked by priority');
      await load();
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setRunning(false);
    }
  };

  const handleDecision = async (id, decision) => {
    try {
      await allocationsApi.decide(id, decision);
      addToast(`Allocation ${id} ${decision.toLowerCase()} successfully`);
      await load();
    } catch (err) {
      addToast(err.message, 'error');
    }
  };

  if (loading) return <LoadingState message="Running AI Demand Analysis & Forecasting..." />;
  if (error) return <ErrorState message={error} onRetry={load} />;

  const { allocations, demandAnalysis, insights } = allocData;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold text-ink tracking-tight">
              AI Relief Intelligence
            </h1>
            <SimulatedBadge />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Explainable demand analysis, rule-based forecasting, and transparent smart allocation.
          </p>
        </div>

        <button
          onClick={handleRunSmartAllocation}
          disabled={running || !permissions.canRunAllocations}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-accent text-white text-xs font-semibold hover:bg-accent-hover disabled:opacity-50 shadow-sm transition-colors self-start"
        >
          <Play className="w-3.5 h-3.5" />
          {running ? 'Calculating...' : 'Run Smart Allocation'}
        </button>
      </div>

      {/* AI Insights Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {insights.map((ins) => (
          <div
            key={ins.id}
            className={`enterprise-card p-4 border-l-4 ${
              ins.severity === 'critical'
                ? 'border-l-danger'
                : ins.severity === 'warning'
                ? 'border-l-warning'
                : 'border-l-accent'
            }`}
          >
            <p className="text-xs font-bold text-ink">{ins.title}</p>
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{ins.detail}</p>
          </div>
        ))}
      </div>

      {/* A. Demand Analysis Table */}
      <div className="enterprise-card p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-ink">A. Verified Demand Analysis</h2>
            <p className="text-xs text-slate-500">
              Only verified open requests are included in allocation demand calculations.
            </p>
          </div>
          <span className="text-xs font-semibold text-navy bg-ice px-3 py-1 rounded-full">
            Total Verified Shortage: {formatNumber(demandAnalysis.totals.totalShortage)} units
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left">
            <thead className="bg-surface text-slate-600 border-y border-slate-200">
              <tr>
                <th className="py-2.5 px-3 font-semibold">Resource Category</th>
                <th className="py-2.5 px-3 font-semibold text-right">Verified Requests</th>
                <th className="py-2.5 px-3 font-semibold text-right">Requested Qty</th>
                <th className="py-2.5 px-3 font-semibold text-right">Available Stock</th>
                <th className="py-2.5 px-3 font-semibold text-right">Shortage</th>
                <th className="py-2.5 px-3 font-semibold text-right">Fulfillment %</th>
                <th className="py-2.5 px-3 font-semibold text-right">Avg Priority</th>
                <th className="py-2.5 px-3 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {demandAnalysis.byResource.map((row) => (
                <tr key={row.resourceType} className="hover:bg-surface/60">
                  <td className="py-3 px-3 font-semibold text-ink">{row.resourceType}</td>
                  <td className="py-3 px-3 text-right">{row.verifiedOpenRequests}</td>
                  <td className="py-3 px-3 text-right">{formatNumber(row.totalRequested)}</td>
                  <td className="py-3 px-3 text-right font-medium text-accent">
                    {formatNumber(row.availableQuantity)}
                  </td>
                  <td className="py-3 px-3 text-right font-bold text-danger">
                    {formatNumber(row.shortageQuantity)}
                  </td>
                  <td className="py-3 px-3 text-right">{row.fulfillmentPercentage}%</td>
                  <td className="py-3 px-3 text-right font-semibold">{row.priorityScore}/100</td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                        row.status === 'Shortage'
                          ? 'bg-danger/10 text-danger'
                          : row.status === 'Tight'
                          ? 'bg-warning/15 text-amber-800'
                          : 'bg-success/10 text-success'
                      }`}
                    >
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* C. Smart Allocation Recommendations */}
      <div className="enterprise-card p-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-ink flex items-center gap-2">
              <BrainCircuit className="w-4 h-4 text-accent" />
              C. Smart Resource Allocation Recommendations
            </h2>
            <p className="text-xs text-slate-500">
              Ranked by Priority Score. Total recommended quantities never exceed available stock.
              {!permissions.canApproveAllocations && ' (Switch to Administrator role to approve/reject)'}
            </p>
          </div>
        </div>

        {allocations.length === 0 ? (
          <div className="p-8 text-center bg-surface rounded-xl border border-dashed border-slate-300">
            <p className="text-sm font-medium text-ink">No allocation run yet</p>
            <p className="text-xs text-slate-500 mt-1">
              Click &ldquo;Run Smart Allocation&rdquo; above to generate explainable recommendations.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {allocations.map((alloc) => (
              <div
                key={alloc.id}
                className="p-4 rounded-xl border border-slate-200 bg-surface/50 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="space-y-1.5 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-navy">{alloc.needId}</span>
                    <span className="text-sm font-semibold text-ink">{alloc.location}</span>
                    <span className="text-xs text-slate-500">({alloc.region})</span>
                    <StatusBadge value={alloc.urgency} />
                    <StatusBadge value={alloc.status} />
                    <span className="text-xs font-bold text-accent bg-ice px-2 py-0.5 rounded">
                      Priority {alloc.priorityScore}/100
                    </span>
                  </div>
                  <p className="text-xs text-slate-700">
                    <strong>{alloc.resourceType}:</strong> Recommend{' '}
                    <span className="font-bold text-navy">
                      {formatNumber(alloc.recommendedQuantity)}
                    </span>{' '}
                    of {formatNumber(alloc.requestedQuantity)} requested units.
                  </p>
                  <p className="text-[11px] text-slate-500 flex items-start gap-1.5">
                    <Info className="w-3.5 h-3.5 text-accent shrink-0 mt-0.5" />
                    <span>{alloc.explanation}</span>
                  </p>
                </div>

                {alloc.status === 'Pending' && permissions.canApproveAllocations && (
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      onClick={() => handleDecision(alloc.id, 'Approved')}
                      disabled={alloc.recommendedQuantity === 0}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-success text-white text-xs font-semibold hover:opacity-90 disabled:opacity-40"
                    >
                      <Check className="w-3.5 h-3.5" />
                      Approve
                    </button>
                    <button
                      onClick={() => handleDecision(alloc.id, 'Rejected')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-danger/40 text-danger text-xs font-semibold hover:bg-danger/5"
                    >
                      <X className="w-3.5 h-3.5" />
                      Reject
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* B. Demand Forecasting + AI Relief Assistant */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <div className="enterprise-card p-5 space-y-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-ink flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-accent" />
                B. 7-Day Rule-Based Demand Forecast
              </h2>
              <p className="text-[11px] text-slate-500 mt-1 flex items-center gap-1">
                <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                <span>{forecastData.methodology}</span>
              </p>
            </div>
          </div>

          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={forecastData.forecasts}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="resourceType" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Bar dataKey="predictedDemand" name="Predicted 7d Demand" fill="#101D35" radius={[4, 4, 0, 0]} />
                <Bar dataKey="availableStock" name="Current Stock" fill="#3987D8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="expectedShortage" name="Expected Shortage" fill="#D94D55" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
            {forecastData.forecasts.map((f) => (
              <div key={f.resourceType} className="p-2.5 rounded-lg bg-surface border border-slate-200/80 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-ink">{f.resourceType}</span>
                  <span className="text-[11px] font-semibold text-accent">
                    {f.trendDirection} ({f.growthRatePercent >= 0 ? `+${f.growthRatePercent}%` : `${f.growthRatePercent}%`})
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 mt-1">{f.explanation}</p>
              </div>
            ))}
          </div>
        </div>

        {/* AI Relief Assistant */}
        <AIAssistantPanel />
      </div>
    </div>
  );
}
