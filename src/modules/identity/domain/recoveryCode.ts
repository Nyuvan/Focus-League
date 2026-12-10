/**
 * Recovery credential format (DOMAIN §3.3, P-026 as approved):
 * `FL1-` + 24 Crockford Base32 characters + 1 checksum character,
 * displayed in five groups of five. The checksum character is the sum
 * (mod 32) of the 24 payload values, so typos fail before any lookup.
 * Effective entropy is 120 bits.
 */

export const RECOVERY_CODE_PREFIX = "FL1";
export const RECOVERY_CODE_PAYLOAD_LENGTH = 24;
export const RECOVERY_CODE_LENGTH = 25;

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

export type RandomInt = (maxExclusive: number) => number;

export function checksumCharacter(payload: string): string {
  let sum = 0;
  for (const character of payload) {
    const value = CROCKFORD.indexOf(character);
    if (value === -1) {
      return "";
    }
    sum += value;
  }
  return CROCKFORD[sum % 32] ?? "";
}

export function formatRecoveryCode(raw: string): string {
  const groups: string[] = [];
  for (let index = 0; index < raw.length; index += 5) {
    groups.push(raw.slice(index, index + 5));
  }
  return `${RECOVERY_CODE_PREFIX}-${groups.join("-")}`;
}

export function generateRecoveryCode(randomInt: RandomInt): string {
  let payload = "";
  for (let index = 0; index < RECOVERY_CODE_PAYLOAD_LENGTH; index += 1) {
    payload += CROCKFORD[randomInt(32)] ?? "0";
  }
  return formatRecoveryCode(`${payload}${checksumCharacter(payload)}`);
}

/**
 * Normalise user input: uppercase, strip spaces/hyphens, accept the FL1
 * prefix with or without separators, map Crockford-confusable I/L to 1
 * and O to 0. Returns the 25-character normalised code, or null when the
 * shape or checksum is invalid. Pure; performs no lookup.
 */
export function normaliseRecoveryCode(input: string): string | null {
  const stripped = input.trim().toUpperCase().replace(/[\s-]/g, "");

  const withoutPrefix = stripped.startsWith(RECOVERY_CODE_PREFIX)
    ? stripped.slice(RECOVERY_CODE_PREFIX.length)
    : stripped;

  const body = withoutPrefix.replace(/I/g, "1").replace(/O/g, "0").replace(/L/g, "1");

  if (body.length !== RECOVERY_CODE_LENGTH) {
    return null;
  }
  for (const character of body) {
    if (!CROCKFORD.includes(character)) {
      return null;
    }
  }
  const payload = body.slice(0, RECOVERY_CODE_PAYLOAD_LENGTH);
  const check = body.charAt(RECOVERY_CODE_PAYLOAD_LENGTH);
  if (checksumCharacter(payload) !== check) {
    return null;
  }
  return body;
}

export function isValidRecoveryCode(input: string): boolean {
  return normaliseRecoveryCode(input) !== null;
}
