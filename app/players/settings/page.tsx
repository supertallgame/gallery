import { PlayerSettings } from "@/components/player-settings";
import { SiteHeader } from "@/components/site-header";

export default function PlayerSettingsPage() {
  return (
    <main className="relative min-h-screen">
      <SiteHeader />
      <section className="mx-auto max-w-6xl px-5 pb-20 pt-28 md:px-8 md:pt-32">
        <div className="mb-10 max-w-lg">
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
            Players
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-display)] text-4xl tracking-wide text-[var(--ink)]">
            Settings
          </h1>
          <p className="mt-3 text-sm text-[var(--muted)]">
            Set your avatar and username. Admins use this same avatar in the
            player gallery — one image for both.
          </p>
        </div>
        <PlayerSettings />
      </section>
    </main>
  );
}
