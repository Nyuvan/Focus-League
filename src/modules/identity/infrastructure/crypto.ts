import "server-only";

import {
  createHash,
  createHmac,
  randomBytes,
  randomInt as cryptoRandomInt,
  scrypt as scryptCallback,
  timingSafeEqual,
} from "node:crypto";
import { promisify } from "node:util";

type ScryptAsync = (
  password: string | Buffer,
  salt: Buffer,
  keylen: number,
  options: { N: number; r: number; p: number; maxmem: number },
) => Promise<Buffer>;

const scryptAsync = promisify(scryptCallback) as unknown as ScryptAsync;

/** Documented parameters (SECURITY §7.2): N=2^15, r=8, p=1, 32-byte output. */
const SCRYPT_OPTIONS = { N: 2 ** 15, r: 8, p: 1, maxmem: 128 * 1024 * 1024 } as const;
const KEY_LENGTH = 32;
const SALT_LENGTH = 16;

/** Fixed dummy material so a lookup miss costs the same scrypt work. */
export const DUMMY_SALT_HEX = "9f3ac1e27b4d4a58b6c0d2e41f738a15";
export const DUMMY_HASH_HEX =
  "5d2a8f1c4e607b3a9d5f28c14e6b0937a4d8f2c56e1b094a7d3c8f5e2091b4a73d";

export function secureRandomInt(maxExclusive: number): number {
  return cryptoRandomInt(maxExclusive);
}

export async function hashRecoveryCode(
  normalisedCode: string,
): Promise<{ secretHashHex: string; saltHex: string }> {
  const salt = randomBytes(SALT_LENGTH);
  const derived = (await scryptAsync(
    normalisedCode,
    salt,
    KEY_LENGTH,
    SCRYPT_OPTIONS,
  )) as Buffer;
  return { secretHashHex: derived.toString("hex"), saltHex: salt.toString("hex") };
}

export async function verifyRecoveryCode(
  normalisedCode: string,
  saltHex: string,
  expectedHashHex: string,
): Promise<boolean> {
  const derived = (await scryptAsync(
    normalisedCode,
    Buffer.from(saltHex, "hex"),
    KEY_LENGTH,
    SCRYPT_OPTIONS,
  )) as Buffer;
  const expected = Buffer.from(expectedHashHex, "hex");
  if (derived.length !== expected.length) {
    return false;
  }
  return timingSafeEqual(derived, expected);
}

/** code_lookup = HMAC-SHA-256(pepper, normalised_code), hex-encoded. */
export function computeCodeLookup(pepper: string, normalisedCode: string): string {
  return createHmac("sha256", pepper).update(normalisedCode, "utf8").digest("hex");
}

export function sha256Hex(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function newReservationToken(): { nonce: string; tokenHashHex: string } {
  const nonce = randomBytes(32).toString("hex");
  return { nonce, tokenHashHex: sha256Hex(nonce) };
}

/**
 * Rate-limit bucket key: HMAC of subject + action + window. Raw IPs are
 * never stored (AGENTS.md §4.9); the caller passes the subject only to
 * hash it here.
 */
export function hashRateLimitKey(
  pepper: string,
  subject: string,
  action: string,
  windowStartIso: string,
): string {
  return createHmac("sha256", pepper)
    .update(`${action}:${windowStartIso}:${subject}`, "utf8")
    .digest("hex");
}

export function toByteaParam(hex: string): string {
  return `\\x${hex}`;
}

export function fromBytea(value: unknown): string {
  if (typeof value === "string") {
    return value.startsWith("\\x") ? value.slice(2).toLowerCase() : value.toLowerCase();
  }
  if (Array.isArray(value)) {
    return value.map((byte) => Number(byte).toString(16).padStart(2, "0")).join("");
  }
  return "";
}
