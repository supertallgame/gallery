import { SiteHeader } from "@/components/site-header";

type Props = {
  children: React.ReactNode;
  /** Content max width on desktop. */
  width?: "wide" | "medium" | "narrow";
  /** Tighter top padding for full-bleed heroes (home). */
  hero?: boolean;
  className?: string;
};

/**
 * Shared page chrome: phone bottom nav, iPad rail, desktop top bar.
 * Use this instead of wiring SiteHeader + padding on every page.
 */
export function SitePage({
  children,
  width = "wide",
  hero = false,
  className = "",
}: Props) {
  const widthClass =
    width === "narrow"
      ? "desk:max-w-3xl"
      : width === "medium"
        ? "desk:max-w-4xl"
        : "desk:max-w-6xl";

  return (
    <main className={`relative min-h-screen ${className}`.trim()}>
      <SiteHeader />
      {hero ? (
        children
      ) : (
        <div
          className={`site-content mx-auto w-full ${widthClass}`}
        >
          {children}
        </div>
      )}
    </main>
  );
}
