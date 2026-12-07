import { PlayerAuthForm } from "@/components/player-auth-form";
import { SitePage } from "@/components/site-page";

export default function PlayerRegisterPage() {
  return (
    <SitePage width="narrow">
      <div className="mb-8 max-w-lg pad:mb-10">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
          Players
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-[2rem] leading-tight tracking-wide text-[var(--ink)] pad:text-4xl">
          Create account
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)]">
          Pick a username — it becomes your watermark on every frame you hang.
        </p>
      </div>
      <PlayerAuthForm mode="register" />
    </SitePage>
  );
}
