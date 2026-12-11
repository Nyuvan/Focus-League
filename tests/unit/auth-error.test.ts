import { describe, expect, it } from "vitest";
import { isTransientAuthError } from "@/lib/supabase/authError";

describe("isTransientAuthError", () => {
  it("treats network and 5xx failures as unreachable", () => {
    expect(isTransientAuthError({ name: "AuthRetryableFetchError" })).toBe(true);
    expect(isTransientAuthError({ status: 0 })).toBe(true);
    expect(isTransientAuthError({ status: 503 })).toBe(true);
  });

  it("keeps missing or rejected sessions signed-out", () => {
    expect(isTransientAuthError({ name: "AuthSessionMissingError", status: 400 })).toBe(false);
    expect(isTransientAuthError({ name: "AuthApiError", status: 401 })).toBe(false);
    expect(isTransientAuthError({ status: 429 })).toBe(false);
  });
});
