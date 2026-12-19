import { Loader2, Inbox } from 'lucide-react';

export function LoadingState({ message = 'Loading live operational data...' }) {
  return (
    <div className="space-y-5" role="status" aria-live="polite">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="enterprise-card p-5 animate-pulse">
            <div className="h-3 w-24 bg-slate-200 rounded mb-3" />
            <div className="h-7 w-16 bg-slate-200 rounded mb-2" />
            <div className="h-2.5 w-32 bg-slate-100 rounded" />
          </div>
        ))}
      </div>
      <div className="enterprise-card p-10 flex flex-col items-center justify-center text-slate-500">
        <Loader2 className="w-7 h-7 animate-spin text-accent mb-3" />
        <p className="text-sm font-medium">{message}</p>
      </div>
    </div>
  );
}

export function ErrorState({ message, onRetry }) {
  return (
    <div role="alert" className="enterprise-card p-8 border-danger/30 bg-danger/5 text-center">
      <p className="text-sm font-semibold text-danger">{message || 'Failed to load data'}</p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-3 px-4 py-1.5 rounded-lg bg-navy text-white text-xs font-medium hover:bg-navy-light focus:outline-none focus:ring-2 focus:ring-accent/40 transition-colors"
        >
          Retry
        </button>
      )}
    </div>
  );
}

export function EmptyState({
  title = 'No records found',
  subtitle = 'Try adjusting your filters or create a new record.',
}) {
  return (
    <div className="p-10 flex flex-col items-center justify-center text-center text-slate-500">
      <div className="p-3 rounded-full bg-slate-100 mb-3">
        <Inbox className="w-6 h-6 text-slate-400" />
      </div>
      <p className="text-sm font-semibold text-ink">{title}</p>
      <p className="text-xs text-slate-500 mt-1">{subtitle}</p>
    </div>
  );
}
