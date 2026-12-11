import { aggregateAwards, periodStartDate, rankRows, type LeaderboardPeriod, type LeaderboardRow, type LeaderboardScope } from "../domain/leaderboard";
import { supabaseLeaderboardRepository } from "../infrastructure/supabaseLeaderboardRepository";

export type LeaderboardResult = {
  rows: LeaderboardRow[];
  ownRow: LeaderboardRow | null;
  startDate: string | null;
};

/** Top 100 rows plus the caller's own row when ranked below the cut. */
export async function getLeaderboard(
  period: LeaderboardPeriod,
  scope: LeaderboardScope,
  ownParticipantId: string,
  now: Date = new Date(),
): Promise<LeaderboardResult> {
  const startDate = periodStartDate(period, now);
  const awards = await supabaseLeaderboardRepository.awards(startDate, scope);
  const totals = aggregateAwards(awards);
  const aliases = await supabaseLeaderboardRepository.aliases(totals.map((total) => total.participantId));
  const ranked = rankRows(
    totals
      .filter((total) => aliases.has(total.participantId))
      .map((total) => ({ ...total, alias: aliases.get(total.participantId) ?? "" })),
  );
  const rows = ranked.slice(0, 100);
  const ownInRows = rows.find((row) => row.participantId === ownParticipantId) ?? null;
  const ownRow = ownInRows ?? ranked.find((row) => row.participantId === ownParticipantId) ?? null;
  return { rows, ownRow: ownInRows === null ? ownRow : null, startDate };
}
