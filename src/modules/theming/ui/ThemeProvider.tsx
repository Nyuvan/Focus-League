"use client";

/**
 * Theming module interface (ARCHITECTURE §4, §10): callers learn five
 * operations — applied theme, preview, apply, cancel, restore — and nothing
 * about cookies, localStorage, or dataset wiring. Persistence stays behind
 * this seam; a Participant-record adapter can replace the local adapter
 * later without changing callers.
 */

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  APPEARANCE_MODE_STORAGE_KEY,
  DEFAULT_THEME_ID,
  DEFAULT_APPEARANCE_MODE,
  THEME_STORAGE_KEY,
  isAppearanceMode,
  resolveTheme,
  resolveThemeId,
  type AppearanceMode,
  type ThemeId,
} from "../domain/theme";

const THEME_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 365;

export type ThemeContextValue = {
  appliedTheme: ThemeId;
  previewTheme: ThemeId | null;
  effectiveTheme: ThemeId;
  appearanceMode: AppearanceMode;
  isPreviewing: boolean;
  announcement: string;
  previewThemeById: (id: ThemeId) => void;
  applyPreview: () => void;
  cancelPreview: () => void;
  restoreDefaultTheme: () => void;
  setAppearanceMode: (mode: AppearanceMode) => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function setDocumentTheme(id: ThemeId): void {
  document.documentElement.dataset.theme = id;
}

function setDocumentMode(mode: AppearanceMode): void {
  document.documentElement.dataset.mode = mode;
}

function persistThemePreference(id: ThemeId): void {
  try {
    document.cookie = `${THEME_STORAGE_KEY}=${id}; path=/; max-age=${THEME_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
  } catch {
    // Cookie may be unavailable; localStorage below is the fallback.
  }
  try {
    window.localStorage.setItem(THEME_STORAGE_KEY, id);
  } catch {
    // Storage may be unavailable (private mode); the cookie still applies.
  }
}

function persistAppearanceMode(mode: AppearanceMode): void {
  try {
    document.cookie = `${APPEARANCE_MODE_STORAGE_KEY}=${mode}; path=/; max-age=${THEME_COOKIE_MAX_AGE_SECONDS}; SameSite=Lax`;
  } catch {
    // Cookie may be unavailable; localStorage below is the fallback.
  }
  try {
    window.localStorage.setItem(APPEARANCE_MODE_STORAGE_KEY, mode);
  } catch {
    // Storage may be unavailable; the cookie still applies.
  }
}

export function ThemeProvider({
  initialTheme,
  initialMode,
  children,
}: {
  initialTheme: ThemeId;
  initialMode: AppearanceMode;
  children: ReactNode;
}) {
  const [appliedTheme, setAppliedTheme] = useState<ThemeId>(initialTheme);
  const [appearanceMode, setAppearanceModeState] = useState<AppearanceMode>(initialMode);
  const [previewTheme, setPreviewTheme] = useState<ThemeId | null>(null);
  const [announcement, setAnnouncement] = useState("");
  const hasMounted = useRef(false);

  const effectiveTheme = previewTheme ?? appliedTheme;

  useEffect(() => {
    if (!hasMounted.current) {
      hasMounted.current = true;
      // Adopt a newer local preference only if it is valid; the server
      // cookie already rendered the correct theme for first paint.
      try {
        const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
        if (stored !== null && stored !== initialTheme) {
          const resolved = resolveThemeId(stored);
          if (resolved === stored) {
            setAppliedTheme(resolved);
            return;
          }
        }
      } catch {
        // Ignore unavailable storage.
      }
      return;
    }
    setDocumentTheme(effectiveTheme);
  }, [effectiveTheme, initialTheme]);

  useEffect(() => {
    let mode = appearanceMode;
    try {
      const hasModeCookie = document.cookie.split("; ").some((item) => item.startsWith(`${APPEARANCE_MODE_STORAGE_KEY}=`));
      if (!hasModeCookie) {
        const stored = window.localStorage.getItem(APPEARANCE_MODE_STORAGE_KEY);
        if (isAppearanceMode(stored)) mode = stored;
      }
    } catch {
      // Use the server-rendered preference if storage is unavailable.
    }
    if (mode !== appearanceMode) setAppearanceModeState(mode);
    setDocumentMode(mode);
  }, [appearanceMode]);

  const previewThemeById = useCallback((id: ThemeId) => {
    setPreviewTheme(resolveThemeId(id));
  }, []);

  const applyPreview = useCallback(() => {
    setPreviewTheme((current) => {
      if (current !== null) {
        persistThemePreference(current);
        setAppliedTheme(current);
        setAnnouncement(`${resolveTheme(current).name} applied.`);
      }
      return null;
    });
  }, []);

  const cancelPreview = useCallback(() => {
    setPreviewTheme((current) => {
      if (current !== null) {
        setDocumentTheme(appliedTheme);
      }
      return null;
    });
  }, [appliedTheme]);

  const restoreDefaultTheme = useCallback(() => {
    persistThemePreference(DEFAULT_THEME_ID);
    setAppliedTheme(DEFAULT_THEME_ID);
    setPreviewTheme(null);
    setAppearanceModeState(DEFAULT_APPEARANCE_MODE);
    persistAppearanceMode(DEFAULT_APPEARANCE_MODE);
    setAnnouncement(`${resolveTheme(DEFAULT_THEME_ID).name} in light appearance applied.`);
    setDocumentTheme(DEFAULT_THEME_ID);
    setDocumentMode(DEFAULT_APPEARANCE_MODE);
  }, []);

  const setAppearanceMode = useCallback((mode: AppearanceMode) => {
    if (!isAppearanceMode(mode)) return;
    setAppearanceModeState(mode);
    persistAppearanceMode(mode);
    setDocumentMode(mode);
    setAnnouncement(`${mode === "dark" ? "Dark" : "Light"} appearance applied.`);
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      appliedTheme,
      previewTheme,
      effectiveTheme,
      appearanceMode,
      isPreviewing: previewTheme !== null && previewTheme !== appliedTheme,
      announcement,
      previewThemeById,
      applyPreview,
      cancelPreview,
      restoreDefaultTheme,
      setAppearanceMode,
    }),
    [
      appliedTheme,
      previewTheme,
      effectiveTheme,
      appearanceMode,
      announcement,
      previewThemeById,
      applyPreview,
      cancelPreview,
      restoreDefaultTheme,
      setAppearanceMode,
    ],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (context === null) {
    throw new Error("useTheme must be used within ThemeProvider.");
  }
  return context;
}
