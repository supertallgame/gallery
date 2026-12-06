import { GalleryGrid } from "@/components/gallery-grid";
import { SiteHeader } from "@/components/site-header";
import { WallHeading } from "@/components/wall-heading";

export default async function UserGalleryPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username: raw } = await params;
  const username = decodeURIComponent(raw || "").trim();

  return (
    <main className="relative min-h-screen">
      <SiteHeader />
      <section className="mx-auto max-w-6xl px-5 pb-20 pt-28 md:px-8 md:pt-32">
        {username ? (
          <>
            <WallHeading username={username} />
            <GalleryGrid
              scope="player"
              owner={username}
              emptyMessage={`${username} has not hung any frames yet.`}
            />
          </>
        ) : (
          <p className="text-sm text-[var(--danger)]">Missing username.</p>
        )}
      </section>
    </main>
  );
}
