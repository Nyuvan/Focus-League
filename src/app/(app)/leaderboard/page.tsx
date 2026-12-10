import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Leaderboard" };

export default function LeaderboardPage() {
  return (
    <div>
      <h1 className="type-h1">Leaderboard</h1>
      <p className="text-muted mt-3">Daily and weekly periods. League periods use UTC.</p>

      <section aria-labelledby="board-heading" className="card mt-8">
        <h2 id="board-heading" className="type-h3">
          No qualifying sessions yet in this period
        </h2>
        <p className="text-muted reading mt-3">
          The board fills from completed focus sessions. Until then it stays empty — no placeholder participants
          are shown.
        </p>
        <p className="mt-5">
          <Link href="/" className="text-accent-text font-semibold">
            Go to Focus
          </Link>
        </p>
      </section>

      <p className="text-small text-muted reading mt-6">
        When entries appear, each row shows only position, alias, and score. Session counts and active days are
        private and never appear on the public board.
      </p>
    </div>
  );
}
