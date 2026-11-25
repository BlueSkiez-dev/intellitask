import Link from "next/link";

/** Shared layout for the public Privacy and Terms pages: a quiet reading column on the canvas. */
export function LegalPage({ title, updated, children }: { title: string; updated: string; children: React.ReactNode }) {
  return (
    <main className="it-legal">
      <Link href="/" className="it-legal__brand">
        Intellitask
      </Link>
      <h1 className="it-title1">{title}</h1>
      <p className="it-caption it-muted">Last updated {updated}</p>
      <div className="it-legal__body">{children}</div>
      <nav className="it-legal__foot it-caption">
        <Link href="/privacy">Privacy</Link>
        <Link href="/terms">Terms</Link>
        <Link href="/login">Sign in</Link>
      </nav>
    </main>
  );
}

/** Contact address shown on the legal pages. Set NEXT_PUBLIC_CONTACT_EMAIL to publish one. */
export function contactLine() {
  const email = process.env.NEXT_PUBLIC_CONTACT_EMAIL;
  return email ? (
    <>
      email <a href={`mailto:${email}`}>{email}</a>
    </>
  ) : (
    "contact us through the address on the Intellitask website"
  );
}
