import { describe, expect, it } from "vitest";
import {
  aggregateAwards,
  formatCreditedTime,
  periodEndDate,
  periodStartDate,
  rankRows,
} from "@/modules/leaderboard/domain/leaderboard";

describe("period boundaries (UTC)", () => {
  it("today starts at UTC midnight of the same day", () => {
    expect(periodStartDate("today", new Date("2026-12-11T23:30:00.000Z"))).toBe("2026-12-11");
  });

  it("week starts on Monday UTC, including Sunday and Monday edges", () => {
    // 2026-12-07 is a Monday; 2026-12-13 is the following Sunday.
    expect(periodStartDate("week", new Date("2026-12-07T00:00:00.000Z"))).toBe("2026-12-07");
    expect(periodStartDate("week", new Date("2026-12-11T12:00:00.000Z"))).toBe("2026-12-07");
    expect(periodStartDate("week", new Date("2026-12-13T23:59:00.000Z"))).toBe("2026-12-07");
  });

  it("week ends the Sunday after its Monday; all-time has no start", () => {
    expect(periodEndDate("week", new Date("2026-12-11T00:00:00.000Z"), "2026-12-07")).toBe("2026-12-13");
    expect(periodStartDate("all", new Date("2026-12-11T00:00:00.000Z"))).toBeNull();
  });
});

describe("rankRows", () => {
  it("shares ranks on ties and orders tied aliases alphabetically", () => {
    const ranked = rankRows([
      { participantId: "c", alias: "Calm-Otter-3", points: 90, minutes: 60 },
      { participantId: "b", alias: "Brave-Fox-2", points: 100, minutes: 120 },
      { participantId: "a", alias: "Agile-Heron-1", points: 100, minutes: 90 },
    ]);
    expect(ranked.map((r) => [r.rank, r.alias])).toEqual([
      [1, "Agile-Heron-1"],
      [1, "Brave-Fox-2"],
      [3, "Calm-Otter-3"],
    ]);
  });

  it("returns empty for no rows", () => {
    expect(rankRows([])).toEqual([]);
  });

  it("keeps credited minutes with each ranked row", () => {
    const ranked = rankRows([{ participantId: "a", alias: "Agile-Heron-1", points: 40, minutes: 30 }]);
    expect(ranked).toEqual([{ participantId: "a", alias: "Agile-Heron-1", points: 40, minutes: 30, rank: 1 }]);
  });
});

describe("aggregateAwards", () => {
  it("sums points and credited minutes from the same award rows", () => {
    const totals = aggregateAwards([
      { participantId: "a", points: 40, minutes: 30 },
      { participantId: "a", points: 50, minutes: 45 },
      { participantId: "b", points: 0, minutes: 180 },
    ]);
    expect(totals).toEqual([
      { participantId: "a", points: 90, minutes: 75 },
      { participantId: "b", points: 0, minutes: 180 },
    ]);
  });

  it("returns empty when no awards fall inside the period", () => {
    expect(aggregateAwards([])).toEqual([]);
  });

  it("displayed points and time match the underlying credited records", () => {
    const awards = [
      { participantId: "zulu", points: 40, minutes: 30 },
      { participantId: "zulu", points: 80, minutes: 60 },
      { participantId: "alpha", points: 70, minutes: 60 },
    ];
    const aliases = new Map([
      ["zulu", "Zulu-Local-1"],
      ["alpha", "Alpha-Local-2"],
    ]);
    const ranked = rankRows(
      aggregateAwards(awards).map((total) => ({ ...total, alias: aliases.get(total.participantId) ?? "" })),
    );
    expect(ranked).toEqual([
      { participantId: "zulu", alias: "Zulu-Local-1", points: 120, minutes: 90, rank: 1 },
      { participantId: "alpha", alias: "Alpha-Local-2", points: 70, minutes: 60, rank: 2 },
    ]);
  });
});

describe("formatCreditedTime", () => {
  it("formats hours and minutes readably", () => {
    expect(formatCreditedTime(0)).toBe("0m");
    expect(formatCreditedTime(30)).toBe("30m");
    expect(formatCreditedTime(60)).toBe("1h");
    expect(formatCreditedTime(90)).toBe("1h 30m");
    expect(formatCreditedTime(2550)).toBe("42h 30m");
  });
});
