import type { Metadata } from "next";
import Link from "next/link";
import { EnterForm } from "@/modules/identity";

export const metadata: Metadata = { title: "Enter the league" };

export default function EnterPage() {
  return (
    <div>
      <h1 className="type-h1">Enter the league</h1>
      <p className="text-muted reading mt-3">Join with an anonymous alias. No name, email, or phone number needed.</p>
      <p className="text-small text-muted reading mt-3">Your profile stays in this browser.</p>
      <p className="text-small text-muted mt-3">Read <Link href="/rules" className="text-accent-text font-semibold">the rules</Link> before entering.</p>
      <ol className="mt-8 grid gap-3 sm:grid-cols-3">
        {[
          { title: "An alias is generated", body: "A word-pair alias like Brave-Fox-4821 is created for you. That alias — never a real name — is what appears on boards." },
          { title: "No email, no password", body: "Nothing to remember and nothing to leak. Your anonymous profile lives only in this browser." },
          { title: "Clearing site data resets you", body: "If you clear this site's data or switch device, that alias and its history are gone. The timer still works without an alias." },
        ].map((step) => (
          <li key={step.title} className="card p-4">
            <h2 className="font-semibold">{step.title}</h2>
            <p className="text-small text-muted reading mt-1.5">{step.body}</p>
          </li>
        ))}
      </ol>
      <div className="mt-8"><EnterForm /></div>
    </div>
  );
}
