import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

// Identity pages: never indexed (AGENTS.md §3).
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="bg-canvas text-ink flex min-h-dvh flex-col">
      <a href="#main-content" className="skip-link">
        Skip to content
      </a>
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-5 py-5 sm:px-8">
        <Link
          href="/"
          className="font-display text-ink text-xl font-semibold tracking-tight no-underline"
          aria-label="Focus League home"
        >
          Focus League
        </Link>
        <nav aria-label="Identity" className="flex gap-4">
          <Link href="/enter" className="text-accent-text text-small font-semibold no-underline">
            Enter
          </Link>
        </nav>
      </header>
      <main id="main-content" className="mx-auto w-full max-w-2xl flex-1 px-5 pb-16 pt-6 sm:px-8">
        {children}
      </main>
    </div>
  );
}
