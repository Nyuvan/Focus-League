import { describe, expect, it } from "vitest";
import type { Session } from "@supabase/supabase-js";
import {
  enterLeague,
  type IdentityDeps,
} from "@/modules/identity/application/identityService";
import type {
  IdentityRepository,
  StoredCredential,
} from "@/modules/identity/application/ports";
import { IdentityError } from "@/modules/identity/domain/errors";
import type { Participant, ParticipantId } from "@/modules/identity/domain/participant";
import { sha256Hex } from "@/modules/identity/infrastructure/crypto";

process.env["RECOVERY_CODE_PEPPER"] = "test-pepper-at-least-32-characters-long";

type Reservation = {
  participantId: ParticipantId;
  credentialVersion: number;
  tokenHashHex: string;
  expiresAtIso: string;
  status: "pending" | "consumed" | "cancelled";
};

function fakeSession(userId: string): Session {
  return {
    access_token: `at-${userId}`,
    refresh_token: `rt-${userId}`,
    expires_in: 3600,
    expires_at: 0,
    token_type: "bearer",
    user: { id: userId, aud: "authenticated", role: "authenticated", app_metadata: {}, user_metadata: {}, created_at: "" },
  } as Session;
}

function makeHarness(startIso = "2026-12-10T12:00:00.000Z") {
  let now = new Date(startIso);
  let userCounter = 0;
  let signInCount = 0;
  const participants = new Map<string, Participant>();
  const credentials = new Map<string, StoredCredential>();
  const byAuthUser = new Map<string, string>();
  const reservations: Reservation[] = [];
  const buckets = new Map<string, number>();

  const repository: IdentityRepository = {
    async createParticipantWithoutRecovery(input) {
      const id = `participant-${participants.size + 1}` as ParticipantId;
      participants.set(id, { id, alias: input.alias, status: "active", themeId: input.themeId, createdAt: now.toISOString() });
      byAuthUser.set(input.authUserId, id);
      return id;
    },
    async createParticipantWithCredential(input) {
      const id = `participant-${participants.size + 1}` as ParticipantId;
      const participant: Participant = {
        id,
        alias: input.alias,
        status: "active",
        themeId: input.themeId,
        createdAt: now.toISOString(),
      };
      participants.set(id, participant);
      byAuthUser.set(input.authUserId, id);
      credentials.set(input.codeLookupHex, {
        participantId: id,
        version: 1,
        secretHashHex: input.secretHashHex,
        saltHex: input.saltHex,
        lockedUntil: null,
        redeemExpiresAt: null,
      });
      return id;
    },
    async findCredentialByLookup(codeLookupHex) {
      return credentials.get(codeLookupHex) ?? null;
    },
    async findCredentialByParticipant(participantId) {
      for (const credential of credentials.values()) {
        if (credential.participantId === participantId) return credential;
      }
      return null;
    },
    async recordFailedVerification() {},
    async createReservation(input) {
      for (const reservation of reservations) {
        if (reservation.participantId === input.participantId && reservation.status === "pending") {
          reservation.status = "cancelled";
        }
      }
      reservations.push({ ...input, status: "pending" });
    },
    async redeemReservation(input) {
      const hash = sha256Hex(input.nonce);
      const reservation = reservations.find((entry) => entry.tokenHashHex === hash);
      if (
        reservation === undefined ||
        reservation.status !== "pending" ||
        new Date(reservation.expiresAtIso).getTime() <= now.getTime()
      ) {
        throw new Error("REDEEM_INVALID");
      }
      reservation.status = "consumed";
      byAuthUser.set(input.newAuthUserId, reservation.participantId);
      return reservation.participantId;
    },
    async rotateCredential(input) {
      for (const [lookup, credential] of credentials) {
        if (
          credential.participantId === input.participantId &&
          credential.version === input.expectedVersion
        ) {
          credentials.delete(lookup);
          credential.version += 1;
          credential.secretHashHex = input.secretHashHex;
          credential.saltHex = input.saltHex;
          credential.redeemExpiresAt = null;
          credentials.set(input.codeLookupHex, credential);
          return credential.version;
        }
      }
      throw new Error("ROTATION_CONFLICT");
    },
    async deleteParticipant(participantId) {
      participants.delete(participantId);
    },
    async findParticipantByAuthUserId(authUserId) {
      const id = byAuthUser.get(authUserId);
      return id === undefined ? null : participants.get(id) ?? null;
    },
    async findParticipantById(participantId) {
      return participants.get(participantId) ?? null;
    },
    async consumeRateLimit(key) {
      const next = (buckets.get(key) ?? 0) + 1;
      buckets.set(key, next);
      return next;
    },
  };

  const deps: IdentityDeps = {
    repository,
    now: () => now,
    async signInAnonymously() {
      signInCount += 1;
      userCounter += 1;
      const userId = `auth-user-${userCounter}`;
      return { userId, session: fakeSession(userId) };
    },
  };

  return {
    deps,
    advanceMinutes(minutes: number) {
      now = new Date(now.getTime() + minutes * 60 * 1000);
    },
    get signInCount() {
      return signInCount;
    },
  };
}

const CONTEXT = { subject: "203.0.113.10" };

describe("anonymous entry", () => {
  it("creates a browser-bound participant without a recovery-code step", async () => {
    const harness = makeHarness();
    const result = await enterLeague({ themeId: "minimal" }, CONTEXT, harness.deps);
    expect(result.alias).toMatch(/^[A-Z][a-z]+-[A-Z][a-z]+-\d{4}$/);
    expect("recoveryCode" in result).toBe(false);
  });
});

