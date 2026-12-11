import type { Metadata } from "next";
import Link from "next/link";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentParticipantState } from "@/lib/supabase/currentParticipant";
import { loadFocusDashboard } from "@/modules/focusSessions";
import { FocusSessionPanel } from "@/modules/focusSessions";

export const metadata: Metadata = { title: "Focus" };

const shortcuts = [
  { href: "/leaderboard", title: "Leaderboard", detail: "See how the league is shaping up" },
  { href: "/stats", title: "Your stats", detail: "Private progress, kept private" },
  { href: "/rules", title: "Scoring rules", detail: "Know what counts before you begin" },
  { href: "/appearance", title: "Make it yours", detail: "Choose from five distinct themes" },
];

export default async function FocusPage() {
  const state = await getCurrentParticipantState();
  const participant = state.status === "participant" ? state.participant : null;
  const unavailable = state.status === "unavailable";
  const configured = isSupabaseConfigured();
  let dashboard = null;
  let setupMessage = "";
  if (participant !== null) {
    try {
      dashboard = await loadFocusDashboard(participant.id);
    } catch (error) {
      if (process.env.NODE_ENV === "development") console.error("Could not load focus dashboard:", error instanceof Error ? error.message : "unknown error");
      setupMessage = "Your league session data could not be loaded. Saved sessions are not affected — refresh to try again.";
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      {!configured && <p role="status" className="mb-4 rounded-md border border-warning bg-warning-surface p-4 text-small">League saving is not configured on this deployment. Timers run privately in this browser and are not scored.</p>}
      {configured && unavailable && <p role="status" className="mb-4 rounded-md border border-warning bg-warning-surface p-4 text-small">The league database could not be reached. Timers cannot start until it is back — refresh in a moment. Nothing you have saved is affected.</p>}
      {setupMessage && <p role="status" className="mb-4 rounded-md border border-warning bg-warning-surface p-4 text-small">{setupMessage}</p>}
      {unavailable ? (
        <section className="card p-6 sm:p-9">
          <h1 className="type-h1">Focus is paused</h1>
          <p className="reading mt-3 text-muted">Starting a timer needs the league connection. Try again once it is back.</p>
        </section>
      ) : dashboard ? (
        <FocusSessionPanel active={dashboard.active} today={dashboard.today} alias={participant?.alias ?? null} />
      ) : (
        <FocusSessionPanel
          active={null}
          today={{ points: 0, minutes: 0, sessions: 0, serverNow: new Date().toISOString() }}
          alias={participant?.alias ?? null}
        />
      )}

      <section aria-labelledby="league-tools-heading" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-rule pb-4">
          <div>
            <h2 id="league-tools-heading" className="type-h2">Your league, right here.</h2>
            <p className="text-small mt-2 text-muted">The useful places, one tap away.</p>
          </div>
          <span className="text-caption text-muted">Private by default · anonymous by design</span>
        </div>
        <nav aria-label="Focus League features" className="grid sm:grid-cols-2 lg:grid-cols-4">
          {shortcuts.map((item) => (
            <Link key={item.href} href={item.href} className="group border-b border-rule py-5 no-underline transition-colors hover:bg-surface-2 sm:px-4 lg:first:pl-0">
              <span className="flex items-center justify-between gap-2 font-semibold text-ink">
                {item.title}<span aria-hidden="true" className="text-accent-text transition-transform group-hover:translate-x-1">↗</span>
              </span>
              <span className="text-small mt-1 block text-muted">{item.detail}</span>
            </Link>
          ))}
        </nav>
      </section>
    </div>
  );
}
