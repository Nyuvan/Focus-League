import type { Metadata } from "next";
import Link from "next/link";
import { SettingsIdentity } from "@/modules/identity";
import { getCurrentParticipant } from "@/lib/supabase/currentParticipant";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const participant = await getCurrentParticipant();

  return (
    <div>
      <h1 className="type-h1">Settings</h1>

      <section aria-labelledby="appearance-heading" className="card mt-8">
        <h2 id="appearance-heading" className="type-h3">
          Appearance
        </h2>
        <p className="text-muted reading mt-3">
          Choose a theme for the whole interface. Your choice is saved on this device.
        </p>
        <p className="mt-5">
          <Link href="/appearance" className="btn btn-secondary">
            Open appearance
          </Link>
        </p>
      </section>

      <section aria-labelledby="account-heading" className="card mt-6">
        <h2 id="account-heading" className="type-h3">
          Account
        </h2>
        {participant !== null ? (
          <>
            <p className="reading mt-3">
              Signed in as <strong>{participant.alias}</strong>. Sessions and scoring arrive in the next
              milestone.
            </p>
            <SettingsIdentity alias={participant.alias} />
          </>
        ) : (
          <>
            <p className="text-muted reading mt-3">
              You are not signed in. Entering creates an anonymous profile on this browser — no email or name is collected.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/enter" className="btn btn-primary">
                Enter the league
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
