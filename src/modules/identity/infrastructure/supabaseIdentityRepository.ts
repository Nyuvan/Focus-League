import "server-only";

import type { Participant, ParticipantId } from "../domain/participant";
import {
  AliasCollisionError,
  DeletionBlockedError,
  type IdentityRepository,
  type StoredCredential,
} from "../application/ports";
import { getAdminClient } from "@/lib/supabase/admin";
import { createClientForAccessToken } from "@/lib/supabase/anon";
import { fromBytea, toByteaParam } from "./crypto";

type ParticipantRow = {
  id: string;
  alias: string;
  status: Participant["status"];
  theme_id: string;
  created_at: string;
};

type CredentialRow = {
  participant_id: string;
  version: number;
  secret_hash: unknown;
  salt: unknown;
  locked_until: string | null;
  redeem_expires_at: string | null;
};

function toParticipant(row: ParticipantRow): Participant {
  return {
    id: row.id as ParticipantId,
    alias: row.alias,
    status: row.status,
    themeId: row.theme_id,
    createdAt: row.created_at,
  };
}

function toCredential(row: CredentialRow): StoredCredential {
  return {
    participantId: row.participant_id as ParticipantId,
    version: row.version,
    secretHashHex: fromBytea(row.secret_hash),
    saltHex: fromBytea(row.salt),
    lockedUntil: row.locked_until,
    redeemExpiresAt: row.redeem_expires_at,
  };
}

function errorCode(error: { code?: string; message: string } | null): string {
  return error?.code ?? "";
}

export const supabaseIdentityRepository: IdentityRepository = {
  async createParticipantWithoutRecovery(input) {
    const client = getAdminClient();
    const { data, error } = await client.rpc("create_participant_without_recovery", {
      p_alias: input.alias,
      p_theme_id: input.themeId,
      p_auth_user_id: input.authUserId,
    });
    if (error !== null) {
      if (errorCode(error) === "23505") throw new AliasCollisionError();
      throw new Error(`Participant creation failed: ${error.message}`);
    }
    return data as ParticipantId;
  },
  async createParticipantWithCredential(input) {
    const client = getAdminClient();
    const { data, error } = await client.rpc("create_participant_with_credential", {
      p_alias: input.alias,
      p_theme_id: input.themeId,
      p_auth_user_id: input.authUserId,
      p_code_lookup: toByteaParam(input.codeLookupHex),
      p_secret_hash: toByteaParam(input.secretHashHex),
      p_salt: toByteaParam(input.saltHex),
    });
    if (error !== null) {
      if (errorCode(error) === "23505") {
        throw new AliasCollisionError();
      }
      throw new Error(`Participant creation failed: ${error.message}`);
    }
    return data as ParticipantId;
  },

  async findCredentialByLookup(codeLookupHex) {
    const client = getAdminClient();
    const { data, error } = await client.rpc("get_credential_by_lookup", {
      p_code_lookup: toByteaParam(codeLookupHex),
    });
    if (error !== null) {
      throw new Error(`Credential lookup failed: ${error.message}`);
    }
    const row = Array.isArray(data) ? (data[0] ?? null) : data;
    return row === null ? null : toCredential(row as CredentialRow);
  },

  async findCredentialByParticipant(participantId) {
    const client = getAdminClient();
    const { data, error } = await client
      .from("recovery_credentials")
      .select("participant_id, version, secret_hash, salt, locked_until, redeem_expires_at")
      .eq("participant_id", participantId)
      .maybeSingle();
    if (error !== null) {
      throw new Error(`Credential lookup failed: ${error.message}`);
    }
    return data === null ? null : toCredential(data as CredentialRow);
  },

  async recordFailedVerification(participantId) {
    const client = getAdminClient();
    const { data, error } = await client
      .from("recovery_credentials")
      .select("failed_attempts")
      .eq("participant_id", participantId)
      .maybeSingle();
    if (error !== null || data === null) {
      return;
    }
    const attempts = (data.failed_attempts as number) + 1;
    const lockedUntil =
      attempts >= 5 ? new Date(Date.now() + 15 * 60 * 1000).toISOString() : null;
    await client
      .from("recovery_credentials")
      .update({
        failed_attempts: attempts,
        ...(lockedUntil !== null ? { locked_until: lockedUntil } : {}),
      })
      .eq("participant_id", participantId);
  },

  async createReservation(input) {
    const client = getAdminClient();
    const { error } = await client.rpc("create_recovery_reservation", {
      p_participant_id: input.participantId,
      p_credential_version: input.credentialVersion,
      p_token_hash: toByteaParam(input.tokenHashHex),
      p_expires_at: input.expiresAtIso,
    });
    if (error !== null) {
      throw new Error(`Reservation creation failed: ${error.message}`);
    }
  },

  async redeemReservation(input) {
    const client = createClientForAccessToken(input.accessToken);
    const { data, error } = await client.rpc("redeem_recovery_code", {
      p_nonce: input.nonce,
      p_new_auth_user_id: input.newAuthUserId,
    });
    if (error !== null) {
      throw new Error(`Reservation redemption failed: ${error.message}`);
    }
    return data as ParticipantId;
  },

  async rotateCredential(input) {
    const client = getAdminClient();
    const { data, error } = await client.rpc("rotate_recovery_credential", {
      p_participant_id: input.participantId,
      p_expected_version: input.expectedVersion,
      p_code_lookup: toByteaParam(input.codeLookupHex),
      p_secret_hash: toByteaParam(input.secretHashHex),
      p_salt: toByteaParam(input.saltHex),
    });
    if (error !== null) {
      throw new Error(`Credential rotation failed: ${error.message}`);
    }
    return data as number;
  },

  async deleteParticipant(participantId) {
    const client = getAdminClient();
    const { error } = await client.rpc("delete_participant", {
      p_participant_id: participantId,
    });
    if (error !== null) {
      if (error.message.includes("PARTICIPANT_SUSPENDED")) {
        throw new DeletionBlockedError();
      }
      throw new Error(`Participant deletion failed: ${error.message}`);
    }
  },

  async findParticipantByAuthUserId(authUserId) {
    const client = getAdminClient();
    const { data, error } = await client
      .from("auth_identities")
      .select("participant_id")
      .eq("auth_user_id", authUserId)
      .is("revoked_at", null)
      .maybeSingle();
    if (error !== null) {
      throw new Error(`Participant resolution failed: ${error.message}`);
    }
    if (data === null) {
      return null;
    }
    return this.findParticipantById(data.participant_id as ParticipantId);
  },

  async findParticipantById(participantId) {
    const client = getAdminClient();
    const { data, error } = await client
      .from("participants")
      .select("id, alias, status, theme_id, created_at")
      .eq("id", participantId)
      .maybeSingle();
    if (error !== null) {
      throw new Error(`Participant lookup failed: ${error.message}`);
    }
    return data === null ? null : toParticipant(data as ParticipantRow);
  },

  async consumeRateLimit(key, windowStartIso, expiresAtIso) {
    const client = getAdminClient();
    const { data, error } = await client.rpc("consume_rate_limit_bucket", {
      p_key: key,
      p_window_start: windowStartIso,
      p_expires_at: expiresAtIso,
    });
    if (error !== null) {
      throw new Error(`Rate limit failed: ${error.message}`);
    }
    return data as number;
  },
};
