"use client";

import { useEffect, useState } from "react";

type Props = {
  username: string;
  avatarUrl?: string | null;
  size?: "sm" | "md" | "lg";
  className?: string;
};

const SIZES = {
  sm: "h-7 w-7 text-[10px]",
  md: "h-10 w-10 text-xs",
  lg: "h-16 w-16 text-lg",
};

export function UserAvatar({
  username,
  avatarUrl,
  size = "md",
  className = "",
}: Props) {
  const [src, setSrc] = useState<string | null>(avatarUrl || null);
  const initial = (username.trim().charAt(0) || "?").toUpperCase();

  useEffect(() => {
    setSrc(avatarUrl || null);
  }, [avatarUrl]);

  return (
    <span
      className={`relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--wash)] text-[var(--moss)] ${SIZES[size]} ${className}`}
      aria-hidden
    >
      {src ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={src}
          src={src}
          alt=""
          className="h-full w-full object-cover"
          draggable={false}
          onError={() => setSrc(null)}
        />
      ) : (
        <span className="font-[family-name:var(--font-display)] tracking-wide">
          {initial}
        </span>
      )}
    </span>
  );
}
