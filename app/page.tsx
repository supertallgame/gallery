import Link from "next/link";
import { SitePage } from "@/components/site-page";

export default function HomePage() {
  return (
    <SitePage hero>
      <section className="site-hero relative isolate min-h-[100svh] overflow-hidden">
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

        <div className="mx-auto flex min-h-[calc(100svh-4.5rem)] max-w-6xl flex-col justify-center px-4 pad:px-7 desk:min-h-[calc(100svh-6.5rem)] desk:px-8 desk:pb-16 desk:pt-10">
          <p className="mb-4 max-w-2xl font-[family-name:var(--font-display)] text-[clamp(2.75rem,14vw,6rem)] leading-[0.92] tracking-[0.12em] text-[var(--ink)] opacity-0 animate-[fadeRise_0.9s_ease_forwards] pad:text-7xl desk:mb-5 desk:text-8xl desk:tracking-[0.14em]">
            GALLERY
          </p>
          <p className="max-w-md text-[0.95rem] leading-relaxed text-[var(--ink)]/75 opacity-0 animate-[fadeRise_0.9s_ease_0.15s_forwards] pad:max-w-lg pad:text-base desk:text-lg">
            Choose a wall — staff frames, or work hung by players under their
            own names.
          </p>

          <div className="mt-8 flex flex-col gap-3 opacity-0 animate-[fadeRise_0.9s_ease_0.28s_forwards] pad:mt-10 pad:max-w-md desk:mt-12 desk:max-w-none desk:flex-row desk:flex-wrap desk:gap-4">
            <Link
              href="/admins"
              className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)]/25 bg-[var(--ink)] px-7 py-3.5 text-sm tracking-wide text-[var(--paper)] transition hover:bg-[var(--moss-deep)]"
            >
              Admins gallery
            </Link>
            <Link
              href="/players"
              className="inline-flex min-h-12 items-center justify-center border border-[var(--ink)]/30 bg-[var(--paper)]/70 px-7 py-3.5 text-sm tracking-wide text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
            >
              Player gallery
            </Link>
            <Link
              href="/featured"
              className="inline-flex min-h-12 items-center justify-center border border-[var(--moss)]/40 px-7 py-3.5 text-sm tracking-wide text-[var(--moss)] transition hover:bg-[var(--moss)]/10"
            >
              Featured
            </Link>
          </div>
        </div>
      </section>
    </SitePage>
  );
}
