import { describe, expect, it } from "vitest";
import { isThemeId, listThemes, resolveTheme, resolveThemeId } from "@/modules/theming/domain/theme";

describe("theme registry", () => {
  it("includes AFTERSCHOOL.EXE as the sixth theme", () => {
    expect(listThemes()).toHaveLength(6);
    expect(listThemes().map((theme) => theme.id)).toContain("afterschool");
    expect(resolveTheme("afterschool").name).toBe("AFTERSCHOOL.EXE");
    expect(resolveTheme("afterschool").defaultMode).toBe("light");
  });

  it("resolves the new id and falls back for unknown ids", () => {
    expect(isThemeId("afterschool")).toBe(true);
    expect(resolveThemeId("afterschool")).toBe("afterschool");
    expect(resolveThemeId("not-a-theme")).toBe("minimal");
  });
});
