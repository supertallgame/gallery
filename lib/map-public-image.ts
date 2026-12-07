import {
  canDownloadImage,
  canManageImage,
  canPinCommentsOnImage,
  isFrameOwner,
  isImageForcedPrivate,
} from "@/lib/image-access";
import type { GalleryImage } from "@/lib/gallery-store";
import { mediaUrlFor } from "@/lib/media-access";
import { toPublicImage, type PublicImage } from "@/lib/public-image";

export function mapPublicImage(
  img: GalleryImage,
  opts: {
    admin: boolean;
    playerUsername: string | null;
    likeCount?: number;
    likedByMe?: boolean;
    favoritedByMe?: boolean;
    commentCount?: number;
  },
): PublicImage {
  const manage = canManageImage(img, opts);
  const forced = isImageForcedPrivate(img);
  return toPublicImage({
    id: img.id,
    title: img.title,
    description: img.description,
    timeToMake: img.timeToMake,
    releasedAt: img.releasedAt,
    createdAt: img.createdAt,
    mimeType: img.mimeType,
    size: img.size,
    url: mediaUrlFor(img.previewFilename, "preview"),
    fullUrl: manage ? mediaUrlFor(img.filename, "full") : undefined,
    scope: img.scope,
    ownerUsername: img.ownerUsername,
    madeByAdmin: img.scope === "admin",
    allowDownload: img.allowDownload,
    downloadCount: img.downloadCount || 0,
    visibility: forced ? "private" : img.visibility || "public",
    forcedPrivate: forced,
    forcedPrivateUntil: forced ? img.forcedPrivateUntil : null,
    canDownload: canDownloadImage(img, opts),
    canManage: manage,
    isOwner: isFrameOwner(img, opts),
    canPinComments: canPinCommentsOnImage(img, opts),
    likeCount: opts.likeCount,
    likedByMe: opts.likedByMe,
    favoritedByMe: opts.favoritedByMe,
    commentCount: opts.commentCount,
  });
}
