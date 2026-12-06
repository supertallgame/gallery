import Link from "next/link";
import { GalleryGrid } from "@/components/gallery-grid";
import { SiteHeader } from "@/components/site-header";

export default function PlayersGalleryPage() {
  return (
    <main className="relative min-h-screen">
      <SiteHeader />
      <section className="mx-auto max-w-6xl px-5 pb-20 pt-28 md:px-8 md:pt-32">
        <div className="mb-10 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
          <div className="max-w-lg">
            <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
              Community wall
            </p>
            <h1 className="mt-3 font-[family-name:var(--font-display)] text-4xl tracking-wide text-[var(--ink)] md:text-5xl">
              Player gallery
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-[var(--muted)] md:text-base">
              Open to everyone to browse. Make an account to hang your own
              frames — your username is the watermark.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link
              href="/players/login"
              className="border border-[var(--ink)]/25 px-4 py-2 text-sm tracking-wide text-[var(--ink)] transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
            >
              Sign in
            </Link>
            <Link
              href="/players/register"
              className="border border-[var(--ink)]/25 bg-[var(--ink)] px-4 py-2 text-sm tracking-wide text-[var(--paper)] transition hover:bg-[var(--moss-deep)]"
            >
              Create account
            </Link>
            <Link
              href="/players/desk"
              className="border border-[var(--moss)]/40 px-4 py-2 text-sm tracking-wide text-[var(--moss)] transition hover:bg-[var(--moss)]/10"
            >
              My desk
            </Link>
          </div>
        </div>
        <GalleryGrid
          scope="player"
          searchMode="player"
          emptyMessage="No player frames yet. Create an account and hang the first one."
        />
      </section>
    </main>
  );
}
