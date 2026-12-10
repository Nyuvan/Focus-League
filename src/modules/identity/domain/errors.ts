/**
 * Typed identity failures. Messages are safe to show to the participant:
 * recovery failures are intentionally uniform so a response never reveals
 * whether a code, participant, reservation, or lockout exists.
 */
export type IdentityErrorCode =
  | "RECOVERY_FAILED"
  | "RECOVERY_RATE_LIMITED"
  | "ENTRY_FAILED"
  | "NOT_SIGNED_IN"
  | "ALIAS_MISMATCH"
  | "DELETION_BLOCKED_SUSPENDED"
  | "CONFIGURATION_MISSING";

export class IdentityError extends Error {
  readonly code: IdentityErrorCode;

  constructor(code: IdentityErrorCode, message: string) {
    super(message);
    this.name = "IdentityError";
    this.code = code;
  }
}

export const RECOVERY_FAILURE_MESSAGE =
  "That recovery code did not work. Check the code and try again. Your current session, if any, is unchanged.";

export function recoveryFailedError(): IdentityError {
  return new IdentityError("RECOVERY_FAILED", RECOVERY_FAILURE_MESSAGE);
}
