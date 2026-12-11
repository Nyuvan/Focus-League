"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/env";
import { getCurrentParticipantState } from "@/lib/supabase/currentParticipant";
import { startFocusSession, endFocusSession, cancelFocusSession } from "../application/sessionService";
import type { SessionCategoryId } from "../domain/session";

const categoryIds = ["cp-dsa", "open-source", "ai-ml", "speaking"] as const;
const startSchema = z.object({ categoryId: z.enum(categoryIds), requestId: z.uuid() });
const sessionSchema = z.object({ sessionId: z.uuid() });
const endSchema = z.object({ sessionId: z.uuid(), note: z.string().max(1000).optional() });
type ActionResult<T> = { ok: true; value: T } | { ok: false; message: string };

async function assertSameOrigin(): Promise<void> {
  const h = await headers();
  const origin = h.get("origin");
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (origin === null || host === null || new URL(origin).host !== host.split(",")[0]?.trim()) throw new Error("Request origin could not be verified.");
}

async function participantId(): Promise<string> {
  if (!isSupabaseConfigured()) throw new Error("LEAGUE_NOT_CONFIGURED");
  const state = await getCurrentParticipantState();
  if (state.status === "unavailable") throw new Error("LEAGUE_UNAVAILABLE");
  if (state.status === "signed-out" || state.participant.status !== "active") throw new Error("PARTICIPANT_REQUIRED");
  return state.participant.id;
}

const NOT_CONFIGURED = "League saving is not configured on this deployment. The timer was not started.";

export async function startSessionAction(input: unknown): Promise<ActionResult<Awaited<ReturnType<typeof startFocusSession>>>> {
  try {
    await assertSameOrigin();
    const parsed = startSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: "Choose a category to start your timer." };
    const id = await participantId();
    const value = await startFocusSession({ participantId: id, categoryId: parsed.data.categoryId as SessionCategoryId, requestId: parsed.data.requestId });
    return { ok: true, value };
  } catch (error) {
    if (process.env.NODE_ENV === "development") console.error("Focus session start failed:", error instanceof Error ? error.message : "unknown error");
    if (error instanceof Error && error.message === "LEAGUE_NOT_CONFIGURED") return { ok: false, message: NOT_CONFIGURED };
    if (error instanceof Error && error.message === "LEAGUE_UNAVAILABLE") return { ok: false, message: "The league database is unavailable right now, so the timer was not started and nothing was recorded. Try again in a moment." };
    if (error instanceof Error && error.message === "PARTICIPANT_REQUIRED") return { ok: false, message: "Enter the league before starting a league session." };
    if (error instanceof Error && error.message.includes("START_RATE_LIMITED")) {
      return { ok: false, message: "You’ve started the maximum number of sessions for now. Try again later." };
    }
    return { ok: false, message: "The league service could not be reached, so the timer was not started. Try again in a moment." };
  }
}

export async function endSessionAction(input: unknown): Promise<ActionResult<Awaited<ReturnType<typeof endFocusSession>>>> {
  try {
    await assertSameOrigin();
    const parsed = endSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: "This session could not be identified. Refresh and try again." };
    return { ok: true, value: await endFocusSession(await participantId(), parsed.data.sessionId, parsed.data.note ?? "") };
  } catch (error) {
    if (error instanceof Error && error.message === "LEAGUE_NOT_CONFIGURED") return { ok: false, message: NOT_CONFIGURED };
    return { ok: false, message: "Your session could not be confirmed because the league service is unavailable. Try ending it again — repeating an end is safe." };
  }
}

export async function cancelSessionAction(input: unknown): Promise<ActionResult<{ status: string }>> {
  try {
    await assertSameOrigin();
    const parsed = sessionSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: "This session could not be identified. Refresh and try again." };
    return { ok: true, value: await cancelFocusSession(await participantId(), parsed.data.sessionId) };
  } catch (error) {
    if (error instanceof Error && error.message === "LEAGUE_NOT_CONFIGURED") return { ok: false, message: NOT_CONFIGURED };
    return { ok: false, message: "Your session could not be cancelled because the league service is unavailable. Try again." };
  }
}
