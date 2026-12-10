import type { Metadata } from "next";
import { ThemePicker } from "@/modules/theming";

export const metadata: Metadata = { title: "Appearance" };

export default function AppearancePage() {
  return (
    <div>
      <h1 className="type-h1">Appearance</h1>
      <p className="text-muted reading mt-3">
        Choose light or dark, then pick a visual style. Each of the five themes works in both appearances.
        Theme previews apply across the app; use Apply to keep one on this device.
      </p>

      <div className="mt-8">
        <ThemePicker />
      </div>
    </div>
  );
}
