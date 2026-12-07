"use client";

import { FormEvent, useEffect, useState } from "react";
import { Lightbulb } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

type Props = {
  /** Compact icon control for the phone top bar. */
  compact?: boolean;
  /** Stretch full width (phone sheet / pad rail). */
  block?: boolean;
  className?: string;
};

export function SendIdeaButton({
  compact = false,
  block = false,
  className = "",
}: Props) {
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const trimmed = body.trim();
    if (trimmed.length < 8) {
      setError("Write at least 8 characters so we can understand the idea.");
      return;
    }
    setBusy(true);
    setError(null);
    setSent(false);
    try {
      const res = await fetch("/api/ideas", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ body: trimmed }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        needLogin?: boolean;
      };
      if (res.status === 401 || data.needLogin) {
        window.location.href = "/players/login";
        return;
      }
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not send your idea.");
      }
      setSent(true);
      setBody("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send your idea.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setSent(false);
          setError(null);
        }}
        className={
          className ||
          (compact
            ? "inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--ink)]/15 text-[var(--ink)]"
            : block
              ? "flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm tracking-wide text-[var(--ink)]/85 transition hover:bg-[var(--wash)]/80 hover:text-[var(--moss)]"
              : "inline-flex items-center gap-2 rounded-md border border-[var(--ink)]/20 bg-[var(--paper)]/70 px-3 py-1.5 text-sm text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]")
        }
        aria-label="Send an idea to the admins"
      >
        <Lightbulb className={compact ? "h-5 w-5" : "h-4 w-4"} strokeWidth={1.7} />
        {compact ? null : <span>Send idea</span>}
      </button>

      {open ? (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal>
          <button
            type="button"
            className="absolute inset-0 bg-[var(--ink)]/40"
            aria-label="Close"
            onClick={() => setOpen(false)}
          />
          <div
            className="absolute inset-x-0 bottom-0 mx-auto max-h-[88vh] w-full max-w-lg overflow-y-auto border border-[var(--line)] bg-[var(--paper)] shadow-2xl pad:inset-auto pad:left-1/2 pad:top-1/2 pad:bottom-auto pad:w-[min(32rem,92vw)] pad:-translate-x-1/2 pad:-translate-y-1/2 pad:rounded-md"
            style={{ paddingBottom: "max(1rem, env(safe-area-inset-bottom))" }}
          >
            <div className="border-b border-[var(--line)] px-5 py-4">
              <p className="font-[family-name:var(--font-display)] text-xl tracking-wide text-[var(--ink)]">
                Send an idea
              </p>
              <p className="mt-1 text-sm text-[var(--muted)]">
                Tell the admins how the gallery could work better. Signed-in
                players only — your username is attached.
              </p>
            </div>
            <form onSubmit={onSubmit} className="space-y-4 px-5 py-4">
              <div className="space-y-2">
                <Label htmlFor="site-idea-body">Your idea</Label>
                <textarea
                  id="site-idea-body"
                  name="idea"
                  autoComplete="off"
                  value={body}
                  onChange={(e) => setBody(e.target.value)}
                  rows={6}
                  minLength={8}
                  maxLength={2000}
                  required
                  placeholder="What should change, and why it would help…"
                  className="touch-field flex min-h-[9rem] w-full rounded-md border border-input bg-background px-3 py-3 text-base ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pad:text-sm"
                />
                <p className="text-xs text-[var(--muted)]">
                  {body.length}/2000 · at least 8 characters
                </p>
              </div>
              {error ? (
                <p className="text-sm text-[var(--danger)]">{error}</p>
              ) : null}
              {sent ? (
                <p className="text-sm text-[var(--moss)]">
                  Sent — thanks. Admins will see it on the admin desk.
                </p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="submit"
                  disabled={busy || body.trim().length < 8}
                >
                  {busy ? "Sending…" : "Send to admins"}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setOpen(false)}
                >
                  Close
                </Button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </>
  );
}
