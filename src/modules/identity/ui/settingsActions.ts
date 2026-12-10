"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { ConfigurationError } from "@/lib/env";
import { createServerSupabaseClient, signOutBrowserSession } from "@/lib/supabase/server";
import { IdentityError } from "../domain/errors";
import { deleteParticipant } from "../application/identityService";

const deleteSchema = z.object({ confirmationAlias: z.string().trim().min(3).max(32) });
export type DeleteActionState = { status: "idle" } | { status: "error"; message: string };

async function currentAuthUserId(): Promise<string | null> {
  const client = await createServerSupabaseClient();
  const { data } = await client.auth.getUser();
  return data.user?.id ?? null;
}

function publicMessage(error: unknown, fallback: string): string {
  if (error instanceof ConfigurationError) return "Identity is not configured in this environment yet.";
  if (error instanceof IdentityError) return error.message;
  return fallback;
}

export async function deleteAction(_previous: DeleteActionState, formData: FormData): Promise<DeleteActionState> {
  const parsed = deleteSchema.safeParse({ confirmationAlias: formData.get("confirmationAlias") });
  if (!parsed.success) return { status: "error", message: "Type your alias exactly to start deletion." };
  try {
    const authUserId = await currentAuthUserId();
    if (authUserId === null) return { status: "error", message: "You are not signed in." };
    await deleteParticipant({ authUserId, confirmationAlias: parsed.data.confirmationAlias });
  } catch (error) {
    return { status: "error", message: publicMessage(error, "Deletion could not be completed. Try again.") };
  }
  await signOutBrowserSession();
  redirect("/enter");
}
