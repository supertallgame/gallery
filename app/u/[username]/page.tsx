import { GalleryGrid } from "@/components/gallery-grid";
import { SitePage } from "@/components/site-page";
import { WallHeading } from "@/components/wall-heading";

export default async function UserGalleryPage({
  params,
}: {
  params: Promise<{ username: string }>;
}) {
  const { username: raw } = await params;
  const username = decodeURIComponent(raw || "").trim();

  return (
    <SitePage>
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
    </SitePage>
  );
}
