import { GalleryGrid } from "@/components/gallery-grid";
import { SitePage } from "@/components/site-page";

export default function AdminsGalleryPage() {
  return (
    <SitePage>
      <div className="mb-8 max-w-lg pad:mb-10">
        <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
          Staff wall
        </p>
        <h1 className="mt-3 font-[family-name:var(--font-display)] text-[2rem] leading-tight tracking-wide text-[var(--ink)] pad:text-4xl desk:text-5xl">
          Admins gallery
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--muted)] pad:mt-4 pad:text-base">
          Frames hung by the gallery admins. Anyone can look; only staff can
          upload here.
        </p>
      </div>
      <GalleryGrid
        scope="admin"
        searchMode="admin"
        emptyMessage="No admin frames yet. Staff can hang new work from the admin desk."
      />
    </SitePage>
  );
}
