"use client";

import { resolveTheme } from "../domain/theme";
import { useTheme } from "./ThemeProvider";

/**
 * Sticky preview bar (DESIGN §10.1): while previewing, Apply persists and
 * Cancel restores the applied theme. The polite live region is always
 * mounted so applied/preview announcements are not missed.
 */
export function ThemePreviewBar() {
  const { isPreviewing, previewTheme, announcement, applyPreview, cancelPreview } = useTheme();

  const liveText = isPreviewing && previewTheme !== null
    ? `Previewing ${resolveTheme(previewTheme).name}. Not applied.`
    : announcement;

  return (
    <>
      <p className="visually-hidden" role="status" aria-live="polite">
        {liveText}
      </p>
      {isPreviewing && previewTheme !== null ? (
        <div className="preview-bar">
          <div className="flex flex-wrap items-center gap-3">
            <p className="font-semibold">Previewing {resolveTheme(previewTheme).name}. Not applied.</p>
            <span className="ms-auto flex gap-2">
              <button type="button" className="btn btn-primary" onClick={applyPreview}>
                Apply theme
              </button>
              <button type="button" className="btn btn-secondary" onClick={cancelPreview}>
                Cancel
              </button>
            </span>
          </div>
        </div>
      ) : null}
    </>
  );
}
