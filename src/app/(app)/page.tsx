import type { Metadata } from "next";
import Link from "next/link";
import { getCurrentParticipant } from "@/lib/supabase/currentParticipant";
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
  const participant = await getCurrentParticipant();
  let dashboard = null;
  let setupMessage = "";
  if (participant !== null) {
    try {
      dashboard = await loadFocusDashboard(participant.id);
    } catch {
      setupMessage = "The session database is not ready yet. Apply the latest local Supabase migration, then refresh this page.";
    }
  }

  return (
    <div className="mx-auto max-w-6xl">
      {setupMessage && <p role="status" className="mb-4 rounded-md border border-warning bg-warning-surface p-4 text-small">{setupMessage}</p>}
      {dashboard ? (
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
