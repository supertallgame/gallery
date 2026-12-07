import { PlayerSettings } from "@/components/player-settings";
import { SitePage } from "@/components/site-page";

export default function PlayerSettingsPage() {
  return (
    <SitePage>
      <div className="mb-8 max-w-lg pad:mb-10">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
          Players
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-[2rem] leading-tight tracking-wide text-[var(--ink)] pad:text-4xl">
          Settings
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Set your avatar and username. Admins use this same avatar in the
          player gallery — one image for both.
        </p>
      </div>
      <PlayerSettings />
    </SitePage>
  );
}
