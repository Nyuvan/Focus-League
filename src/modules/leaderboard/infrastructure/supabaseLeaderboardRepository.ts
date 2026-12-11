import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import type { LeaderboardScope } from "../domain/leaderboard";

/**
 * Read-only leaderboard data via the service-role client (server-only).
 * Only alias, participant id, credited points and credited minutes leave the
 * database; session counts and active days are never selected. Minutes come
 * from the server-written award rows (eligible sessions only, per-session cap
 * already applied), never from client timer durations.
 *
 * shortcut: sums awards in the app, so all-time reads grow with history;
 * move the group-by into a SQL function when awards approach ~50k rows.
 */
export const supabaseLeaderboardRepository = {
  async awards(
    startDate: string | null,
    scope: LeaderboardScope,
  ): Promise<Array<{ participantId: string; points: number; minutes: number }>> {
    const client = getAdminClient();
    const rows: Array<{ participant_id: string; points: number; duration_minutes: number }> = [];
    const pageSize = 1000;
    for (let from = 0; ; from += pageSize) {
      let query = client.from("score_awards").select("participant_id, points, duration_minutes").range(from, from + pageSize - 1);
      if (startDate !== null) query = query.gte("scoring_date", startDate);
      if (scope !== "overall") query = query.eq("category_id", scope);
      const { data, error } = await query;
      if (error !== null) throw new Error(`Could not load leaderboard awards: ${error.message}`);
      rows.push(...((data ?? []) as Array<{ participant_id: string; points: number; duration_minutes: number }>));
      if ((data ?? []).length < pageSize) break;
    }
    return rows.map((row) => ({ participantId: row.participant_id, points: row.points, minutes: row.duration_minutes }));
  },

  async aliases(participantIds: string[]): Promise<Map<string, string>> {
    if (participantIds.length === 0) return new Map();
    const { data, error } = await getAdminClient()
      .from("participants")
      .select("id, alias")
      .in("id", participantIds)
      .eq("status", "active");
    if (error !== null) throw new Error(`Could not load participant aliases: ${error.message}`);
    return new Map(((data ?? []) as Array<{ id: string; alias: string }>).map((row) => [row.id, row.alias]));
  },
};
