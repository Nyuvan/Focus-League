/**
 * Participant lifecycle types (DOMAIN §3, §8 #1-7). A Participant is a
 * durable domain entity separate from any Supabase auth user; an
 * AuthIdentity mapping bridges the two and may be revoked on recovery.
 */

export type ParticipantId = string & { readonly __participantId: unique symbol };
export type AuthUserId = string & { readonly __authUserId: unique symbol };

export type ParticipantStatus = "active" | "suspended" | "deleted";

export type Participant = {
  id: ParticipantId;
  alias: string;
  status: ParticipantStatus;
  themeId: string;
  createdAt: string;
};

export type ReservationStatus = "pending" | "consumed" | "expired" | "cancelled";

/** A reservation is redeemable only while pending and unexpired. */
export function isReservationRedeemable(
  status: ReservationStatus,
  expiresAt: string,
  now: Date,
): boolean {
  return status === "pending" && new Date(expiresAt).getTime() > now.getTime();
}

/** Suspended participants cannot self-delete for at most 30 days (P-051). */
export function isSuspendedDeletionBlocked(
  status: ParticipantStatus,
  suspendedAt: string | null,
  now: Date,
): boolean {
  if (status !== "suspended") {
    return false;
  }
  if (suspendedAt === null) {
    return true;
  }
  const blockedUntil = new Date(suspendedAt).getTime() + 30 * 24 * 60 * 60 * 1000;
  return now.getTime() < blockedUntil;
}
