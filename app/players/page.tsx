import Link from "next/link";
import { GalleryGrid } from "@/components/gallery-grid";
import { SitePage } from "@/components/site-page";

export default function PlayersGalleryPage() {
  return (
    <SitePage>
      <div className="mb-8 flex flex-col gap-5 pad:mb-10 pad:gap-6 desk:flex-row desk:items-end desk:justify-between">
        <div className="max-w-lg">
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
            Community wall
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-display)] text-[2rem] leading-tight tracking-wide text-[var(--ink)] pad:text-4xl desk:text-5xl">
            Player gallery
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-[var(--muted)] pad:mt-4 pad:text-base">
            Open to everyone to browse. Make an account to hang your own frames
            — your username is the watermark.
          </p>
        </div>
        <div className="grid grid-cols-1 gap-2 pad:grid-cols-3 pad:gap-3">
          <Link
            href="/players/login"
            className="inline-flex min-h-11 items-center justify-center border border-[var(--ink)]/25 px-4 py-2 text-sm tracking-wide text-[var(--ink)] transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
          >
            Sign in
          </Link>
          <Link
            href="/players/register"
            className="inline-flex min-h-11 items-center justify-center border border-[var(--ink)]/25 bg-[var(--ink)] px-4 py-2 text-sm tracking-wide text-[var(--paper)] transition hover:bg-[var(--moss-deep)]"
          >
            Create account
          </Link>
          <Link
            href="/players/desk"
            className="inline-flex min-h-11 items-center justify-center border border-[var(--moss)]/40 px-4 py-2 text-sm tracking-wide text-[var(--moss)] transition hover:bg-[var(--moss)]/10"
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
    </SitePage>
  );
}
