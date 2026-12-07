"use client";

import { FormEvent, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export function PlayerAnnouncePanel() {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ok, setOk] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const res = await fetch("/api/players/announce", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        sent?: number;
        error?: string;
        needLogin?: boolean;
      };
      if (res.status === 401 || data.needLogin) {
        window.location.href = "/players/login";
        return;
      }
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not send announcement.");
      }
      setOk(
        `Sent to ${data.sent ?? 0} subscriber${(data.sent ?? 0) === 1 ? "" : "s"}.`,
      );
      setMessage("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not send announcement.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 border border-[var(--line)] bg-[var(--paper)]/50 p-5">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-xl tracking-wide">
          Announce to subscribers
        </h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Sends an Alert to everyone subscribed to your wall. Staff keep a
          weekly moderation log (resets Sunday 00:00 Dutch time).
        </p>
      </div>
      <form onSubmit={onSubmit} className="space-y-3">
        <div className="space-y-2">
          <Label htmlFor="player-announce">Message</Label>
          <textarea
            id="player-announce"
            name="announce"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            rows={4}
            maxLength={500}
            required
            placeholder="News for people who follow your wall…"
            className="touch-field flex min-h-[96px] w-full rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pad:text-sm"
          />
          <p className="text-xs text-[var(--muted)]">{message.length}/500</p>
        </div>
        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        {ok ? <p className="text-sm text-[var(--moss)]">{ok}</p> : null}
        <Button type="submit" disabled={busy || message.trim().length < 4}>
          {busy ? "Sending…" : "Send to subscribers"}
        </Button>
      </form>
    </section>
  );
}
