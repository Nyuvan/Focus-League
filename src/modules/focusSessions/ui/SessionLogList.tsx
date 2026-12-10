"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { LOCAL_SESSION_LOGS_KEY, SESSION_CATEGORIES, formatElapsed, type PrivateSessionLogEntry } from "../domain/session";

type Entry = PrivateSessionLogEntry & { source: "league" | "browser" };

export function SessionLogList({ initialEntries }: { initialEntries: PrivateSessionLogEntry[] }) {
  const [browserEntries, setBrowserEntries] = useState<PrivateSessionLogEntry[]>([]);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(LOCAL_SESSION_LOGS_KEY);
      const parsed = raw ? JSON.parse(raw) as Array<Partial<PrivateSessionLogEntry> & { date?: string }> : [];
      if (!Array.isArray(parsed)) return;
      setBrowserEntries(parsed.flatMap((row, index) => {
        const categoryId = SESSION_CATEGORIES.find((category) => category.id === row.categoryId)?.id;
        if (!categoryId) return [];
        if (row.status !== "completed" && row.status !== "too_short") return [];
        if (typeof row.durationSeconds !== "number" || !Number.isFinite(row.durationSeconds)) return [];
        const startedAt = typeof row.startedAt === "string" ? row.startedAt : `${row.date ?? "1970-01-01"}T00:00:00.000Z`;
        return [{
          id: typeof row.id === "string" ? row.id : `browser-${index}`,
          categoryId,
          status: row.status,
          startedAt,
          endedAt: typeof row.endedAt === "string" ? row.endedAt : null,
          durationSeconds: row.durationSeconds,
          pointsAwarded: typeof row.pointsAwarded === "number" ? row.pointsAwarded : 0,
          note: typeof row.note === "string" ? row.note : null,
        }];
      }));
    } catch {
      setBrowserEntries([]);
    }
  }, []);

  const entries: Entry[] = [
    ...initialEntries.map((entry) => ({ ...entry, source: "league" as const })),
    ...browserEntries.filter((entry) => !initialEntries.some((saved) => saved.id === entry.id)).map((entry) => ({ ...entry, source: "browser" as const })),
  ].sort((a, b) => b.startedAt.localeCompare(a.startedAt)).slice(0, 50);

  return (
    <section aria-labelledby="session-log-heading" className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
        <div>
          <h2 id="session-log-heading" className="type-h2">Recent sessions</h2>
          <p className="text-small text-muted mt-2">Your notes stay private. Browser sessions are saved only on this device.</p>
        </div>
        <Link href="/" className="btn btn-secondary">Start a session</Link>
      </div>

      {entries.length === 0 ? (
        <p className="text-muted reading py-6">Your session log is empty. Start the timer, then add a private note while you work if you want one.</p>
      ) : (
        <ol className="divide-y divide-rule">
          {entries.map((entry) => {
            const category = SESSION_CATEGORIES.find((item) => item.id === entry.categoryId)?.label ?? "Focus session";
            return (
              <li key={`${entry.source}-${entry.id}`} className="py-5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                  <h3 className="font-semibold">{category}</h3>
                  <span className="text-small text-muted tabular-nums">{formatElapsed(entry.durationSeconds)} · {entry.status === "too_short" ? "Under 30 minutes" : entry.status === "completed" ? "Saved" : entry.status}</span>
                </div>
                <p className="text-caption text-muted mt-1">
                  <time dateTime={entry.startedAt}>{entry.startedAt.slice(0, 16).replace("T", " ")} UTC</time>
                  {entry.source === "browser" ? " · This device" : " · League history"}
                </p>
                {entry.note ? <p className="reading whitespace-pre-wrap mt-3">{entry.note}</p> : <p className="text-small text-muted mt-3">No private note added.</p>}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
