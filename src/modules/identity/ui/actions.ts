"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { ConfigurationError } from "@/lib/env";
import { applySessionCookies } from "@/lib/supabase/server";
import { resolveThemeId } from "@/modules/theming";
import { IdentityError } from "../domain/errors";
import { enterLeague } from "../application/identityService";

export type EnterActionState =
  | { status: "idle" }
  | { status: "error"; message: string }
  | { status: "entered"; alias: string };

const schema = z.object({ themeId: z.string().min(1).max(32), acceptedRules: z.literal(true) });

async function requestSubject(): Promise<string> {
  const h = await headers();
  const forwarded = h.get("x-forwarded-for");
  if (forwarded?.trim()) return forwarded.split(",")[0]?.trim() ?? "unknown";
  return h.get("x-real-ip") ?? "unknown";
}

export async function enterAction(input: { themeId: string; acceptedRules: boolean }): Promise<EnterActionState> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { status: "error", message: "Accept the rules to enter. Nothing was created." };
  try {
    const result = await enterLeague({ themeId: resolveThemeId(parsed.data.themeId) }, { subject: await requestSubject() });
    await applySessionCookies(result.session);
    return { status: "entered", alias: result.alias };
  } catch (error) {
    if (error instanceof ConfigurationError) return { status: "error", message: "Identity is not configured in this environment yet." };
    if (error instanceof IdentityError) return { status: "error", message: error.message };
    return { status: "error", message: "Entry could not be completed. Please try again." };
  }
}
