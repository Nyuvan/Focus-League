"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { getCurrentParticipant } from "@/lib/supabase/currentParticipant";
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
  const participant = await getCurrentParticipant();
  if (participant === null || participant.status !== "active") throw new Error("Enter the league before starting a focus session.");
  return participant.id;
}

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
    if (error instanceof Error && error.message.includes("START_RATE_LIMITED")) {
      return { ok: false, message: "You’ve started the maximum number of sessions for now. Try again later." };
    }
    return { ok: false, message: "Your timer could not start. Please try again." };
  }
}

export async function endSessionAction(input: unknown): Promise<ActionResult<Awaited<ReturnType<typeof endFocusSession>>>> {
  try {
    await assertSameOrigin();
    const parsed = endSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: "This session could not be identified. Refresh and try again." };
    return { ok: true, value: await endFocusSession(await participantId(), parsed.data.sessionId, parsed.data.note ?? "") };
  } catch {
    return { ok: false, message: "Your session could not be saved. It is still running; try ending it again." };
  }
}

export async function cancelSessionAction(input: unknown): Promise<ActionResult<{ status: string }>> {
  try {
    await assertSameOrigin();
    const parsed = sessionSchema.safeParse(input);
    if (!parsed.success) return { ok: false, message: "This session could not be identified. Refresh and try again." };
    return { ok: true, value: await cancelFocusSession(await participantId(), parsed.data.sessionId) };
  } catch {
    return { ok: false, message: "Your session could not be cancelled. Please try again." };
  }
}
