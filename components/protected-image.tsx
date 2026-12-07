"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Props = {
  src: string;
  alt: string;
  className?: string;
  canvasClassName?: string;
  fit?: "cover" | "contain";
};

/** Path without signature query — stable across re-signed media URLs. */
function mediaPath(src: string): string {
  const q = src.indexOf("?");
  return q === -1 ? src : src.slice(0, q);
}

/**
 * Pixels are painted to a locked canvas (no <img>, no durable blob URL).
 * Media API also requires the gallery fetch header — direct download links fail.
 */
export function ProtectedImage({
  src,
  alt,
  className,
  canvasClassName,
  fit = "cover",
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const paintedPathRef = useRef<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const canvas = canvasRef.current;
    if (!canvas || !src) return;

    const path = mediaPath(src);
    // Live polls re-sign media URLs every few seconds. Same file → keep pixels.
    if (
      paintedPathRef.current === path &&
      canvas.width > 0 &&
      canvas.height > 0
    ) {
      return;
    }

    // Neutralize export APIs on this canvas node.
    try {
      Object.defineProperty(canvas, "toDataURL", {
        configurable: true,
        value: () => "data:,",
      });
      Object.defineProperty(canvas, "toBlob", {
        configurable: true,
        value: (_cb?: BlobCallback) => {
          _cb?.(null);
        },
      });
    } catch {
      /* ignore */
    }

    (async () => {
      try {
        const res = await fetch(src, {
          cache: "no-store",
          credentials: "same-origin",
          headers: {
            Accept: "image/*",
            "X-Gallery-Paint": "1",
          },
        });
        if (!res.ok) throw new Error("fetch failed");
        const buffer = await res.arrayBuffer();
        if (cancelled) return;
        const blob = new Blob([buffer], {
          type: res.headers.get("content-type") || "image/jpeg",
        });
        const bitmap = await createImageBitmap(blob);
        if (cancelled) {
          bitmap.close();
          return;
        }
        // Draw the new frame before discarding the old one — no blank gap.
        canvas.width = bitmap.width;
        canvas.height = bitmap.height;
        const ctx = canvas.getContext("2d", { willReadFrequently: false });
        if (!ctx) throw new Error("no canvas");
        ctx.drawImage(bitmap, 0, 0);
        // Light noise veil — breaks clean 1:1 copies from some scrapers
        const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const data = imageData.data;
        for (let i = 0; i < data.length; i += 64) {
          data[i] ^= 1;
        }
        ctx.putImageData(imageData, 0, 0);
        bitmap.close();
        paintedPathRef.current = path;
        setFailed(false);
      } catch {
        if (!cancelled && paintedPathRef.current !== path) {
          setFailed(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [src]);

  useEffect(() => {
    return () => {
      paintedPathRef.current = null;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.width = 0;
      canvas.height = 0;
    };
  }, []);

  return (
    <span
      className={cn(
        "relative block overflow-hidden select-none gallery-protected-frame",
        className,
      )}
      draggable={false}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      onCopy={(e) => e.preventDefault()}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt}
        draggable={false}
        className={cn(
          "pointer-events-none h-auto w-full max-w-full select-none gallery-protected-canvas",
          fit === "cover" ? "object-cover" : "object-contain",
          canvasClassName,
        )}
      />
      <span
        aria-hidden
        className="absolute inset-0 z-[1] cursor-pointer gallery-protected-shield"
        draggable={false}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
      />
      {failed ? (
        <span className="absolute inset-0 z-[2] flex items-center justify-center bg-[var(--wash)] text-xs text-[var(--muted)]">
          Unavailable
        </span>
      ) : null}
    </span>
  );
}
