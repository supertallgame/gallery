export type PublicVisibility = "public" | "unlisted" | "private";

export type PublicImage = {
  id: string;
  title: string;
  description: string;
  timeToMake: string;
  releasedAt: string;
  createdAt: string;
  /** Public paint URL (watermarked) */
  url: string;
  /** Privileged full-resolution paint URL (omitted for public) */
  fullUrl?: string;
  mimeType: string;
  size: number;
  scope: "admin" | "player";
  ownerUsername: string;
  /** Admin-wall frame also shown on the uploader's player wall */
  madeByAdmin: boolean;
  allowDownload: boolean;
  downloadCount: number;
  visibility: PublicVisibility;
  /** Staff take-down currently active */
  forcedPrivate: boolean;
  forcedPrivateUntil: string | null;
  /** True when the current visitor may download the original */
  canDownload: boolean;
  /** True when the current visitor may edit/delete this frame */
  canManage: boolean;
  /** True when the signed-in visitor hung this frame */
  isOwner: boolean;
  /** Artwork owner (or admin for admin-wall frames) may pin comments */
  canPinComments: boolean;
  likeCount: number;
  likedByMe: boolean;
  /** Saved to the visitor's personal favorites list (not a like) */
  favoritedByMe: boolean;
  commentCount: number;
};

export function toPublicImage(img: {
  id: string;
  title: string;
  description?: string;
  timeToMake?: string;
  releasedAt?: string;
  createdAt: string;
  mimeType: string;
  size: number;
  url: string;
  fullUrl?: string;
  scope?: "admin" | "player";
  ownerUsername?: string;
  madeByAdmin?: boolean;
  allowDownload?: boolean;
  downloadCount?: number;
  visibility?: PublicVisibility;
  forcedPrivate?: boolean;
  forcedPrivateUntil?: string | null;
  canDownload?: boolean;
  canManage?: boolean;
  isOwner?: boolean;
  canPinComments?: boolean;
  likeCount?: number;
  likedByMe?: boolean;
  favoritedByMe?: boolean;
  commentCount?: number;
}): PublicImage {
  const visibility: PublicVisibility =
    img.visibility === "unlisted" || img.visibility === "private"
      ? img.visibility
      : "public";
  return {
    id: img.id,
    title: img.title,
    description: img.description || "",
    timeToMake: img.timeToMake || "",
    releasedAt: img.releasedAt || img.createdAt,
    createdAt: img.createdAt,
    url: img.url,
    fullUrl: img.fullUrl,
    mimeType: img.mimeType,
    size: img.size,
    scope: img.scope === "player" ? "player" : "admin",
    ownerUsername: img.ownerUsername || "",
    madeByAdmin:
      typeof img.madeByAdmin === "boolean"
        ? img.madeByAdmin
        : img.scope !== "player",
    allowDownload: Boolean(img.allowDownload),
    downloadCount: Math.max(0, Number(img.downloadCount) || 0),
    visibility,
    forcedPrivate: Boolean(img.forcedPrivate),
    forcedPrivateUntil: img.forcedPrivateUntil || null,
    canDownload: Boolean(img.canDownload),
    canManage: Boolean(img.canManage),
    isOwner: Boolean(img.isOwner),
    canPinComments: Boolean(img.canPinComments),
    likeCount: Math.max(0, Number(img.likeCount) || 0),
    likedByMe: Boolean(img.likedByMe),
    favoritedByMe: Boolean(img.favoritedByMe),
    commentCount: Math.max(0, Number(img.commentCount) || 0),
  };
}
