import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { randomUUID } from "node:crypto";
import { getSupabaseConfig } from "../env";

/**
 * A throwaway in-memory client used to mint a fresh anonymous identity
 * server-side (entry, recovery bind) without touching the request's
 * cookies. Its session is handed to the caller to persist as cookies.
 */
export function createEphemeralAnonClient(): SupabaseClient {
  const config = getSupabaseConfig();
  return createClient(config.url, config.publishableKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      storageKey: `fl-ephemeral-${randomUUID()}`,
      storage: {
        getItem: () => null,
        setItem: () => undefined,
        removeItem: () => undefined,
      },
    },
  });
}

/** Client acting as a specific access token (recovery redeem call). */
export function createClientForAccessToken(accessToken: string): SupabaseClient {
  const config = getSupabaseConfig();
  return createClient(config.url, config.publishableKey, {
    global: { headers: { Authorization: `Bearer ${accessToken}` } },
    auth: { autoRefreshToken: false, persistSession: false },
  });
}
