"use client";

import { useEffect } from "react";

/**
 * Blocks casual copy / save / drag / print paths for gallery pixels.
 * Screenshots and determined DevTools users can still capture what they see.
 */
export function ImageCopyGuard() {
  useEffect(() => {
    const allowTextField = (t: EventTarget | null) => {
      const el = t as HTMLElement | null;
      return Boolean(el?.closest?.("input, textarea, [contenteditable='true']"));
    };

    const onContextMenu = (e: MouseEvent) => {
      const el = e.target as HTMLElement | null;
      if (el?.closest?.("[data-allow-context]")) return;
      e.preventDefault();
      e.stopPropagation();
    };

    const onDragStart = (e: DragEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const onCopyCut = (e: ClipboardEvent) => {
      if (allowTextField(e.target)) return;
      e.preventDefault();
      e.clipboardData?.clearData();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (allowTextField(e.target)) return;
      const key = e.key.toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;
      // Save / print / “save as”
      if (ctrl && ["s", "p"].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    const onBeforePrint = () => {
      document.documentElement.classList.add("gallery-print-lock");
    };
    const onAfterPrint = () => {
      document.documentElement.classList.remove("gallery-print-lock");
    };

    document.addEventListener("contextmenu", onContextMenu, true);
    document.addEventListener("dragstart", onDragStart, true);
    document.addEventListener("copy", onCopyCut, true);
    document.addEventListener("cut", onCopyCut, true);
    document.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", onAfterPrint);

    return () => {
      document.removeEventListener("contextmenu", onContextMenu, true);
      document.removeEventListener("dragstart", onDragStart, true);
      document.removeEventListener("copy", onCopyCut, true);
      document.removeEventListener("cut", onCopyCut, true);
      document.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", onAfterPrint);
      document.documentElement.classList.remove("gallery-print-lock");
    };
  }, []);

  return null;
}
