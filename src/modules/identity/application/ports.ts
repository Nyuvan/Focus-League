import type { Participant, ParticipantId } from "../domain/participant";

export class AliasCollisionError extends Error {
  constructor() {
    super("Alias already in use.");
    this.name = "AliasCollisionError";
  }
}

export class DeletionBlockedError extends Error {
  constructor() {
    super("Deletion is blocked while the participant is suspended.");
    this.name = "DeletionBlockedError";
  }
}

export type StoredCredential = {
  participantId: ParticipantId;
  version: number;
  secretHashHex: string;
  saltHex: string;
  lockedUntil: string | null;
  redeemExpiresAt: string | null;
};

export type IdentityRepository = {
  createParticipantWithoutRecovery(input: { alias: string; themeId: string; authUserId: string }): Promise<ParticipantId>;

  createParticipantWithCredential(input: {
    alias: string;
    themeId: string;
    authUserId: string;
    codeLookupHex: string;
    secretHashHex: string;
    saltHex: string;
  }): Promise<ParticipantId>;

  findCredentialByLookup(codeLookupHex: string): Promise<StoredCredential | null>;
  findCredentialByParticipant(
    participantId: ParticipantId,
  ): Promise<StoredCredential | null>;

  recordFailedVerification(participantId: ParticipantId): Promise<void>;

  createReservation(input: {
    participantId: ParticipantId;
    credentialVersion: number;
    tokenHashHex: string;
    expiresAtIso: string;
  }): Promise<void>;

  redeemReservation(input: {
    nonce: string;
    newAuthUserId: string;
    accessToken: string;
  }): Promise<ParticipantId>;

  rotateCredential(input: {
    participantId: ParticipantId;
    expectedVersion: number;
    codeLookupHex: string;
    secretHashHex: string;
    saltHex: string;
  }): Promise<number>;

  deleteParticipant(participantId: ParticipantId): Promise<void>;

  findParticipantByAuthUserId(authUserId: string): Promise<Participant | null>;
  findParticipantById(participantId: ParticipantId): Promise<Participant | null>;

  /** Atomically increments a fixed-window bucket; returns the new count. */
  consumeRateLimit(key: string, windowStartIso: string, expiresAtIso: string): Promise<number>;
};
