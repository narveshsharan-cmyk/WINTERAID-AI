import { useState } from 'react';
import { FileSpreadsheet, Download, Printer } from 'lucide-react';
import {
  needsApi,
  inventoryApi,
  donationsApi,
  deliveriesApi,
  volunteersApi,
} from '../services/api';
import { useApp } from '../hooks/useAppContext';
import { SimulatedBadge } from '../components/StatusBadge';
import { exportToCsv } from '../utils/formatters';

export function ReportsPage() {
  const { addToast } = useApp();
  const [downloading, setDownloading] = useState('');

  const handleDownload = async (key, fetcher, filename, mapper) => {
    setDownloading(key);
    try {
      const res = await fetcher();
      const rows = mapper ? mapper(res) : res;
      if (!rows || rows.length === 0) {
        addToast('No records available to export', 'error');
        return;
      }
      exportToCsv(filename, rows);
      addToast(`Exported ${filename}`);
    } catch (err) {
      addToast(err.message, 'error');
    } finally {
      setDownloading('');
    }
  };

  const reportCards = [
    {
      key: 'needs',
      title: 'Relief Requests & Verification Report',
      description: 'Complete list of relief requests, urgency levels, verification status, and fulfillment progress.',
      filename: 'winteraid-relief-requests.csv',
      fetcher: needsApi.list,
    },
    {
      key: 'inventory',
      title: 'Warehouse Inventory Snapshot',
      description: 'Current depot stock levels, safety thresholds, and resource categories.',
      filename: 'winteraid-inventory.csv',
      fetcher: inventoryApi.list,
      mapper: (res) => res.items,
    },
    {
      key: 'donations',
      title: 'In-Kind Donations Ledger',
      description: 'Donor registry, pledged quantities, intake status, and warehouse credit links.',
      filename: 'winteraid-donations.csv',
      fetcher: donationsApi.list,
    },
    {
      key: 'deliveries',
      title: 'Delivery & Dispatch Impact Report',
      description: 'Convoy routes, assigned volunteers, dispatch dates, and completion milestones.',
      filename: 'winteraid-deliveries.csv',
      fetcher: deliveriesApi.list,
      mapper: (res) =>
        res.map(({ timeline, coordinates, ...rest }) => rest),
    },
    {
      key: 'volunteers',
      title: 'Volunteer Roster & Readiness Report',
      description: 'Registered field volunteers, regional coverage, skills, and availability.',
      filename: 'winteraid-volunteers.csv',
      fetcher: volunteersApi.list,
      mapper: (res) =>
        res.map((v) => ({ ...v, skills: (v.skills || []).join('; '), assignedTasks: (v.assignedTasks || []).join('; ') })),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold text-ink tracking-tight">Impact Reports</h1>
            <SimulatedBadge />
          </div>
          <p className="text-sm text-slate-500 mt-0.5">
            Generate and download structured CSV reports for donors, auditors, and NGO leadership.
          </p>
        </div>
        <button
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-ink hover:bg-slate-50 self-start"
        >
          <Printer className="w-4 h-4 text-accent" />
          Print Executive View
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {reportCards.map((card) => (
          <div key={card.key} className="enterprise-card p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="w-9 h-9 rounded-lg bg-ice text-accent flex items-center justify-center mb-3">
                <FileSpreadsheet className="w-5 h-5" />
              </div>
              <h2 className="text-sm font-semibold text-ink">{card.title}</h2>
              <p className="text-xs text-slate-500 mt-1 leading-relaxed">{card.description}</p>
            </div>
            <button
              onClick={() =>
                handleDownload(card.key, card.fetcher, card.filename, card.mapper)
              }
              disabled={downloading === card.key}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg bg-navy text-white text-xs font-semibold hover:bg-navy-light disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              {downloading === card.key ? 'Generating...' : 'Download CSV'}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
