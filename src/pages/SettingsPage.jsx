import { useEffect, useState } from 'react';
import { RefreshCw, Shield, Server, Database } from 'lucide-react';
import { demoApi } from '../services/api';
import { useApp } from '../hooks/useAppContext';

export function SettingsPage() {
  const { role, setRole, permissions, addToast } = useApp();
  const [health, setHealth] = useState(null);
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    demoApi.health().then(setHealth).catch(() => setHealth({ status: 'unreachable' }));
  }, []);

  const handleResetDemo = async () => {
    setResetting(true);
    try {
      await demoApi.reset();
      addToast('Simulated demo dataset reset to initial 15 requests, 10 inventory, 8 donations, 10 volunteers, 8 deliveries');
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setResetting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold text-ink tracking-tight">Platform Settings</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Role-based access control, demo dataset management, and AWS backend status.
        </p>
      </div>

      {/* RBAC Role Switcher */}
      <div className="enterprise-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-accent" />
          <h2 className="text-sm font-semibold text-ink">Role-Based Access Control (RBAC)</h2>
        </div>
        <p className="text-xs text-slate-600">
          Server-side authorization enforces permissions per role on every API request. Switch roles below to test access boundaries:
        </p>
        <div className="flex flex-wrap gap-2">
          {['Administrator', 'NGO Manager', 'Volunteer'].map((r) => (
            <button
              key={r}
              onClick={() => {
                setRole(r);
                addToast(`Active role switched to ${r}`);
              }}
              className={`px-4 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                role === r
                  ? 'bg-navy text-white border-navy'
                  : 'bg-surface text-ink border-slate-200 hover:border-accent'
              }`}
            >
              {r}
            </button>
          ))}
        </div>
      </div>

      {/* Demo Data Management */}
      <div className="enterprise-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Database className="w-4 h-4 text-accent" />
          <h2 className="text-sm font-semibold text-ink">Simulated Demo Dataset</h2>
        </div>
        <p className="text-xs text-slate-600">
          Restore the internal store to the baseline simulated dataset (15 relief requests, 10 inventory items, 8 donations, 10 volunteers, 8 deliveries). Requires Administrator role.
        </p>
        <button
          onClick={handleResetDemo}
          disabled={!permissions.canResetDemo || resetting}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-danger text-white text-xs font-semibold hover:opacity-90 disabled:opacity-40"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${resetting ? 'animate-spin' : ''}`} />
          {resetting ? 'Resetting...' : 'Reset Demo Dataset'}
        </button>
      </div>

      {/* Backend Health */}
      <div className="enterprise-card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Server className="w-4 h-4 text-accent" />
          <h2 className="text-sm font-semibold text-ink">Backend & AWS Integration Status</h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          <div className="p-3 rounded-lg bg-surface border border-slate-200">
            <p className="text-slate-400">API Status</p>
            <p className="font-semibold text-success mt-0.5">{health?.status || 'Checking...'}</p>
          </div>
          <div className="p-3 rounded-lg bg-surface border border-slate-200">
            <p className="text-slate-400">Storage Mode</p>
            <p className="font-semibold text-ink mt-0.5 uppercase">{health?.mode || 'local'}</p>
          </div>
          <div className="p-3 rounded-lg bg-surface border border-slate-200">
            <p className="text-slate-400">AWS Deployment</p>
            <p className="font-semibold text-ink mt-0.5">SAM + Amplify Ready</p>
          </div>
        </div>
      </div>
    </div>
  );
}
