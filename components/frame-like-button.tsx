"use client";

import { useRouter } from "next/navigation";
import { MouseEvent, useEffect, useState } from "react";
import { ThumbIcon } from "@/components/thumb-icon";

type Props = {
  imageId: string;
  likeCount: number;
  likedByMe: boolean;
  /** Own frames cannot receive new likes */
  canLike?: boolean;
  /** When true, stops navigation (for use inside a Link) */
  stopNavigation?: boolean;
  className?: string;
  onChange?: (next: { likeCount: number; likedByMe: boolean }) => void;
};

export function FrameLikeButton({
  imageId,
  likeCount,
  likedByMe,
  canLike = true,
  stopNavigation = false,
  className = "",
  onChange,
}: Props) {
  const router = useRouter();
  const [count, setCount] = useState(likeCount);
  const [liked, setLiked] = useState(likedByMe);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setCount(likeCount);
    setLiked(likedByMe);
  }, [likeCount, likedByMe]);

  async function onToggle(e: MouseEvent) {
    if (stopNavigation) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (busy) return;
    // Block new self-likes; still allow clearing a leftover self-like.
    if (!canLike && !liked) return;
    setBusy(true);
    const prev = { likeCount: count, likedByMe: liked };
    const optimistic = {
      likeCount: liked ? Math.max(0, count - 1) : count + 1,
      likedByMe: !liked,
    };
    setCount(optimistic.likeCount);
    setLiked(optimistic.likedByMe);
    onChange?.(optimistic);
    try {
      const res = await fetch(
        `/api/images/${encodeURIComponent(imageId)}/like`,
        { method: "POST", credentials: "same-origin" },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        likeCount?: number;
        likedByMe?: boolean;
        needLogin?: boolean;
        error?: string;
      };
      if (res.status === 401 || data.needLogin) {
        setCount(prev.likeCount);
        setLiked(prev.likedByMe);
        onChange?.(prev);
        router.push("/players/login");
        return;
      }
      if (!res.ok || !data.ok) {
        setCount(prev.likeCount);
        setLiked(prev.likedByMe);
        onChange?.(prev);
        return;
      }
      const next = {
        likeCount: data.likeCount ?? optimistic.likeCount,
        likedByMe: Boolean(data.likedByMe),
      };
      setCount(next.likeCount);
      setLiked(next.likedByMe);
      onChange?.(next);
    } catch {
      setCount(prev.likeCount);
      setLiked(prev.likedByMe);
      onChange?.(prev);
    } finally {
      setBusy(false);
    }
  }

  const locked = !canLike && !liked;

  return (
    <button
      type="button"
      onClick={(e) => void onToggle(e)}
      disabled={busy || locked}
      title={locked ? "You cannot like your own frame" : undefined}
      aria-pressed={liked}
      aria-label={
        locked
          ? "You cannot like your own frame"
          : liked
            ? "Remove like"
            : "Like this frame"
      }
      className={`inline-flex items-center gap-1.5 text-sm tracking-wide transition hover:text-[var(--moss)] disabled:opacity-60 ${
        liked ? "text-[var(--moss)]" : "text-[var(--muted)]"
      } ${className}`}
    >
      <ThumbIcon filled={liked} className="h-4 w-4" />
      <span>{count}</span>
    </button>
  );
}
