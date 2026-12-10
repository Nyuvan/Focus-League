import type { Metadata } from "next";
import Link from "next/link";
import { EnterForm } from "@/modules/identity";

export const metadata: Metadata = { title: "Enter the league" };

export default function EnterPage() {
  return (
    <div>
      <h1 className="type-h1">Enter the league</h1>
      <p className="text-muted reading mt-3">Join with an anonymous alias. No name, email, or phone number needed.</p>
      <p className="text-small text-muted reading mt-3">Your profile stays in this browser. If you clear its saved site data or move to another device, you’ll need to start again.</p>
      <p className="text-small text-muted mt-3">Read <Link href="/rules" className="text-accent-text font-semibold">the rules</Link> before entering.</p>
      <div className="mt-8"><EnterForm /></div>
    </div>
  );
}
