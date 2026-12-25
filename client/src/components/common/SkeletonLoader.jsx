export function CardSkeleton({ count = 4 }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={idx}
          className="h-32 rounded-2xl bg-graphite-light border border-graphite-lighter p-5 animate-pulse"
        >
          <div className="h-3 w-24 bg-graphite-lighter rounded mb-4" />
          <div className="h-7 w-32 bg-graphite-lighter rounded mb-3" />
          <div className="h-2.5 w-20 bg-graphite-lighter rounded" />
        </div>
      ))}
    </div>
  );
}