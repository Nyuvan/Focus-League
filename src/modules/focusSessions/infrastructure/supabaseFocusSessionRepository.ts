import "server-only";
import { getAdminClient } from "@/lib/supabase/admin";
import type { ActiveFocusSession, DailyFocusSummary, PrivateSessionLogEntry, SessionCategoryId, SessionResult } from "../domain/session";

function throwIfError(error: { message: string } | null, operation: string): void {
  if (error !== null) throw new Error(`${operation}: ${error.message}`);
}

export const supabaseFocusSessionRepository = {
  async active(participantId: string): Promise<ActiveFocusSession | null> {
    const { data, error } = await getAdminClient().rpc("get_active_focus_session", { p_participant_id: participantId });
    throwIfError(error, "Could not load active session");
    return (data as ActiveFocusSession | null) ?? null;
  },
  async dailySummary(participantId: string): Promise<DailyFocusSummary> {
    const { data, error } = await getAdminClient().rpc("get_daily_focus_summary", { p_participant_id: participantId });
    throwIfError(error, "Could not load today’s summary");
    return data as DailyFocusSummary;
  },
  async start(participantId: string, categoryId: SessionCategoryId, requestId: string): Promise<ActiveFocusSession & { alreadyActive: boolean }> {
    const { data, error } = await getAdminClient().rpc("start_focus_session", {
      p_participant_id: participantId, p_category_id: categoryId, p_intent: null, p_client_request_id: requestId,
    });
    throwIfError(error, "Could not start session");
    return data as ActiveFocusSession & { alreadyActive: boolean };
  },
  async end(participantId: string, sessionId: string, note: string): Promise<SessionResult> {
    const { data, error } = await getAdminClient().rpc("end_focus_session", { p_participant_id: participantId, p_session_id: sessionId, p_note: note });
    throwIfError(error, "Could not end session");
    return data as SessionResult;
  },
  async recent(participantId: string): Promise<PrivateSessionLogEntry[]> {
    const { data, error } = await getAdminClient().rpc("get_private_focus_session_history", { p_participant_id: participantId, p_limit: 20 });
    throwIfError(error, "Could not load private session history");
    return ((data ?? []) as Array<{ id: string; category_id: SessionCategoryId; status: PrivateSessionLogEntry["status"]; started_at: string; ended_at: string | null; duration_seconds: number; points_awarded: number; note: string | null }>).map((row) => ({
      id: row.id,
      categoryId: row.category_id,
      status: row.status,
      startedAt: row.started_at,
      endedAt: row.ended_at,
      durationSeconds: row.duration_seconds,
      pointsAwarded: row.points_awarded,
      note: row.note,
    }));
  },
  async cancel(participantId: string, sessionId: string): Promise<{ status: string }> {
    const { data, error } = await getAdminClient().rpc("cancel_focus_session", { p_participant_id: participantId, p_session_id: sessionId });
    throwIfError(error, "Could not cancel session");
    return data as { status: string };
  },
};
