import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { getAdminUsername, isAdminSession } from "@/lib/admin-auth";
import { canListImage } from "@/lib/image-access";
import {
  addImage,
  listImages,
  parseVisibility,
  type GalleryScope,
} from "@/lib/gallery-store";
import { mapPublicImage } from "@/lib/map-public-image";
import {
  getFavoriteFlags,
  notifySubscribersOfNewFrame,
} from "@/lib/notify-store";
import {
  isUsernameAccountPrivate,
  isUsernameBanned,
} from "@/lib/player-store";
import { resolveEffectivePlayerUsername } from "@/lib/session";
import {
  getCommentCounts,
  getLikeStatsForImages,
} from "@/lib/social-store";

export const runtime = "nodejs";

function noAiHeaders(): HeadersInit {
  return {
    "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
    "Cache-Control": "no-store",
  };
}

export async function GET(request: Request) {
  if (isAiOrScraperAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  const url = new URL(request.url);
  const scopeRaw = url.searchParams.get("scope");
  const scope: GalleryScope | undefined =
    scopeRaw === "player" || scopeRaw === "admin" ? scopeRaw : undefined;
  const owner = url.searchParams.get("owner") || undefined;

  const admin = await isAdminSession();
  const playerUsername = await resolveEffectivePlayerUsername();
  // Personal wall: include that person's admin-gallery frames too.
  const listed =
    owner && scope === "player"
      ? await listImages({ wallOwner: owner })
      : await listImages({ scope, ownerUsername: owner });
  const ownerKeys = [
    ...new Set(
      listed
        .map((img) => (img.ownerUsername || "").trim().toLowerCase())
        .filter(Boolean),
    ),
  ];
  const privateOwners = new Set<string>();
  await Promise.all(
    ownerKeys.map(async (key) => {
      if (await isUsernameAccountPrivate(key)) privateOwners.add(key);
    }),
  );
  const images = listed.filter((img) => {
    const ownerKey = (img.ownerUsername || "").trim().toLowerCase();
    return canListImage(img, {
      admin,
      playerUsername,
      ownerAccountPrivate: ownerKey ? privateOwners.has(ownerKey) : false,
    });
  });
  const ids = images.map((img) => img.id);
  const [likeStats, commentCounts, favoriteFlags] = await Promise.all([
    getLikeStatsForImages(ids, playerUsername),
    getCommentCounts(ids),
    getFavoriteFlags(playerUsername, ids),
  ]);

  return NextResponse.json(
    {
      ok: true,
      images: images.map((img) =>
        mapPublicImage(img, {
          admin,
          playerUsername,
          likeCount: likeStats[img.id]?.likeCount ?? 0,
          likedByMe: likeStats[img.id]?.likedByMe ?? false,
          favoritedByMe: favoriteFlags[img.id] ?? false,
          commentCount: commentCounts[img.id] ?? 0,
        }),
      ),
    },
    { headers: noAiHeaders() },
  );
}

export async function POST(request: Request) {
  const admin = await isAdminSession();
  const playerUsername = await resolveEffectivePlayerUsername();

  if (!admin && !playerUsername) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  if (playerUsername && (await isUsernameBanned(playerUsername))) {
    return NextResponse.json(
      { ok: false, error: "This account is banned and cannot upload." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  const form = await request.formData();
  const file = form.get("file");
  const titleRaw = form.get("title");
  const descriptionRaw = form.get("description");
  const timeToMakeRaw = form.get("timeToMake");
  const allowDownloadRaw = form.get("allowDownload");
  const visibilityRaw = form.get("visibility");
  const scopeRaw = form.get("scope");

  const title = typeof titleRaw === "string" ? titleRaw.trim() : "";
  const description =
    typeof descriptionRaw === "string" ? descriptionRaw.trim() : "";
  const timeToMake =
    typeof timeToMakeRaw === "string" ? timeToMakeRaw.trim() : "";
  const allowDownload =
    allowDownloadRaw === "true" ||
    allowDownloadRaw === "1" ||
    allowDownloadRaw === "on";
  const visibility = parseVisibility(
    typeof visibilityRaw === "string" ? visibilityRaw : "public",
  );

  let scope: GalleryScope = "admin";
  if (!admin && playerUsername) scope = "player";
  else if (scopeRaw === "player") scope = "player";
  else if (scopeRaw === "admin") scope = "admin";
  else if (playerUsername && !admin) scope = "player";

  if (scope === "admin" && !admin) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }
  if (scope === "player" && !playerUsername && !admin) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "Choose an image file to upload." },
      { status: 400 },
    );
  }

  try {
    const adminName = (await getAdminUsername()) || undefined;
    const watermarkUsername =
      scope === "player"
        ? playerUsername || adminName || undefined
        : adminName || undefined;
    const ownerUsername =
      scope === "player"
        ? playerUsername || watermarkUsername || ""
        : adminName || watermarkUsername || "";

    const buffer = Buffer.from(await file.arrayBuffer());
    const image = await addImage({
      buffer,
      originalName: file.name || "upload",
      mimeType: file.type || "application/octet-stream",
      title: title || undefined,
      description: description || undefined,
      timeToMake: timeToMake || undefined,
      watermarkUsername,
      scope,
      ownerUsername,
      allowDownload,
      visibility,
    });

    if (
      scope === "player" &&
      ownerUsername &&
      image.visibility === "public"
    ) {
      try {
        await notifySubscribersOfNewFrame({
          creatorUsername: ownerUsername,
          imageId: image.id,
          imageTitle: image.title,
        });
      } catch {
        /* notifications must not block upload */
      }
    }

    return NextResponse.json(
      {
        ok: true,
        image: mapPublicImage(image, {
          admin,
          playerUsername,
          likeCount: 0,
          likedByMe: false,
          favoritedByMe: false,
          commentCount: 0,
        }),
      },
      { headers: noAiHeaders() },
    );
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Upload failed.",
      },
      { status: 400 },
    );
  }
}
