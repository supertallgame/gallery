import Link from "next/link";
import { SiteHeader } from "@/components/site-header";
import { CHANGELOG, GALLERY_VERSION } from "@/lib/changelog";

export default function ChangelogPage() {
  return (
    <main className="relative min-h-screen">
      <SiteHeader />
      <section className="mx-auto max-w-3xl px-5 pb-24 pt-28 md:px-8 md:pt-32">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
          Product notes
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-4xl tracking-wide text-[var(--ink)] md:text-5xl">
          Changelog
        </h1>
        <p className="mt-4 text-sm leading-relaxed text-[var(--muted)] md:text-base">
          Gallery is currently at version {GALLERY_VERSION}. Newer versions will
          appear here when they ship.
        </p>

        <ol className="mt-14 space-y-14">
          {CHANGELOG.map((entry) => (
            <li key={entry.version} className="border-t border-[var(--line)] pt-10">
              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-[var(--ink)]">
                  {entry.version}
                </h2>
                <time
                  dateTime={entry.date}
                  className="text-sm text-[var(--muted)]"
                >
                  {entry.date}
                </time>
              </div>
              <p className="mt-2 text-sm text-[var(--moss)]">{entry.title}</p>
              <ul className="mt-6 space-y-3">
                {entry.items.map((item) => (
                  <li
                    key={item}
                    className="text-sm leading-relaxed text-[var(--ink)]/85 md:text-base"
                  >
                    {item}
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ol>

        <p className="mt-16 text-sm text-[var(--muted)]">
          <Link href="/" className="underline underline-offset-4">
            Back home
          </Link>
        </p>
      </section>
    </main>
  );
}
