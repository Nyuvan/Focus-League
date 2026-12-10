"use client";

/**
 * Theme picker — promoted treatment: "Live miniature" (see DESIGN §7.7).
 * Each radio card carries a miniature of the real interface (timer
 * numerals, a primary button, a leaderboard row, a category chip) scoped
 * with data-theme, so the choice is judged on the actual components.
 * Selecting a card previews globally without persisting; Apply in the
 * sticky bar persists. Leaving this screen cancels the preview.
 */

import { useEffect } from "react";
import { listThemes, resolveTheme, type AppearanceMode, type ThemeSummary } from "../domain/theme";
import { useTheme } from "./ThemeProvider";

function CheckIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className="shrink-0"
    >
      <path
        d="M3 8.5 6.5 12 13 4"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function ThemeMiniature({ theme, mode }: { theme: ThemeSummary; mode: AppearanceMode }) {
  return (
    <div
      data-theme={theme.id}
      data-mode={mode}
      aria-hidden="true"
      className="bg-canvas text-ink rounded-md border border-rule p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="timer-numeral" style={{ minWidth: 0, fontSize: "1.75rem" }}>
          24:10
        </span>
        <span className="chip">
          <span
            className="inline-block size-2 rounded-full"
            style={{ background: "var(--color-cat-cp)" }}
          />
          Competitive programming
        </span>
      </div>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3 border-t border-rule pt-3">
        <span className="btn btn-primary" style={{ minHeight: 36 }}>
          End session
        </span>
        <span className="numeric text-ink-2">1&nbsp;&nbsp;Quiet-Otter-4821&nbsp;&nbsp;300</span>
      </div>
    </div>
  );
}

export function ThemePicker() {
  const { appliedTheme, previewTheme, effectiveTheme, appearanceMode, setAppearanceMode, previewThemeById, cancelPreview, restoreDefaultTheme } =
    useTheme();

  // Navigating away while previewing cancels the preview (DESIGN §10.1).
  useEffect(() => {
    return () => {
      cancelPreview();
    };
  }, [cancelPreview]);

  return (
    <div>
      <fieldset className="mb-8">
        <legend className="field-label">Color appearance</legend>
        <p className="text-small text-muted mt-1">Choose light or dark across all five themes.</p>
        <div className="mt-3 inline-flex rounded-md border border-rule p-1" role="group" aria-label="Color appearance">
          {(["light", "dark"] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              className={`btn min-w-24 ${appearanceMode === mode ? "btn-primary" : "btn-ghost"}`}
              aria-pressed={appearanceMode === mode}
              onClick={() => setAppearanceMode(mode)}
            >
              {mode === "light" ? "Light" : "Dark"}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend className="visually-hidden">Theme</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          {listThemes().map((theme) => {
            const isApplied = theme.id === appliedTheme;
            const isPreviewed = theme.id === previewTheme && !isApplied;
            return (
              <label key={theme.id} className="block min-w-0 cursor-pointer">
                <input
                  type="radio"
                  name="theme"
                  value={theme.id}
                  className="theme-card-input visually-hidden"
                  checked={effectiveTheme === theme.id}
                  onChange={() => previewThemeById(theme.id)}
                />
                <span className="theme-card-body card block">
                  <span className="flex flex-wrap items-start justify-between gap-2">
                    <span data-theme={theme.id} className="type-h3 font-display">
                      {theme.name}{theme.id === "ukiyo" && <> <span lang="ja">浮世</span></>}
                    </span>
                    {isApplied ? (
                      <span className="text-success flex items-center gap-1 font-semibold">
                        <CheckIcon />
                        Current
                      </span>
                    ) : isPreviewed ? (
                      <span className="text-accent-text font-semibold">Previewing</span>
                    ) : (
                      <span className="text-caption text-muted font-semibold">
                        Light + dark
                      </span>
                    )}
                  </span>
                  <span className="text-small text-muted mt-1 block">{theme.description}</span>
                  <span className="mt-4 block">
                    <ThemeMiniature theme={theme} mode={appearanceMode} />
                  </span>
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button type="button" className="btn btn-secondary" onClick={restoreDefaultTheme}>
          Restore default appearance
        </button>
        <p className="text-small text-muted">
          Previewing a theme changes the whole app without saving. Apply it in the bar above to keep{" "}
          {resolveTheme(effectiveTheme).name}. Color appearance saves immediately.
        </p>
      </div>
    </div>
  );
}
