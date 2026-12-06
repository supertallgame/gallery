import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const AI_FRAGMENTS = [
  "gptbot",
  "chatgpt-user",
  "oai-searchbot",
  "claudebot",
  "anthropic-ai",
  "ccbot",
  "bytespider",
  "google-extended",
  "applebot-extended",
  "perplexitybot",
  "img2dataset",
  "cohere-ai",
  "diffbot",
  "meta-externalagent",
  "facebookbot",
];

export function middleware(request: NextRequest) {
  const ua = (request.headers.get("user-agent") || "").toLowerCase();
  const isAi = AI_FRAGMENTS.some((f) => ua.includes(f));

  if (isAi && request.nextUrl.pathname.startsWith("/api/media")) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      {
        status: 403,
        headers: {
          "X-Robots-Tag": "noai, noimageai, noindex, nofollow",
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const res = NextResponse.next();
  res.headers.set("X-Robots-Tag", "noai, noimageai");
  return res;
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
