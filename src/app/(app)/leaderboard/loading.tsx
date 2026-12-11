export default function LeaderboardLoading() {
  return (
    <div role="status" aria-live="polite">
      <p className="visually-hidden">Loading standings…</p>
      <div className="h-10 w-56 max-w-full rounded-sm bg-surface-3" />
      <div className="mt-4 h-4 w-80 max-w-full rounded-sm bg-surface-3" />
      <div className="mt-8 card">
        <div className="h-5 w-44 rounded-sm bg-surface-3" />
        <div className="mt-5 space-y-3">
          {[0, 1, 2, 3, 4].map((row) => <div key={row} className="h-9 rounded-sm bg-surface-3" />)}
        </div>
      </div>
    </div>
  );
}
