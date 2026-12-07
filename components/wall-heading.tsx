"use client";

import { useEffect, useState } from "react";
import { SubscribeButton } from "@/components/subscribe-button";
import { UserAvatar } from "@/components/user-avatar";

type Props = {
  username: string;
};

export function WallHeading({ username }: Props) {
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [subscriberCount, setSubscriberCount] = useState<number | null>(null);

  useEffect(() => {
    // Always point at the avatar route — it serves a photo or a letter SVG (no 404).
    setAvatarUrl(
      `/api/avatars/${encodeURIComponent(username)}?t=${Date.now()}`,
    );
  }, [username]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `/api/players/wall-meta?username=${encodeURIComponent(username)}`,
          { cache: "no-store" },
        );
        const data = (await res.json()) as {
          ok?: boolean;
          subscriberCount?: number;
        };
        if (!cancelled && res.ok && data.ok) {
          setSubscriberCount(
            typeof data.subscriberCount === "number"
              ? data.subscriberCount
              : 0,
          );
        }
      } catch {
        if (!cancelled) setSubscriberCount(null);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [username]);

  return (
    <div className="mb-8 max-w-lg pad:mb-10">
      <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
        Player wall
      </p>
      <div className="mt-3 flex items-center gap-3 pad:gap-4">
        <UserAvatar username={username} avatarUrl={avatarUrl} size="lg" />
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-[1.85rem] leading-tight tracking-wide text-[var(--ink)] pad:text-4xl desk:text-5xl">
            {username || "Unknown"}
          </h1>
          {subscriberCount !== null ? (
            <p className="mt-1 text-sm text-[var(--muted)]">
              {subscriberCount === 1
                ? "1 subscriber"
                : `${subscriberCount} subscribers`}
            </p>
          ) : null}
        </div>
      </div>
      <p className="mt-4 text-sm leading-relaxed text-[var(--muted)] pad:text-base">
        Every frame hung under this name. Shareable link for this wall only.
      </p>
      {username ? <SubscribeButton creatorUsername={username} /> : null}
    </div>
  );
}
