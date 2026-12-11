import type { Metadata } from "next";
import Link from "next/link";
import type { CSSProperties } from "react";
import { getCurrentParticipantState } from "@/lib/supabase/currentParticipant";
import { isSupabaseConfigured } from "@/lib/env";
import { loadPrivateFocusSessionHistory, SessionLogList } from "@/modules/focusSessions";
import type { PrivateSessionLogEntry } from "@/modules/focusSessions/domain/session";

export const metadata: Metadata = { title: "Stats" };

function utcDay(iso: string): string {
  return iso.slice(0, 10);
}

function summarize(entries: PrivateSessionLogEntry[]) {
  const completed = entries.filter((e) => e.status === "completed");
  const minutes = (rows: PrivateSessionLogEntry[]) => rows.reduce((sum, e) => sum + Math.floor(e.durationSeconds / 60), 0);
  const days = new Set(completed.map((e) => utcDay(e.endedAt ?? e.startedAt)));
  const best = completed.reduce((max, e) => Math.max(max, Math.floor(e.durationSeconds / 60)), 0);
  const last14: Array<{ day: string; minutes: number }> = [];
  const today = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate() - i));
    const day = d.toISOString().slice(0, 10);
    last14.push({ day, minutes: minutes(completed.filter((e) => utcDay(e.endedAt ?? e.startedAt) === day)) });
  }
  return {
    points: entries.reduce((sum, e) => sum + e.pointsAwarded, 0),
    qualifyingMinutes: minutes(completed),
    completedCount: completed.length,
    tooShortCount: entries.filter((e) => e.status === "too_short").length,
    activeDays: days.size,
    bestMinutes: best,
    last14,
  };
}

export default async function StatsPage() {
  const state = await getCurrentParticipantState();
  const participant = state.status === "participant" ? state.participant : null;
  let entries = [] as Awaited<ReturnType<typeof loadPrivateFocusSessionHistory>>;
  let error = "";
  let loadFailed = false;
  if (participant !== null) {
    try {
      entries = await loadPrivateFocusSessionHistory(participant.id);
    } catch {
      loadFailed = true;
      error = "Your league history could not be loaded. Try refreshing this page.";
    }
  }
  const s = summarize(entries);
  const maxDayMinutes = Math.max(1, ...s.last14.map((d) => d.minutes));

  return (
    <div>
      <div className="border-b border-rule pb-5">
        <h1 className="type-h1">Stats &amp; session log</h1>
        <p className="text-muted mt-2 reading">Your progress, kept private. Notes and history never appear on the leaderboard.</p>
      </div>
      {error && <p role="status" className="mt-5 rounded-md border border-warning bg-warning-surface p-4 text-small">{error}</p>}

      {state.status === "unavailable" ? (
        <section aria-labelledby="stats-heading" className="card mt-8">
          <h2 id="stats-heading" className="type-h3">Stats could not be reached</h2>
          <p className="text-muted reading mt-3">
            {isSupabaseConfigured()
              ? "The league database is not responding right now, so this is not the same as zero points. Your saved history is unaffected — refresh in a moment."
              : "League saving is not configured on this deployment, so there is no league history to show. Your browser timer still works on the Focus page."}
          </p>
          <p className="mt-5"><Link href="/stats" className="btn btn-primary">Try again</Link></p>
        </section>
      ) : participant === null ? (
        <section aria-labelledby="stats-heading" className="card mt-8">
          <h2 id="stats-heading" className="type-h3">League stats are not available yet</h2>
          <p className="text-muted reading mt-3">
            You are browsing without a league alias, so there is no league history to summarise — this is different from having zero points.
            Sessions you run now are saved only in this browser (see the log below). Enter the league to start a scored record.
          </p>
          <p className="mt-5"><Link href="/enter" className="btn btn-primary">Enter the league</Link></p>
        </section>
      ) : (
        <section aria-labelledby="stats-heading" className="mt-8">
          <h2 id="stats-heading" className="visually-hidden">Your totals</h2>
          <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: "League points", value: s.points },
              { label: "Qualifying minutes", value: s.qualifyingMinutes },
              { label: "Qualifying sessions", value: s.completedCount },
              { label: "Active days", value: s.activeDays },
            ].map((tile, index) => (
              <div key={tile.label} className="card stat-tile p-5" style={{ "--i": index } as CSSProperties}>
                <dt className="text-small text-muted">{tile.label}</dt>
                <dd className="type-h2 mt-1 tabular-nums">{tile.value}</dd>
              </div>
            ))}
          </dl>
          <p className="text-caption text-muted mt-3">
            {loadFailed
              ? "Totals unavailable while league history fails to load."
              : entries.length === 0
                ? "No league sessions recorded yet — totals are zero because nothing has been logged, not because data is missing."
                : `From your recent league history: ${s.completedCount} qualifying session${s.completedCount === 1 ? "" : "s"}, ${s.tooShortCount} under 30 minutes, longest ${s.bestMinutes} minutes.`}
          </p>

          <div className="card mt-6 p-5 sm:p-6">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="type-h3">Last 14 days</h3>
              <span className="text-caption text-muted">Qualifying minutes per UTC day</span>
            </div>
            <div className="mt-5" role="img" aria-label={`Qualifying minutes by day for the last 14 days. ${s.last14.map((d) => `${d.day}: ${d.minutes}`).join(", ")}`}>
              <div className="flex h-24 items-end gap-1.5 border-b border-rule">
                {s.last14.map((d, index) => (
                  <div
                    key={d.day}
                    className={`chart-bar flex-1 rounded-t-sm ${d.minutes > 0 ? "bg-accent" : "bg-surface-3"}`}
                    style={{ height: `${Math.max(6, Math.round((d.minutes / maxDayMinutes) * 88))}px`, "--i": index } as CSSProperties}
                    title={`${d.day} — ${d.minutes} qualifying minutes`}
                  />
                ))}
              </div>
              <div className="flex gap-1.5 pt-1.5">
                {s.last14.map((d) => (
                  <span key={d.day} className="text-caption min-w-0 flex-1 text-center tabular-nums text-muted">{d.day.slice(8)}</span>
                ))}
              </div>
            </div>
          </div>
        </section>
      )}

      <SessionLogList initialEntries={entries} />
    </div>
  );
}
