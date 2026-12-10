/**
 * Alias rules (DOMAIN §3.2, P-024 as approved by the product owner):
 * generated `Adjective-Noun-NNNN`, ASCII, case-insensitively unique,
 * 12–24 characters for generated aliases. Custom alias changes are not
 * part of this milestone.
 */

export const ALIAS_MIN_LENGTH = 3;
export const ALIAS_MAX_LENGTH = 32;
export const ALIAS_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{2,31}$/;

const RESERVED_ALIASES = new Set([
  "admin",
  "administrator",
  "moderator",
  "mod",
  "staff",
  "support",
  "system",
  "focusleague",
  "focus-league",
  "official",
  "helpdesk",
]);

const ADJECTIVES = [
  "Quiet", "Calm", "Bright", "Swift", "Gentle", "Bold", "Clever", "Patient", "Steady", "Curious",
  "Keen", "Lucid", "Mellow", "Nimble", "Plucky", "Serene", "Vivid", "Wry", "Zesty", "Amber",
  "Brave", "Composed", "Daring", "Eager", "Fair", "Grand", "Honest", "Ivy", "Jolly", "Kind",
  "Lively", "Modern", "Noble", "Olive", "Proud", "Quick", "Rustic", "Sincere", "Tidy", "Urban",
] as const;

const NOUNS = [
  "Otter", "Badger", "Falcon", "Heron", "Lynx", "Moth", "Owl", "Pine", "Quill", "Raven",
  "Sparrow", "Tern", "Ursa", "Vole", "Wren", "Yak", "Alder", "Beech", "Cedar", "Dune",
  "Elm", "Fern", "Grove", "Harbor", "Ibis", "Juniper", "Kestrel", "Larch", "Marsh", "North",
  "Orca", "Plover", "Quahog", "Reed", "Slate", "Thrush", "Umber", "Vale", "Willow", "Zephyr",
] as const;

export type RandomInt = (maxExclusive: number) => number;

export function isReservedAlias(alias: string): boolean {
  const key = alias.trim().toLowerCase();
  return RESERVED_ALIASES.has(key);
}

/** Format, length, and reserved-word checks shared by generation retries. */
export function validateAlias(alias: string): boolean {
  return (
    alias.length >= ALIAS_MIN_LENGTH &&
    alias.length <= ALIAS_MAX_LENGTH &&
    ALIAS_PATTERN.test(alias) &&
    !isReservedAlias(alias)
  );
}

/**
 * Generate an alias. Randomness is injected (crypto in production) so the
 * function stays pure and testable.
 */
export function generateAlias(randomInt: RandomInt): string {
  const adjective = ADJECTIVES[randomInt(ADJECTIVES.length)] ?? "Quiet";
  const noun = NOUNS[randomInt(NOUNS.length)] ?? "Otter";
  const discriminator = 1000 + randomInt(9000);
  return `${adjective}-${noun}-${discriminator}`;
}

export function aliasKey(alias: string): string {
  return alias.trim().toLowerCase();
}
