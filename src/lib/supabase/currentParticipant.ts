import "server-only";

import { cache } from "react";
import { isSupabaseConfigured, missingSupabaseConfigNames } from "../env";
import { resolveParticipant, type Participant } from "@/modules/identity";
import { createServerSupabaseClient } from "./server";
import { isTransientAuthError } from "./authError";

/**
 * Resolve the signed-in Participant for server rendering. Returns a state so
 * callers can tell "signed out" from "the league database is unreachable" and
 * never mistake an outage for a signed-out visitor.
 */
let missingConfigLogged = false;

export type ParticipantState =
  | { status: "participant"; participant: Participant }
  | { status: "signed-out" }
  | { status: "unavailable" };

/* cache(): layout (AppShell) and the page both resolve the participant in
   the same request; memoising halves the auth round-trips per render. */
export const getCurrentParticipantState = cache(async (): Promise<ParticipantState> => {
  if (!isSupabaseConfigured()) {
    // Preview builds render signed-out by design. In production a missing
    // config is an operator error: log the variable names once per process
    // (never values) so it is distinguishable from a signed-out visitor.
    if (process.env.NODE_ENV === "production" && !missingConfigLogged) {
      missingConfigLogged = true;
      console.error(
        `[config] Supabase is not configured; missing: ${missingSupabaseConfigNames().join(", ")}. Rendering signed-out.`,
      );
    }
    return { status: "unavailable" };
  }
  try {
    const client = await createServerSupabaseClient();
    const { data, error } = await client.auth.getUser();
    if (error !== null) {
      // Missing or expired cookies are signed-out; upstream failures are not.
      if (isTransientAuthError(error)) {
        console.error("[config] League auth is unreachable; league data is unavailable.");
        return { status: "unavailable" };
      }
      return { status: "signed-out" };
    }
    if (data.user === null) {
      return { status: "signed-out" };
    }
    const participant = await resolveParticipant(data.user.id);
    return participant === null ? { status: "signed-out" } : { status: "participant", participant };
  } catch {
    console.error("[config] Failed to resolve current participant; league data is unavailable.");
    return { status: "unavailable" };
  }
});
