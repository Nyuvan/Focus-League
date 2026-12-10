import type { ActiveFocusSession, DailyFocusSummary, PrivateSessionLogEntry, SessionCategoryId } from "../domain/session";
import { supabaseFocusSessionRepository } from "../infrastructure/supabaseFocusSessionRepository";

export async function loadFocusDashboard(participantId: string): Promise<{ active: ActiveFocusSession | null; today: DailyFocusSummary }> {
  const [active, today] = await Promise.all([
    supabaseFocusSessionRepository.active(participantId),
    supabaseFocusSessionRepository.dailySummary(participantId),
  ]);
  return { active, today };
}

export async function startFocusSession(input: { participantId: string; categoryId: SessionCategoryId; requestId: string }) {
  return supabaseFocusSessionRepository.start(input.participantId, input.categoryId, input.requestId);
}

export async function endFocusSession(participantId: string, sessionId: string, note: string) {
  return supabaseFocusSessionRepository.end(participantId, sessionId, note);
}

export async function loadPrivateFocusSessionHistory(participantId: string): Promise<PrivateSessionLogEntry[]> {
  return supabaseFocusSessionRepository.recent(participantId);
}

export async function cancelFocusSession(participantId: string, sessionId: string) {
  return supabaseFocusSessionRepository.cancel(participantId, sessionId);
}
