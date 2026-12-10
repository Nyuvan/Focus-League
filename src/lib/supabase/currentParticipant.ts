import "server-only";

import { isSupabaseConfigured } from "../env";
import { resolveParticipant, type Participant } from "@/modules/identity";
import { createServerSupabaseClient } from "./server";

/**
 * Resolve the signed-in Participant for server rendering. Returns null
 * when signed out or when Supabase is not configured in this environment
 * (preview builds render signed-out).
 */
export async function getCurrentParticipant(): Promise<Participant | null> {
  if (!isSupabaseConfigured()) {
    return null;
  }
  try {
    const client = await createServerSupabaseClient();
    const { data } = await client.auth.getUser();
    if (data.user === null) {
      return null;
    }
    return await resolveParticipant(data.user.id);
  } catch {
    return null;
  }
}
