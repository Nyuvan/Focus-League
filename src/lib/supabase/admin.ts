import "server-only";

import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { getSupabaseConfig } from "../env";

/**
 * Service-role client. Server-only: must never be imported by a Client
 * Component, test, log path, or error report (AGENTS.md §4.1). Callers use
 * it only through the identity module's application layer.
 */
let cachedClient: SupabaseClient | null = null;

export function getAdminClient(): SupabaseClient {
  if (cachedClient !== null) {
    return cachedClient;
  }
  const config = getSupabaseConfig();
  cachedClient = createClient(config.url, config.secretKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
  return cachedClient;
}
