import "server-only";

import type { Session } from "@supabase/supabase-js";
import { createEphemeralAnonClient } from "@/lib/supabase/anon";
import { getIdentitySecrets } from "@/lib/env";
import { generateAlias, validateAlias } from "../domain/alias";
import {
  generateRecoveryCode,
  normaliseRecoveryCode,
} from "../domain/recoveryCode";
import {
  IdentityError,
  recoveryFailedError,
} from "../domain/errors";
import type { Participant, ParticipantId } from "../domain/participant";
import {
  AliasCollisionError,
  DeletionBlockedError,
  type IdentityRepository,
} from "./ports";
import {
  DUMMY_HASH_HEX,
  DUMMY_SALT_HEX,
  computeCodeLookup,
  hashRateLimitKey,
  hashRecoveryCode,
  newReservationToken,
  secureRandomInt,
  verifyRecoveryCode,
} from "../infrastructure/crypto";
import { supabaseIdentityRepository } from "../infrastructure/supabaseIdentityRepository";
import { aliasKey } from "../domain/alias";

const RESERVATION_TTL_MS = 5 * 60 * 1000;
const ENTRY_LIMIT_PER_HOUR = 10;
const RECOVERY_LIMIT_PER_HOUR = 10;
const ROTATE_LIMIT_PER_HOUR = 10;
const ALIAS_GENERATION_ATTEMPTS = 5;

export type RequestContext = {
  /** Raw caller address, hashed immediately; never stored or logged raw. */
  subject: string;
};

export type IdentityDeps = {
  repository: IdentityRepository;
  now: () => Date;
  signInAnonymously: () => Promise<{ userId: string; session: Session }>;
};

async function defaultSignInAnonymously(): Promise<{ userId: string; session: Session }> {
  const client = createEphemeralAnonClient();
  const { data, error } = await client.auth.signInAnonymously();
  if (error !== null || data.session === null || data.user === null) {
    throw new IdentityError("ENTRY_FAILED", "Entry could not be completed. Please try again.");
  }
  return { userId: data.user.id, session: data.session };
}

export function defaultIdentityDeps(): IdentityDeps {
  return {
    repository: supabaseIdentityRepository,
    now: () => new Date(),
    signInAnonymously: defaultSignInAnonymously,
  };
}

function windowStartIso(now: Date): string {
  const start = new Date(now);
  start.setMinutes(0, 0, 0);
  return start.toISOString();
}

async function assertWithinRateLimit(
  deps: IdentityDeps,
  context: RequestContext,
  action: string,
  subject: string,
  limitPerHour: number,
): Promise<void> {
  const now = deps.now();
  const start = windowStartIso(now);
  const expires = new Date(now.getTime() + 60 * 60 * 1000).toISOString();
  const { rateLimitPepper } = getIdentitySecrets();
  const key = hashRateLimitKey(rateLimitPepper, subject, action, start);
  const count = await deps.repository.consumeRateLimit(key, start, expires);
  if (count > limitPerHour) {
    throw new IdentityError(
      "RECOVERY_RATE_LIMITED",
      "Too many attempts. Wait a while, then try again.",
    );
  }
}

async function mintRecoveryCredential(normalisedCode: string) {
  const { recoveryPepper } = getIdentitySecrets();
  const [{ secretHashHex, saltHex }] = await Promise.all([hashRecoveryCode(normalisedCode)]);
  return {
    codeLookupHex: computeCodeLookup(recoveryPepper, normalisedCode),
    secretHashHex,
    saltHex,
  };
}

function newCode(): { displayCode: string; normalisedCode: string } {
  const displayCode = generateRecoveryCode(secureRandomInt);
  const normalisedCode = normaliseRecoveryCode(displayCode);
  if (normalisedCode === null) {
    throw new Error("Generated recovery code failed its own checksum.");
  }
  return { displayCode, normalisedCode };
}

export type EnterLeagueResult = {
  participantId: ParticipantId;
  alias: string;
  session: Session;
};

/** Create one browser-bound anonymous participant with no recovery-code step. */
export async function enterLeague(
  input: { themeId: string },
  context: RequestContext,
  deps: IdentityDeps = defaultIdentityDeps(),
): Promise<EnterLeagueResult> {
  await assertWithinRateLimit(deps, context, "identity-entry", context.subject, ENTRY_LIMIT_PER_HOUR);
  const { userId, session } = await deps.signInAnonymously();
  for (let attempt = 0; attempt < ALIAS_GENERATION_ATTEMPTS; attempt += 1) {
    const alias = generateAlias(secureRandomInt);
    if (!validateAlias(alias)) continue;
    try {
      const participantId = await deps.repository.createParticipantWithoutRecovery({
        alias, themeId: input.themeId, authUserId: userId,
      });
      return { participantId, alias, session };
    } catch (error) {
      if (error instanceof AliasCollisionError) continue;
      throw error;
    }
  }
  throw new IdentityError("ENTRY_FAILED", "Entry could not be completed. Please try again.");
}

export type RecoverResult = {
  participantId: ParticipantId;
  alias: string;
  session: Session;
  /** New code if rotation committed; null means rotate from Settings. */
  recoveryCode: string | null;
};

/**
 * Recovery (SECURITY §7.3): verify first without touching the browser
 * session, issue a single-use reservation, bind a fresh anonymous auth
 * identity, then rotate the credential. The old code stays valid until
 * rotation commits, so a lost rotation response is retryable from the
 * new authenticated session. All failures are uniform.
 */
