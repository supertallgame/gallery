import Link from "next/link";
import { SiteHeader } from "@/components/site-header";

export default function HomePage() {
  return (
    <main className="relative min-h-screen">
      <SiteHeader />

      <section className="relative isolate min-h-[100svh] overflow-hidden">
        <div
          className="absolute inset-0 -z-10"
          aria-hidden
          style={{
            background: `
              radial-gradient(ellipse 80% 55% at 18% 30%, rgba(47, 93, 69, 0.22), transparent 58%),
              radial-gradient(ellipse 55% 45% at 88% 18%, rgba(28, 36, 32, 0.12), transparent 50%),
              linear-gradient(165deg, #f7f3ea 0%, #ebe4d6 42%, #ddd4c3 100%)
            `,
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 -z-10 opacity-[0.35] mix-blend-multiply animate-[drift_36s_ease-in-out_infinite_alternate]"
          aria-hidden
          style={{
            backgroundImage: `url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.55'/%3E%3C/svg%3E")`,
            backgroundSize: "180px 180px",
          }}
        />

        <div className="mx-auto flex min-h-[100svh] max-w-6xl flex-col justify-center px-5 pb-20 pt-28 md:px-8 md:pb-28">
          <p className="mb-5 max-w-2xl font-[family-name:var(--font-display)] text-6xl leading-[0.92] tracking-[0.14em] text-[var(--ink)] opacity-0 animate-[fadeRise_0.9s_ease_forwards] md:text-8xl">
            GALLERY
          </p>
          <p className="max-w-lg text-base leading-relaxed text-[var(--ink)]/75 opacity-0 animate-[fadeRise_0.9s_ease_0.15s_forwards] md:text-lg">
            Choose a wall — staff frames, or work hung by players under their
            own names.
          </p>

          <div className="mt-12 flex flex-col gap-4 sm:flex-row sm:flex-wrap opacity-0 animate-[fadeRise_0.9s_ease_0.28s_forwards]">
            <Link
              href="/admins"
              className="inline-flex items-center justify-center border border-[var(--ink)]/25 bg-[var(--ink)] px-7 py-3.5 text-sm tracking-wide text-[var(--paper)] transition hover:bg-[var(--moss-deep)]"
            >
              Admins gallery
            </Link>
            <Link
              href="/players"
              className="inline-flex items-center justify-center border border-[var(--ink)]/30 bg-[var(--paper)]/70 px-7 py-3.5 text-sm tracking-wide text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
            >
              Player gallery
            </Link>
            <Link
              href="/featured"
              className="inline-flex items-center justify-center border border-[var(--moss)]/40 px-7 py-3.5 text-sm tracking-wide text-[var(--moss)] transition hover:bg-[var(--moss)]/10"
            >
              Featured
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
