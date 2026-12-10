import type { Metadata } from "next";
import { getCurrentParticipant } from "@/lib/supabase/currentParticipant";
import { loadPrivateFocusSessionHistory, SessionLogList } from "@/modules/focusSessions";

export const metadata: Metadata = { title: "Stats" };

export default async function StatsPage() {
  const participant = await getCurrentParticipant();
  let entries = [] as Awaited<ReturnType<typeof loadPrivateFocusSessionHistory>>;
  let error = "";
  if (participant !== null) {
    try { entries = await loadPrivateFocusSessionHistory(participant.id); }
    catch { error = "Your league history could not be loaded. Try refreshing this page."; }
  }

  return (
    <div>
      <h1 className="type-h1">Stats & session log</h1>
      <p className="text-muted mt-3 reading">Your notes and session history are private. They never appear on the leaderboard.</p>
      {error && <p role="status" className="mt-5 rounded-md border border-warning bg-warning-surface p-4 text-small">{error}</p>}
      <SessionLogList initialEntries={entries} />
    </div>
  );
}
