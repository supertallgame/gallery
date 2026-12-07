"use client";

import { useRouter } from "next/navigation";
import { MouseEvent, useEffect, useState } from "react";

type Props = {
  imageId: string;
  favoritedByMe: boolean;
  stopNavigation?: boolean;
  className?: string;
  onChange?: (favorited: boolean) => void;
};

export function FavoriteButton({
  imageId,
  favoritedByMe,
  stopNavigation = false,
  className = "",
  onChange,
}: Props) {
  const router = useRouter();
  const [favorited, setFavorited] = useState(favoritedByMe);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setFavorited(favoritedByMe);
  }, [favoritedByMe]);

  async function onToggle(e: MouseEvent) {
    if (stopNavigation) {
      e.preventDefault();
      e.stopPropagation();
    }
    if (busy) return;
    setBusy(true);
    const prev = favorited;
    const next = !favorited;
    setFavorited(next);
    onChange?.(next);
    try {
      const res = await fetch(
        `/api/images/${encodeURIComponent(imageId)}/favorite`,
        { method: "POST", credentials: "same-origin" },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        favorited?: boolean;
        needLogin?: boolean;
      };
      if (res.status === 401 || data.needLogin) {
        setFavorited(prev);
        onChange?.(prev);
        router.push("/players/login");
        return;
      }
      if (!res.ok || !data.ok) {
        setFavorited(prev);
        onChange?.(prev);
        return;
      }
      const saved = Boolean(data.favorited);
      setFavorited(saved);
      onChange?.(saved);
    } catch {
      setFavorited(prev);
      onChange?.(prev);
    } finally {
      setBusy(false);
    }
  }

  return (
    <button
      type="button"
      onClick={(e) => void onToggle(e)}
      disabled={busy}
      aria-pressed={favorited}
      aria-label={favorited ? "Remove from favorites" : "Add to favorites"}
      className={`inline-flex items-center gap-1.5 text-sm tracking-wide transition hover:text-[var(--moss)] disabled:opacity-60 ${
        favorited ? "text-[var(--moss)]" : "text-[var(--muted)]"
      } ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        className="h-4 w-4"
        fill={favorited ? "currentColor" : "none"}
        stroke="currentColor"
        strokeWidth="1.75"
        aria-hidden
      >
        <path d="M12 3.5l2.2 4.6 5.1.6-3.8 3.4.1 5.1L12 15.7 8.4 17.2l.1-5.1-3.8-3.4 5.1-.6L12 3.5z" />
      </svg>
      <span>{favorited ? "Favorited" : "Favorite"}</span>
    </button>
  );
}
