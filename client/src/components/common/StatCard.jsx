export default function StatCard({
  label,
  value,
  subtext,
  icon: Icon,
  highlight = false,
  badge,
}) {
  return (
    <div
      className={`rounded-2xl p-5 transition-all ${
        highlight ? 'gloss-card-gold' : 'gloss-card'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <span className="text-xs font-medium text-cloud-muted uppercase tracking-wider">
          {label}
        </span>
        {Icon && (
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
              highlight
                ? 'bg-sunshine text-graphite'
                : 'bg-graphite border border-graphite-lighter text-sunshine'
            }`}
          >
            <Icon className="w-4 h-4" />
          </div>
        )}
      </div>

      <div className="mt-3 flex items-baseline gap-2.5">
        <span
          className={`text-2xl font-bold font-mono tracking-tight ${
            highlight ? 'text-sunshine' : 'text-cloud'
          }`}
        >
          {value}
        </span>
        {badge && (
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-sunshine-soft text-sunshine">
            {badge}
          </span>
        )}
      </div>

      {subtext && <p className="text-xs text-cloud-subtle mt-2">{subtext}</p>}
    </div>
  );
}