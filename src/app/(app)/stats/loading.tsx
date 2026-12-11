export default function StatsLoading() {
  return (
    <div role="status" aria-live="polite">
      <p className="visually-hidden">Loading your stats…</p>
      <div className="h-10 w-72 max-w-full rounded-sm bg-surface-3" />
      <div className="mt-4 h-4 w-80 max-w-full rounded-sm bg-surface-3" />
      <div className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((tile) => <div key={tile} className="card h-28 bg-surface-3" />)}
      </div>
      <div className="mt-6 card h-56 bg-surface-3" />
    </div>
  );
}
