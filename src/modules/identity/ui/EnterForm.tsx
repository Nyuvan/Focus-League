"use client";

import Link from "next/link";
import { useActionState } from "react";
import { useTheme } from "@/modules/theming";
import { enterAction, type EnterActionState } from "./actions";

const INITIAL: EnterActionState = { status: "idle" };

export function EnterForm() {
  const { effectiveTheme } = useTheme();
  const [state, formAction, isPending] = useActionState(
    async (_previous: EnterActionState, formData: FormData) =>
      enterAction({ themeId: effectiveTheme, acceptedRules: formData.get("acceptedRules") === "on" }),
    INITIAL,
  );
  if (state.status === "entered") {
    return (
      <section className="card" aria-live="polite">
        <h2 className="type-h3">You’re in, {state.alias}.</h2>
        <p className="reading mt-3 text-muted">Your anonymous profile stays in this browser. Clearing its saved site data removes access to it.</p>
        <Link href="/" className="btn btn-primary mt-5">Go to Focus</Link>
      </section>
    );
  }
  return (
    <form action={formAction} className="card">
      <label className="flex min-h-11 items-start gap-3">
        <input type="checkbox" name="acceptedRules" required className="mt-1 size-5 shrink-0" />
        <span>I accept the rules and understand that my alias is public and my focus intent stays private.</span>
      </label>
      {state.status === "error" ? <p role="alert" className="text-danger mt-4">{state.message}</p> : null}
      <div className="mt-6"><button type="submit" className="btn btn-primary" disabled={isPending}>{isPending ? "Entering…" : "Enter the league"}</button></div>
    </form>
  );
}
