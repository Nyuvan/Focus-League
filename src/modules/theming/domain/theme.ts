export const THEME_IDS = ["nexus", "sketchbook", "forest", "ukiyo", "minimal", "afterschool"] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export const DEFAULT_THEME_ID: ThemeId = "minimal";

/** Cookie and localStorage key for the local theme preference. */
export const THEME_STORAGE_KEY = "focusleague-theme";
export const APPEARANCE_MODE_STORAGE_KEY = "focusleague-color-mode";
export type AppearanceMode = "light" | "dark";
export const DEFAULT_APPEARANCE_MODE: AppearanceMode = "light";

export type ThemeSummary = {
  id: ThemeId;
  name: string;
  description: string;
  defaultMode: AppearanceMode;
};

export const THEMES: readonly ThemeSummary[] = [
  {
    id: "nexus",
    name: "NEXUS",
    description: "Technical flight deck. Precise cyan signal on deep blue or cool paper.",
    defaultMode: "dark",
  },
  {
    id: "sketchbook",
    name: "SKETCHBOOK",
    description: "A working notebook. Warm paper, dark ink, tomato-red accents.",
    defaultMode: "light",
  },
  {
    id: "forest",
    name: "FOREST",
    description: "A calm field journal. Ivory paper, deep forest ink, moss accents.",
    defaultMode: "light",
  },
  {
    id: "ukiyo",
    name: "UKIYO",
    description: "A woodblock-print study. Washi paper, indigo, generous stillness.",
    defaultMode: "light",
  },
  {
    id: "minimal",
    name: "MINIMAL",
    description: "An editorial performance journal. Off-white paper, one signal red.",
    defaultMode: "light",
  },
  {
    id: "afterschool",
    name: "AFTERSCHOOL.EXE",
    description: "A nostalgic desktop after class. Lavender windows, beveled buttons, pixel type.",
    defaultMode: "light",
  },
] as const;

export function isThemeId(value: string | null | undefined): value is ThemeId {
  return value !== null && value !== undefined && (THEME_IDS as readonly string[]).includes(value);
}

/** Invalid or missing IDs fall back to the default. Pure; no I/O. */
export function resolveThemeId(value: string | null | undefined): ThemeId {
  return isThemeId(value) ? value : DEFAULT_THEME_ID;
}

export function resolveTheme(value: string | null | undefined): ThemeSummary {
  const id = resolveThemeId(value);
  const theme = THEMES.find((candidate) => candidate.id === id);
  return theme ?? THEMES[THEMES.length - 1] ?? (THEMES[0] as ThemeSummary);
}

export function isAppearanceMode(value: string | null | undefined): value is AppearanceMode {
  return value === "light" || value === "dark";
}

export function resolveAppearanceMode(value: string | null | undefined, themeId?: string | null): AppearanceMode {
  return isAppearanceMode(value) ? value : resolveTheme(themeId).defaultMode ?? DEFAULT_APPEARANCE_MODE;
}

export function listThemes(): readonly ThemeSummary[] {
  return THEMES;
}