export async function recoverParticipant(
  input: { code: string },
  context: RequestContext,
  deps: IdentityDeps = defaultIdentityDeps(),
): Promise<RecoverResult> {
  try {
    await assertWithinRateLimit(
      deps,
      context,
      "recovery-verify",
      context.subject,
      RECOVERY_LIMIT_PER_HOUR,
    );
  } catch (error) {
    if (error instanceof IdentityError && error.code === "RECOVERY_RATE_LIMITED") {
      throw error;
    }
    throw recoveryFailedError();
  }

  const normalisedCode = normaliseRecoveryCode(input.code);
  if (normalisedCode === null) {
    throw recoveryFailedError();
  }

  const { recoveryPepper } = getIdentitySecrets();
  const lookupHex = computeCodeLookup(recoveryPepper, normalisedCode);
  const credential = await deps.repository.findCredentialByLookup(lookupHex);
  if (credential === null) {
    await verifyRecoveryCode(normalisedCode, DUMMY_SALT_HEX, DUMMY_HASH_HEX);
    throw recoveryFailedError();
  }

  const now = deps.now();
  const locked =
    credential.lockedUntil !== null && new Date(credential.lockedUntil).getTime() > now.getTime();
  const bindInProgress =
    credential.redeemExpiresAt !== null &&
    new Date(credential.redeemExpiresAt).getTime() > now.getTime();
  if (locked || bindInProgress) {
    throw recoveryFailedError();
  }

  const verified = await verifyRecoveryCode(
    normalisedCode,
    credential.saltHex,
    credential.secretHashHex,
  );
  if (!verified) {
    await deps.repository.recordFailedVerification(credential.participantId);
    throw recoveryFailedError();
  }

  const { nonce, tokenHashHex } = newReservationToken();
  await deps.repository.createReservation({
    participantId: credential.participantId,
    credentialVersion: credential.version,
    tokenHashHex,
    expiresAtIso: new Date(now.getTime() + RESERVATION_TTL_MS).toISOString(),
  });

  const fresh = await deps.signInAnonymously();
  let participantId: ParticipantId;
  try {
    participantId = await deps.repository.redeemReservation({
      nonce,
      newAuthUserId: fresh.userId,
      accessToken: fresh.session.access_token,
    });
  } catch {
    throw recoveryFailedError();
  }

  const participant = await deps.repository.findParticipantById(participantId);
  if (participant === null) {
    throw recoveryFailedError();
  }

  let recoveryCode: string | null = null;
  try {
    recoveryCode = await rotateCredentialFor(
      deps,
      participantId,
      credential.version,
    );
  } catch {
    recoveryCode = null;
  }

  return { participantId, alias: participant.alias, session: fresh.session, recoveryCode };
}

async function rotateCredentialFor(
  deps: IdentityDeps,
  participantId: ParticipantId,
  expectedVersion: number,
): Promise<string> {
  const { displayCode, normalisedCode } = newCode();
  const credential = await mintRecoveryCredential(normalisedCode);
  await deps.repository.rotateCredential({
    participantId,
    expectedVersion,
    ...credential,
  });
  return displayCode;
}

/** Rotate from an authenticated session (the session proves ownership). */
export async function rotateRecoveryCode(
  input: { authUserId: string },
  context: RequestContext,
  deps: IdentityDeps = defaultIdentityDeps(),
): Promise<{ recoveryCode: string }> {
  await assertWithinRateLimit(deps, context, "recovery-rotate", input.authUserId, ROTATE_LIMIT_PER_HOUR);
  const participant = await deps.repository.findParticipantByAuthUserId(input.authUserId);
  if (participant === null) {
    throw new IdentityError("NOT_SIGNED_IN", "You are not signed in.");
  }
  const credential = await deps.repository.findCredentialByParticipant(participant.id);
  if (credential === null) {
    throw new IdentityError("NOT_SIGNED_IN", "You are not signed in.");
  }
  const recoveryCode = await rotateCredentialFor(deps, participant.id, credential.version);
  return { recoveryCode };
}

export async function resolveParticipant(
  authUserId: string | null,
  deps: IdentityDeps = defaultIdentityDeps(),
): Promise<Participant | null> {
  if (authUserId === null) {
    return null;
  }
  return deps.repository.findParticipantByAuthUserId(authUserId);
}

/**
 * Deletion (DOMAIN §3.6): requires typing the alias, enforces the
 * suspended-account block in SQL, and hard-deletes private rows.
 */
export async function deleteParticipant(
  input: { authUserId: string; confirmationAlias: string },
  deps: IdentityDeps = defaultIdentityDeps(),
): Promise<void> {
  const participant = await deps.repository.findParticipantByAuthUserId(input.authUserId);
  if (participant === null) {
    throw new IdentityError("NOT_SIGNED_IN", "You are not signed in.");
  }
  if (aliasKey(input.confirmationAlias) !== aliasKey(participant.alias)) {
    throw new IdentityError(
      "ALIAS_MISMATCH",
      "The alias you typed does not match. Deletion was not started.",
    );
  }
  try {
    await deps.repository.deleteParticipant(participant.id);
  } catch (error) {
    if (error instanceof DeletionBlockedError) {
      throw new IdentityError(
        "DELETION_BLOCKED_SUSPENDED",
        "This account cannot be deleted yet. Contact support for help with deletion.",
      );
    }
    throw error;
  }
}
