import type { Metadata, Viewport } from "next";
import { cookies } from "next/headers";
import type { ReactNode } from "react";
import {
  APPEARANCE_MODE_STORAGE_KEY,
  ThemeProvider,
  resolveAppearanceMode,
  resolveThemeId,
  THEME_STORAGE_KEY,
} from "@/modules/theming";
import { fontVariables } from "./fonts";
import "@/styles/globals.css";

export const metadata: Metadata = {
  title: { default: "Focus League", template: "%s | Focus League" },
  description: "Turn honest, goal-directed focus sessions into a fair anonymous sport.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

/* Pre-paint theme script (ARCHITECTURE §6.4): static allowlist, no user
   data, cannot throw. Runs before following content paints. */
const THEME_INIT_SCRIPT = `(function(){var t="minimal",m=null;try{var c=document.cookie.match(/(?:^|; )${THEME_STORAGE_KEY}=([^;]*)/);t=c?decodeURIComponent(c[1]):null;if(!t){try{t=window.localStorage.getItem("${THEME_STORAGE_KEY}")}catch(e){}}var themes=["nexus","sketchbook","forest","ukiyo","minimal","afterschool"];if(themes.indexOf(t)===-1)t="minimal";var d=document.cookie.match(/(?:^|; )${APPEARANCE_MODE_STORAGE_KEY}=([^;]*)/);m=d?decodeURIComponent(d[1]):null;if(!m){try{m=window.localStorage.getItem("${APPEARANCE_MODE_STORAGE_KEY}")}catch(e){}}if(m!=="light"&&m!=="dark")m=t==="nexus"?"dark":"light"}catch(e){t="minimal";m="light"}document.documentElement.dataset.theme=t;document.documentElement.dataset.mode=m})();`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const cookieStore = await cookies();
  const initialTheme = resolveThemeId(cookieStore.get(THEME_STORAGE_KEY)?.value);
  const initialMode = resolveAppearanceMode(cookieStore.get(APPEARANCE_MODE_STORAGE_KEY)?.value, initialTheme);

  return (
    <html lang="en" data-theme={initialTheme} data-mode={initialMode} suppressHydrationWarning className={fontVariables}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <ThemeProvider initialTheme={initialTheme} initialMode={initialMode}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
