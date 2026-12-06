"use client";

import { useEffect, useState } from "react";
import { SubscribeButton } from "@/components/subscribe-button";
import { UserAvatar } from "@/components/user-avatar";

type Props = {
  username: string;
};

export function WallHeading({ username }: Props) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);

  useEffect(() => {
    // Always point at the avatar route — it serves a photo or a letter SVG (no 404).
    setAvatarUrl(
      `/api/avatars/${encodeURIComponent(username)}?t=${Date.now()}`,
    );
  }, [username]);

  return (
    <div className="mb-10 max-w-lg">
      <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
        Player wall
      </p>
      <div className="mt-3 flex items-center gap-4">
        <UserAvatar username={username} avatarUrl={avatarUrl} size="lg" />
        <h1 className="font-[family-name:var(--font-display)] text-4xl tracking-wide text-[var(--ink)] md:text-5xl">
          {username || "Unknown"}
        </h1>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-[var(--muted)] md:text-base">
        Every frame hung under this name. Shareable link for this wall only.
      </p>
      {username ? <SubscribeButton creatorUsername={username} /> : null}
    </div>
  );
}
