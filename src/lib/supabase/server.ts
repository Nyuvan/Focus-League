import "server-only";

import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig } from "../env";
import type { Session } from "@supabase/supabase-js";

/** Cookie-bound server client for request-scoped auth reads and writes. */
export async function createServerSupabaseClient() {
  const config = getSupabaseConfig();
  const cookieStore = await cookies();
  return createServerClient(config.url, config.publishableKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options);
          });
        } catch {
          // Called from a Server Component render: cookie writes are not
          // allowed there. Session refresh writes belong to Server Actions,
          // route handlers, or middleware.
        }
      },
    },
  });
}

/**
 * Persist a session obtained server-side (anonymous entry / recovery bind)
 * into the response cookies. Server Actions and route handlers only.
 */
export async function applySessionCookies(session: Session): Promise<void> {
  const client = await createServerSupabaseClient();
  const { error } = await client.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token,
  });
  if (error !== null) {
    throw new Error("Failed to establish the browser session.");
  }
}

export async function signOutBrowserSession(): Promise<void> {
  const client = await createServerSupabaseClient();
  await client.auth.signOut();
}
