import { PlayerLibrary } from "@/components/player-library";
import { SitePage } from "@/components/site-page";

export default function PlayerLibraryPage() {
  return (
    <SitePage>
      <div className="mb-8 max-w-lg pad:mb-10">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
          Players
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-[2rem] leading-tight tracking-wide text-[var(--ink)] pad:text-4xl">
          My library
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Artists you subscribe to, and frames you favorited to come back to.
        </p>
      </div>
      <PlayerLibrary />
    </SitePage>
  );
}
