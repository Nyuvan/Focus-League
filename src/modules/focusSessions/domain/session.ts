export const SESSION_CATEGORIES = [
  { id: "cp-dsa", label: "Competitive programming & DSA", detail: "Problem solving, algorithms and upsolving." },
  { id: "open-source", label: "Open source", detail: "Code, reviews and documentation for shared projects." },
  { id: "ai-ml", label: "AI & machine learning", detail: "Build, test and analyze technical work." },
  { id: "speaking", label: "Speaking & communication", detail: "Rehearsal, pronunciation and deliberate explanation practice." },
] as const;

export type SessionCategoryId = (typeof SESSION_CATEGORIES)[number]["id"];
export type SessionStatus = "active" | "completed" | "too_short" | "cancelled" | "expired";
export const LOCAL_SESSION_LOGS_KEY = "focusleague.localSessionRecords";
export type PrivateSessionLogEntry = {
  id: string;
  categoryId: SessionCategoryId;
  status: SessionStatus;
  startedAt: string;
  endedAt: string | null;
  durationSeconds: number;
  pointsAwarded: number;
  note: string | null;
};
export type ActiveFocusSession = {
  id: string;
  categoryId: SessionCategoryId;
  intent: string | null;
  startedAt: string;
  expiresAt: string;
  serverNow: string;
};
export type DailyFocusSummary = { points: number; minutes: number; sessions: number; serverNow: string };
export type SessionResult = { status: SessionStatus; durationSeconds: number; pointsAwarded: number; capApplied: boolean };

export function formatElapsed(seconds: number): string {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  const remainder = safe % 60;
  return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
}
