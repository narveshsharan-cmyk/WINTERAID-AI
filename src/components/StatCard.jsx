export function StatCard({ title, value, subtitle, icon: Icon, tone = 'default' }) {
  const toneClasses = {
    default: 'bg-ice text-accent',
    success: 'bg-success/10 text-success',
    warning: 'bg-warning/15 text-amber-700',
    danger: 'bg-danger/10 text-danger',
    navy: 'bg-navy/10 text-navy',
  };

  return (
    <div className="enterprise-card p-5 flex items-start justify-between gap-4">
      <div className="min-w-0">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 truncate">
          {title}
        </p>
        <p className="mt-2 text-2xl font-bold text-ink tracking-tight">{value}</p>
        {subtitle && <p className="mt-1 text-xs text-slate-500 truncate">{subtitle}</p>}
      </div>
      {Icon && (
        <div className={`p-2.5 rounded-lg shrink-0 ${toneClasses[tone] || toneClasses.default}`}>
          <Icon className="w-5 h-5" />
        </div>
      )}
    </div>
  );
}
