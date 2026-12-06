import { GalleryGrid } from "@/components/gallery-grid";
import { SiteHeader } from "@/components/site-header";

export default function AdminsGalleryPage() {
  return (
    <main className="relative min-h-screen">
      <SiteHeader />
      <section className="mx-auto max-w-6xl px-5 pb-20 pt-28 md:px-8 md:pt-32">
        <div className="mb-10 max-w-lg">
          <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
            Staff wall
          </p>
          <h1 className="mt-3 font-[family-name:var(--font-display)] text-4xl tracking-wide text-[var(--ink)] md:text-5xl">
            Admins gallery
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-[var(--muted)] md:text-base">
            Frames hung by the gallery admins. Anyone can look; only staff can
            upload here.
          </p>
        </div>
        <GalleryGrid
          scope="admin"
          searchMode="admin"
          emptyMessage="No admin frames yet. Staff can hang new work from the admin desk."
        />
      </section>
    </main>
  );
}
