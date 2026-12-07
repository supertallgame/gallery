import type { GalleryImage } from "@/lib/gallery-store";
import { isUntilActive } from "@/lib/moderation";
import { usernameKey } from "@/lib/player-auth";

/** Who hung the frame — ownerUsername, or watermark for older admin rows. */
export function frameOwnerUsername(image: GalleryImage): string {
  return (image.ownerUsername || image.watermarkUsername || "").trim();
}

export function isFrameOwner(
  image: GalleryImage,
  opts: { admin: boolean; playerUsername: string | null },
): boolean {
  const owner = frameOwnerUsername(image);
  if (!owner || !opts.playerUsername) return false;
  return usernameKey(owner) === usernameKey(opts.playerUsername);
}

export function isImageForcedPrivate(image: GalleryImage): boolean {
  return isUntilActive(image.forcedPrivateUntil);
}

export function canManageImage(
  image: GalleryImage,
  opts: { admin: boolean; playerUsername: string | null },
): boolean {
  // Only the person who hung it may edit/delete on either wall.
  if (isFrameOwner(image, opts)) return true;
  // Staff may still remove abusive player frames (not other admins' admin-wall art).
  if (opts.admin && image.scope === "player") return true;
  return false;
}

function isOwnerOrStaff(
  image: GalleryImage,
  opts: { admin: boolean; playerUsername: string | null },
): boolean {
  if (isFrameOwner(image, opts)) return true;
  // Staff can open private/unlisted player frames for moderation.
  if (opts.admin && image.scope === "player") return true;
  // Staff can always open taken-down frames (any wall).
  if (opts.admin && isImageForcedPrivate(image)) return true;
  return false;
}

/** Open the frame page / media — private is owner (or staff on player frames). */
export function canViewImage(
  image: GalleryImage,
  opts: {
    admin: boolean;
    playerUsername: string | null;
    /** Owner's wall is staff-hidden */
    ownerAccountPrivate?: boolean;
  },
): boolean {
  if (isImageForcedPrivate(image)) {
    return isOwnerOrStaff(image, opts) || Boolean(opts.admin);
  }
  if (
    opts.ownerAccountPrivate &&
    image.scope === "player" &&
    !isOwnerOrStaff(image, opts) &&
    !opts.admin
  ) {
    return false;
  }
  const vis = image.visibility || "public";
  if (vis === "private") return isOwnerOrStaff(image, opts);
  return true;
}

/**
 * Appear in gallery grids / wall lists.
 * Public only for strangers; owner (and staff on player frames) also see unlisted + private.
 */
export function canListImage(
  image: GalleryImage,
  opts: {
    admin: boolean;
    playerUsername: string | null;
    ownerAccountPrivate?: boolean;
  },
): boolean {
  if (!canViewImage(image, opts)) return false;
  if (isImageForcedPrivate(image)) {
    return isOwnerOrStaff(image, opts) || Boolean(opts.admin);
  }
  if (
    opts.ownerAccountPrivate &&
    image.scope === "player" &&
    !isOwnerOrStaff(image, opts) &&
    !opts.admin
  ) {
    return false;
  }
  const vis = image.visibility || "public";
  if (vis === "public") return true;
  return isOwnerOrStaff(image, opts);
}

/** Only the artwork owner may pin comments. */
export function canPinCommentsOnImage(
  image: GalleryImage,
  opts: { admin: boolean; playerUsername: string | null },
): boolean {
  return isFrameOwner(image, opts);
}

export function isArtworkOwner(
  image: GalleryImage,
  opts: { admin: boolean; playerUsername: string | null },
): boolean {
  return isFrameOwner(image, opts);
}

export function canDownloadImage(
  image: GalleryImage,
  opts: { admin: boolean; playerUsername: string | null },
): boolean {
  if (isFrameOwner(image, opts)) return true;
  if (opts.admin) return true;
  if (isImageForcedPrivate(image)) return false;
  return Boolean(image.allowDownload);
}
