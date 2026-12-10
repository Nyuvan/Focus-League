import Link from "next/link";
import type { ReactNode } from "react";
import { ThemePreviewBar } from "@/modules/theming";
import { getCurrentParticipant } from "@/lib/supabase/currentParticipant";
import { NavLink } from "./NavLink";

function Wordmark() {
  return (
    <Link
      href="/"
      className="font-display text-ink text-xl font-semibold tracking-tight no-underline"
      aria-label="Focus League home"
    >
      Focus League
    </Link>
  );
}

/**
 * Application shell (DESIGN §5.1): left rail at >= 60rem with primary and
 * secondary navigation; top bar plus bottom navigation below that.
 * Appearance is reachable in both. No competing primary action in chrome.
 */
export async function AppShell({ children }: { children: ReactNode }) {
  const participant = await getCurrentParticipant();

  return (
    <div className="shell-layout bg-canvas text-ink">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>

      <aside className="shell-rail" aria-label="Application">
        <Wordmark />
        <nav aria-label="Primary" className="mt-10 flex flex-col gap-1">
          <NavLink href="/" exact>
            Focus
          </NavLink>
          <NavLink href="/leaderboard">Leaderboard</NavLink>
          <NavLink href="/stats">Stats</NavLink>
        </nav>
        <nav aria-label="Secondary" className="mt-8 flex flex-col gap-1">
          <NavLink href="/appearance">Appearance</NavLink>
          <NavLink href="/rules">Rules</NavLink>
          <NavLink href="/settings">Settings</NavLink>
        </nav>
        {participant !== null ? (
          <p className="text-small mt-auto pt-10">
            Signed in as <strong>{participant.alias}</strong>
          </p>
        ) : (
          <p className="text-caption text-muted mt-auto pt-10">
            <Link href="/enter" className="text-accent-text font-semibold">
              Enter the league
            </Link>{" "}
            to compete under an anonymous alias.
          </p>
        )}
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="shell-topbar">
          <Wordmark />
          <span className="flex items-center gap-4">
            {participant !== null ? (
              <span className="text-small font-semibold">{participant.alias}</span>
            ) : (
              <Link href="/enter" className="text-accent-text text-small font-semibold no-underline">
                Enter
              </Link>
            )}
            <Link href="/rules" className="text-accent-text text-small font-semibold no-underline">
              Rules
            </Link>
          </span>
        </header>

        <ThemePreviewBar />

        <main id="main-content" className="mx-auto w-full max-w-6xl flex-1 px-5 py-8 sm:px-8 sm:py-10">
          {children}
        </main>

        <nav className="shell-bottomnav" aria-label="Primary">
          <NavLink href="/" exact>
            Focus
          </NavLink>
          <NavLink href="/leaderboard">Leaderboard</NavLink>
          <NavLink href="/stats">Stats</NavLink>
          <NavLink href="/appearance">Appearance</NavLink>
        </nav>
      </div>
    </div>
  );
}
