import type { SessionCategoryId } from "@/modules/focusSessions/domain/session";

export type LeaderboardPeriod = "today" | "week" | "all";
export type LeaderboardScope = SessionCategoryId | "overall";

export type LeaderboardRow = {
  participantId: string;
  alias: string;
  points: number;
  minutes: number;
  rank: number;
};

export type LeaderboardAward = {
  participantId: string;
  points: number;
  minutes: number;
};

/**
 * Sum credited awards per participant. Points and minutes come from the same
 * server-written `score_awards` rows, so both follow identical period, scope,
 * per-session cap and eligibility rules.
 */
export function aggregateAwards(awards: LeaderboardAward[]): LeaderboardAward[] {
  const totals = new Map<string, LeaderboardAward>();
  for (const award of awards) {
    const total = totals.get(award.participantId) ?? {
      participantId: award.participantId,
      points: 0,
      minutes: 0,
    };
    total.points += award.points;
    total.minutes += award.minutes;
    totals.set(award.participantId, total);
  }
  return [...totals.values()];
}

/** Readable credited time: 2550 -> "42h 30m", 90 -> "1h 30m", 30 -> "30m". */
export function formatCreditedTime(totalMinutes: number): string {
  const safe = Math.max(0, Math.floor(totalMinutes));
  const hours = Math.floor(safe / 60);
  const minutes = safe % 60;
  if (hours === 0) return `${minutes}m`;
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`;
}

/** Inclusive UTC start date (YYYY-MM-DD) for a period, or null for all-time. */
export function periodStartDate(period: LeaderboardPeriod, now: Date): string | null {
  if (period === "all") return null;
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (period === "today") return day.toISOString().slice(0, 10);
  // ISO week: Monday is day 1 (getUTCDay: Sunday=0).
  const sinceMonday = (day.getUTCDay() + 6) % 7;
  day.setUTCDate(day.getUTCDate() - sinceMonday);
  return day.toISOString().slice(0, 10);
}

export function periodEndDate(period: LeaderboardPeriod, now: Date, startDate: string | null): string {
  if (period === "all") return now.toISOString().slice(0, 10);
  if (period === "today") return startDate ?? now.toISOString().slice(0, 10);
  const end = new Date(`${startDate}T00:00:00.000Z`);
  end.setUTCDate(end.getUTCDate() + 6);
  return end.toISOString().slice(0, 10);
}

/**
 * Rank aggregated rows: points descending, alias ascending for display,
 * ties share a rank (competition ranking: 1, 1, 3).
 */
export function rankRows(
  rows: Array<{ participantId: string; alias: string; points: number; minutes: number }>,
): LeaderboardRow[] {
  const sorted = [...rows].sort(
    (a, b) => b.points - a.points || a.alias.localeCompare(b.alias),
  );
  let previousPoints: number | null = null;
  let previousRank = 0;
  return sorted.map((row, index) => {
    const rank = row.points === previousPoints ? previousRank : index + 1;
    previousPoints = row.points;
    previousRank = rank;
    return { ...row, rank };
  });
}
