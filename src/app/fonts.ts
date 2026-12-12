import {
  DM_Mono,
  Hanken_Grotesk,
  IBM_Plex_Mono,
  IBM_Plex_Sans,
  JetBrains_Mono,
  Karla,
  Newsreader,
  Shantell_Sans,
  Shippori_Mincho,
  Silkscreen,
  Tektur,
  VT323,
} from "next/font/google";

/* Self-hosted via next/font (no runtime font requests). Variables are
   consumed by the per-theme --font-* tokens in src/styles/themes/*.css. */

export const tektur = Tektur({
  subsets: ["latin"],
  weight: ["500", "600"],
  variable: "--font-tektur",
  display: "swap",
  preload: false,
});

export const hankenGrotesk = Hanken_Grotesk({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-hanken",
  display: "swap",
});

export const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-jetbrains",
  display: "swap",
});

export const shantellSans = Shantell_Sans({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-shantell",
  display: "swap",
  preload: false,
});

export const karla = Karla({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-karla",
  display: "swap",
  preload: false,
});

export const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
  display: "swap",
  preload: false,
});

export const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-newsreader",
  display: "swap",
});

export const ibmPlexMono = IBM_Plex_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-ibm-plex-mono",
  display: "swap",
  preload: false,
});

export const ibmPlexSans = IBM_Plex_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-ibm-plex-sans",
  display: "swap",
  preload: false,
});

export const shipporiMincho = Shippori_Mincho({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-shippori",
  display: "swap",
  preload: false,
});

export const silkscreen = Silkscreen({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-silk",
  display: "swap",
  preload: false,
});

export const vt323 = VT323({
  subsets: ["latin"],
  weight: ["400"],
  variable: "--font-vt323",
  display: "swap",
  preload: false,
});

export const fontVariables = [
  tektur.variable,
  hankenGrotesk.variable,
  jetbrainsMono.variable,
  shantellSans.variable,
  karla.variable,
  dmMono.variable,
  newsreader.variable,
  ibmPlexMono.variable,
  ibmPlexSans.variable,
  shipporiMincho.variable,
  silkscreen.variable,
  vt323.variable,
].join(" ");
