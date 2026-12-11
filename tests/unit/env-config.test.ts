import { describe, expect, it } from "vitest";
import { missingSupabaseConfigNames } from "@/lib/env";

describe("missingSupabaseConfigNames", () => {
  it("lists every unset variable by name", () => {
    expect(missingSupabaseConfigNames({})).toEqual([
      "NEXT_PUBLIC_SUPABASE_URL",
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
      "SUPABASE_SECRET_KEY",
    ]);
  });

  it("returns empty when all three are set", () => {
    expect(
      missingSupabaseConfigNames({
        NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable",
        SUPABASE_SECRET_KEY: "secret",
      }),
    ).toEqual([]);
  });

  it("treats blank values as missing", () => {
    expect(
      missingSupabaseConfigNames({
        NEXT_PUBLIC_SUPABASE_URL: " ",
        NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "publishable",
        SUPABASE_SECRET_KEY: "secret",
      }),
    ).toEqual(["NEXT_PUBLIC_SUPABASE_URL"]);
  });
});
