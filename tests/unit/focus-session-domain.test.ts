import { describe, expect, it } from "vitest";
import { formatElapsed } from "@/modules/focusSessions/domain/session";

describe("focus session timer display", () => {
  it("formats whole seconds without drift across minute and hour boundaries", () => {
    expect(formatElapsed(0)).toBe("00:00:00");
    expect(formatElapsed(59)).toBe("00:00:59");
    expect(formatElapsed(60)).toBe("00:01:00");
    expect(formatElapsed(3599)).toBe("00:59:59");
    expect(formatElapsed(3600)).toBe("01:00:00");
  });

  it("floors fractions and clamps negative display values to zero", () => {
    expect(formatElapsed(61.9)).toBe("00:01:01");
    expect(formatElapsed(-5)).toBe("00:00:00");
  });
});
