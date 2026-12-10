"use client";

import { useActionState } from "react";
import { deleteAction, type DeleteActionState } from "./settingsActions";

const INITIAL: DeleteActionState = { status: "idle" };

function DeleteParticipant({ alias }: { alias: string }) {
  const [state, formAction, isPending] = useActionState(deleteAction, INITIAL);
  return (
    <form action={formAction}>
      <p className="text-muted reading">Deleting removes your participant and its data. This can’t be undone. Type <strong>{alias}</strong> to confirm.</p>
      <div className="mt-4 max-w-md">
        <label htmlFor="delete-alias-confirmation" className="text-label block font-semibold">Type your alias to delete your account</label>
        <input id="delete-alias-confirmation" name="confirmationAlias" type="text" required autoComplete="off" spellCheck={false} className="input mt-2" aria-describedby="delete-alias-help" />
        <p id="delete-alias-help" className="text-small text-muted mt-1">Your alias is public. Confirming deletes the participant behind it.</p>
      </div>
      {state.status === "error" ? <p role="alert" className="text-danger mt-3">{state.message}</p> : null}
      <div className="mt-4"><button type="submit" className="btn btn-primary" disabled={isPending}>{isPending ? "Deleting…" : "Delete participant"}</button></div>
    </form>
  );
}

export function SettingsIdentity({ alias }: { alias: string }) {
  return <section aria-labelledby="delete-heading" className="card mt-6"><h3 id="delete-heading" className="type-h3">Delete participant</h3><div className="mt-3"><DeleteParticipant alias={alias} /></div></section>;
}
