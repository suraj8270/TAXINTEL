export default function EmptyState({ icon: Icon, title, description, actionLabel, onAction }) {
  return (
    <div className="rounded-2xl bg-graphite-light border border-dashed border-graphite-lighter p-10 text-center flex flex-col items-center justify-center">
      {Icon && (
        <div className="w-12 h-12 rounded-2xl bg-graphite border border-graphite-lighter flex items-center justify-center text-sunshine mb-4">
          <Icon className="w-6 h-6" />
        </div>
      )}
      <h3 className="text-base font-semibold text-cloud">{title}</h3>
      <p className="text-xs text-cloud-muted max-w-md mt-1.5 leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2 rounded-xl bg-sunshine text-graphite font-semibold text-xs hover:bg-sunshine-hover transition"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}