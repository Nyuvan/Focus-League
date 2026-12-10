import { describe, expect, it } from "vitest";
import {
  aliasKey,
  generateAlias,
  validateAlias,
} from "@/modules/identity/domain/alias";
import {
  isValidRecoveryCode,
  normaliseRecoveryCode,
  generateRecoveryCode,
} from "@/modules/identity/domain/recoveryCode";
import {
  isReservationRedeemable,
  isSuspendedDeletionBlocked,
} from "@/modules/identity/domain/participant";
import {
  computeCodeLookup,
  hashRecoveryCode,
  verifyRecoveryCode,
  DUMMY_HASH_HEX,
  DUMMY_SALT_HEX,
} from "@/modules/identity/infrastructure/crypto";

function cycle(values: number[]): (maxExclusive: number) => number {
  let index = 0;
  return (maxExclusive) => {
    const value = values[index % values.length] ?? 0;
    index += 1;
    return value % maxExclusive;
  };
}

describe("generated alias", () => {
  it("matches Adjective-Noun-NNNN and stays within 12-24 chars", () => {
    const alias = generateAlias(cycle([3, 7, 1234]));
    expect(alias).toMatch(/^[A-Z][a-z]+-[A-Z][a-z]+-\d{4}$/);
    expect(alias.length).toBeGreaterThanOrEqual(12);
    expect(alias.length).toBeLessThanOrEqual(24);
    expect(validateAlias(alias)).toBe(true);
  });

  it("rejects reserved and malformed aliases", () => {
    expect(validateAlias("admin")).toBe(false);
    expect(validateAlias("FocusLeague")).toBe(false);
    expect(validateAlias("ab")).toBe(false);
    expect(validateAlias("has space")).toBe(false);
    expect(validateAlias("emoji-test-1234")).toBe(true);
  });

  it("keys case-insensitively", () => {
    expect(aliasKey("Quiet-Otter-4821")).toBe("quiet-otter-4821");
  });
});

describe("recovery code", () => {
  it("generates FL1- grouped codes that validate", () => {
    const code = generateRecoveryCode(cycle([1, 5, 9, 13, 21, 30]));
    expect(code).toMatch(/^FL1-[0-9A-HJKMNP-TV-Z]{5}(-[0-9A-HJKMNP-TV-Z]{5}){4}$/);
    expect(isValidRecoveryCode(code)).toBe(true);
  });

  it("normalises separators, case, and confusable characters", () => {
    const code = generateRecoveryCode(cycle([1, 0, 10, 18, 27]));
    const normalised = normaliseRecoveryCode(code.toLowerCase().replace(/-/g, " "));
    // Rebuild a confusable variant: replace 1 with I and 0 with O in the body.
    const body = (normalised ?? "").replace(/1/g, "I").replace(/0/g, "O");
    expect(normaliseRecoveryCode(`fl1-${body}`)).toBe(normalised);
    expect(normalised).not.toBeNull();
  });

  it("rejects bad checksum, wrong length, and invalid characters", () => {
    const code = generateRecoveryCode(cycle([2, 4, 6, 8, 10]));
    const body = code.replace(/FL1-/g, "").replace(/-/g, "");
    const tampered = `${body.slice(0, -1)}${body.endsWith("0") ? "1" : "0"}`;
    expect(isValidRecoveryCode(`FL1-${tampered}`)).toBe(false);
    expect(isValidRecoveryCode("FL1-ABC")).toBe(false);
    expect(isValidRecoveryCode("FL1-!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!")).toBe(false);
    expect(normaliseRecoveryCode("")).toBeNull();
  });
});

describe("recovery credential hashing", () => {
  it("verifies the correct code and rejects a wrong one", async () => {
    const code = normaliseRecoveryCode(generateRecoveryCode(cycle([7, 11, 19, 23])));
    expect(code).not.toBeNull();
    if (code === null) {
      return;
    }
    const { secretHashHex, saltHex } = await hashRecoveryCode(code);
    expect(secretHashHex).toHaveLength(64);
    expect(saltHex).toHaveLength(32);
    await expect(verifyRecoveryCode(code, saltHex, secretHashHex)).resolves.toBe(true);
    const wrong = `${code.slice(0, -1)}${code.endsWith("0") ? "1" : "0"}`;
    await expect(verifyRecoveryCode(wrong, saltHex, secretHashHex)).resolves.toBe(false);
  });

  it("lookup depends on the pepper and is not the code", async () => {
    const code = normaliseRecoveryCode(generateRecoveryCode(cycle([3, 13, 23]))) ?? "";
    const one = computeCodeLookup("pepper-one-at-least-32-characters-long", code);
    const two = computeCodeLookup("pepper-two-at-least-32-characters-long", code);
    expect(one).toHaveLength(64);
    expect(one).not.toBe(two);
    expect(one).not.toContain(code);
  });

  it("dummy material verifies nothing", async () => {
    await expect(
      verifyRecoveryCode("0000000000000000000000000", DUMMY_SALT_HEX, DUMMY_HASH_HEX),
    ).resolves.toBe(false);
  });
});

describe("lifecycle guards", () => {
  it("reservation is redeemable only while pending and unexpired", () => {
    const now = new Date("2026-12-10T12:00:00.000Z");
    expect(isReservationRedeemable("pending", "2026-12-10T12:05:00.000Z", now)).toBe(true);
    expect(isReservationRedeemable("pending", "2026-12-10T11:59:00.000Z", now)).toBe(false);
    expect(isReservationRedeemable("consumed", "2026-12-10T12:05:00.000Z", now)).toBe(false);
    expect(isReservationRedeemable("cancelled", "2026-12-10T12:05:00.000Z", now)).toBe(false);
  });

  it("suspended deletion is blocked for at most 30 days", () => {
    const suspendedAt = "2026-12-01T00:00:00.000Z";
    expect(isSuspendedDeletionBlocked("suspended", suspendedAt, new Date("2026-12-20T00:00:00.000Z"))).toBe(true);
    expect(isSuspendedDeletionBlocked("suspended", suspendedAt, new Date("2027-01-05T00:00:00.000Z"))).toBe(false);
    expect(isSuspendedDeletionBlocked("active", suspendedAt, new Date("2026-12-20T00:00:00.000Z"))).toBe(false);
    expect(isSuspendedDeletionBlocked("suspended", null, new Date("2026-12-20T00:00:00.000Z"))).toBe(true);
  });
});
