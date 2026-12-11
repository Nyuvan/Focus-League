import type { Metadata } from "next";
import Link from "next/link";
import { ViewTransition } from "react";
import { getCurrentParticipantState } from "@/lib/supabase/currentParticipant";
import { isSupabaseConfigured } from "@/lib/env";
import { SESSION_CATEGORIES } from "@/modules/focusSessions/domain/session";
import { getLeaderboard, LeaderboardTable, formatCreditedTime, periodEndDate, type LeaderboardPeriod, type LeaderboardScope } from "@/modules/leaderboard";

export const metadata: Metadata = { title: "Leaderboard" };

const PERIODS: Array<{ id: LeaderboardPeriod; label: string }> = [
  { id: "today", label: "Today" },
  { id: "week", label: "This week" },
  { id: "all", label: "All time" },
];
const SCOPES: Array<{ id: LeaderboardScope; label: string }> = [
  { id: "overall", label: "Overall" },
  { id: "cp-dsa", label: "DSA" },
  { id: "open-source", label: "Open source" },
  { id: "ai-ml", label: "AI & ML" },
  { id: "speaking", label: "Speaking" },
];

function parsePeriod(value: string | undefined): LeaderboardPeriod {
  return PERIODS.some((p) => p.id === value) ? (value as LeaderboardPeriod) : "today";
}

function parseScope(value: string | undefined): LeaderboardScope {
  return SCOPES.some((s) => s.id === value) ? (value as LeaderboardScope) : "overall";
}

export default async function LeaderboardPage({ searchParams }: { searchParams: Promise<{ period?: string; scope?: string }> }) {
  const params = await searchParams;
  const period = parsePeriod(params.period);
  const scope = parseScope(params.scope);
  const state = await getCurrentParticipantState();
  const participant = state.status === "participant" ? state.participant : null;
  const now = new Date();

  const hrefFor = (p: LeaderboardPeriod, s: LeaderboardScope) => {
    const q = new URLSearchParams();
    if (p !== "today") q.set("period", p);
    if (s !== "overall") q.set("scope", s);
    const qs = q.toString();
    return qs ? `/leaderboard?${qs}` : "/leaderboard";
  };

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-5">
        <div>
          <h1 className="type-h1">Leaderboard</h1>
          <p className="text-muted reading mt-2">The quiet competition, scored on real sessions. Periods use UTC.</p>
        </div>
        <span className="text-caption text-muted">Aliases, points and focus time — session counts stay private</span>
      </div>

      <nav aria-label="Leaderboard period" className="mt-6 flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <Link key={p.id} href={hrefFor(p.id, scope)} aria-current={period === p.id ? "page" : undefined} className={period === p.id ? "btn btn-primary" : "btn btn-secondary"}>
            {p.label}
          </Link>
        ))}
      </nav>
      <nav aria-label="Leaderboard category" className="mt-3 flex flex-wrap gap-2">
        {SCOPES.map((s) => (
          <Link key={s.id} href={hrefFor(period, s.id)} aria-current={scope === s.id ? "page" : undefined} className={scope === s.id ? "btn btn-primary" : "btn btn-secondary"}>
            {s.label}
          </Link>
        ))}
      </nav>

      {state.status === "unavailable" ? (
        <section aria-labelledby="board-heading" className="card mt-8">
          <h2 id="board-heading" className="type-h3">The board could not be reached</h2>
          <p className="text-muted reading mt-3">
            {!isSupabaseConfigured()
              ? "League saving is not configured here, so standings cannot be loaded. Your timer still works privately in this browser."
              : "The league database is not responding right now. No standings are shown rather than an empty or stale board — try refreshing in a moment."}
          </p>
          <p className="mt-5"><Link href="/leaderboard" className="btn btn-primary">Try again</Link></p>
        </section>
      ) : participant === null ? (
        <section aria-labelledby="board-heading" className="card mt-8">
          <h2 id="board-heading" className="type-h3">Enter the league to see the board</h2>
          <p className="text-muted reading mt-3">
            Boards are for participants only. Enter with an anonymous alias, then this table fills from completed 30-minute-plus sessions — no placeholder participants are ever shown.
          </p>
          <p className="mt-5 flex flex-wrap gap-3">
            <Link href="/enter" className="btn btn-primary">Enter the league</Link>
            <Link href="/" className="btn btn-secondary">Go to Focus</Link>
          </p>
        </section>
      ) : (
        <Board period={period} scope={scope} ownParticipantId={participant.id} now={now} />
      )}

      <p className="text-small text-muted reading mt-6">
        Each row shows only position, alias, points and credited focus time. Session counts and active days are private and never appear on the board. Ties share a rank.
      </p>
    </div>
  );
}

async function Board({ period, scope, ownParticipantId, now }: { period: LeaderboardPeriod; scope: LeaderboardScope; ownParticipantId: string; now: Date }) {
  let result: Awaited<ReturnType<typeof getLeaderboard>>;
  try {
    result = await getLeaderboard(period, scope, ownParticipantId, now);
  } catch {
    return (
      <section aria-labelledby="board-heading" className="card mt-8">
        <h2 id="board-heading" className="type-h3">The board could not be loaded</h2>
        <p className="text-muted reading mt-3">Something went wrong reading league scores. Your sessions are safe — try refreshing in a moment.</p>
        <p className="mt-5"><Link href="/leaderboard" className="btn btn-primary">Try again</Link></p>
      </section>
    );
  }
  const scopeLabel = scope === "overall" ? "Overall" : SESSION_CATEGORIES.find((c) => c.id === scope)?.label ?? "Overall";
  const rangeLabel = period === "all"
    ? "All recorded sessions"
    : `${result.startDate} to ${periodEndDate(period, now, result.startDate)} UTC`;
  return (
    <section aria-labelledby="board-heading" className="card mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="board-heading" className="type-h3">{scopeLabel} standings</h2>
        <span className="text-caption text-muted tabular-nums">{rangeLabel}</span>
      </div>
      <ViewTransition key={`${period}-${scope}`} name="leaderboard-content" share="auto" enter="auto" default="none">
        <div>
          {result.rows.length === 0 ? (
            <p className="text-muted reading mt-4">
              No qualifying sessions in this period yet. End a session of 30 minutes or more and it will appear here under your alias.
            </p>
          ) : (
            <div className="mt-2">
              <LeaderboardTable rows={result.rows} ownParticipantId={ownParticipantId} />
              {result.ownRow !== null ? (
                <div className="mt-5 border-t border-rule pt-4">
                  <p className="text-caption text-muted">Your position</p>
                  <p className="mt-1 font-semibold">
                    <span className="numeric tabular-nums">{result.ownRow.rank}</span> · {result.ownRow.alias} ·{" "}
                    <span className="numeric tabular-nums">{result.ownRow.points} points</span> ·{" "}
                    <span className="numeric tabular-nums">{formatCreditedTime(result.ownRow.minutes)} focused</span>
                  </p>
                </div>
              ) : null}
            </div>
          )}
        </div>
      </ViewTransition>
    </section>
  );
}
