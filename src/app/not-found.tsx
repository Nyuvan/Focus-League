import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto w-full max-w-6xl px-5 py-16">
      <h1 className="type-h1">Page not found</h1>
      <p className="text-muted reading mt-3">That page does not exist or is not available in this preview.</p>
      <p className="mt-6">
        <Link href="/" className="btn btn-primary">
          Go to Focus
        </Link>
      </p>
    </main>
  );
}
