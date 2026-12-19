import { getBadgeStyle } from '../utils/formatters';

export function StatusBadge({ value, className = '' }) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium border ${getBadgeStyle(
        value
      )} ${className}`}
    >
      {value}
    </span>
  );
}

export function SimulatedBadge() {
  return (
    <span
      title="Simulated demo record"
      className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wide bg-ice text-navy border border-accent/20"
    >
      Simulated
    </span>
  );
}
