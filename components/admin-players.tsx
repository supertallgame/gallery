"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatReleasedDate } from "@/lib/dates";

type PlayerWarning = {
  id: string;
  message: string;
  createdAt: string;
  createdBy: string;
};

type AdminPlayer = {
  id: string;
  username: string;
  createdAt: string;
  updatedAt: string;
  warnings: PlayerWarning[];
  warningCount: number;
  frameCount: number;
};

export function AdminPlayers() {
  const [players, setPlayers] = useState<AdminPlayer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [warningDrafts, setWarningDrafts] = useState<Record<string, string>>(
    {},
  );
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/admin/players", { cache: "no-store" });
      const data = (await res.json()) as {
        ok?: boolean;
        players?: AdminPlayer[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not load players.");
      }
      setPlayers(data.players || []);
    } catch (e) {
      setPlayers([]);
      setError(e instanceof Error ? e.message : "Could not load players.");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function onWarn(player: AdminPlayer) {
    const message = (warningDrafts[player.id] || "").trim();
    if (!message) {
      setError("Write a warning message first.");
      return;
    }
    setBusyId(player.id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/players/${encodeURIComponent(player.id)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not warn player.");
        setBusyId(null);
        return;
      }
      setWarningDrafts((prev) => ({ ...prev, [player.id]: "" }));
      await load();
    } catch {
      setError("Could not warn player.");
    } finally {
      setBusyId(null);
    }
  }

  async function onDelete(player: AdminPlayer) {
    const ok = window.confirm(
      `Delete player “${player.username}” and all of their frames? This cannot be undone.`,
    );
    if (!ok) return;
    setBusyId(player.id);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/players/${encodeURIComponent(player.id)}`,
        { method: "DELETE" },
      );
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not delete player.");
        setBusyId(null);
        return;
      }
      await load();
    } catch {
      setError("Could not delete player.");
    } finally {
      setBusyId(null);
    }
  }

  if (players === null) {
    return (
      <p className="animate-pulse text-sm text-[var(--muted)]">
        Loading players…
      </p>
    );
  }

  return (
    <div className="space-y-4 border border-[var(--line)] bg-[var(--paper)]/80 p-5">
      <div>
        <p className="font-[family-name:var(--font-display)] text-lg tracking-wide">
          Players
        </p>
        <p className="mt-1 text-sm text-[var(--muted)]">
          See accounts, send warnings, or delete a user (and their frames).
        </p>
      </div>

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

      {players.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">No player accounts yet.</p>
      ) : (
        <ul className="space-y-5">
          {players.map((player) => (
            <li
              key={player.id}
              className="border border-[var(--line)] bg-[var(--wash)]/40 p-4"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <Link
                    href={`/u/${encodeURIComponent(player.username)}`}
                    className="font-[family-name:var(--font-display)] text-lg tracking-wide underline-offset-4 hover:underline"
                  >
                    {player.username}
                  </Link>
                  <p className="mt-1 text-xs text-[var(--muted)]">
                    Joined {formatReleasedDate(player.createdAt)} ·{" "}
                    {player.frameCount} frame
                    {player.frameCount === 1 ? "" : "s"} ·{" "}
                    {player.warningCount} warning
                    {player.warningCount === 1 ? "" : "s"}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="destructive"
                  disabled={busyId === player.id}
                  onClick={() => void onDelete(player)}
                >
                  {busyId === player.id ? "Working…" : "Delete user"}
                </Button>
              </div>

              {player.warnings.length ? (
                <ul className="mt-3 space-y-2">
                  {player.warnings.map((w) => (
                    <li
                      key={w.id}
                      className="border border-[var(--danger)]/25 bg-[var(--paper)]/70 px-3 py-2 text-sm text-[var(--ink)]"
                    >
                      <p>{w.message}</p>
                      <p className="mt-1 text-xs text-[var(--muted)]">
                        {formatReleasedDate(w.createdAt)} · by {w.createdBy}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <Label htmlFor={`warn-${player.id}`} className="sr-only">
                  Warning for {player.username}
                </Label>
                <Input
                  id={`warn-${player.id}`}
                  name="warning"
                  value={warningDrafts[player.id] || ""}
                  onChange={(e) =>
                    setWarningDrafts((prev) => ({
                      ...prev,
                      [player.id]: e.target.value,
                    }))
                  }
                  placeholder="Warning message…"
                  maxLength={1000}
                />
                <Button
                  type="button"
                  variant="outline"
                  disabled={busyId === player.id}
                  onClick={() => void onWarn(player)}
                >
                  Warn
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
