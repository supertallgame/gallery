"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type ForcedImage = {
  id: string;
  title: string;
  scope: string;
  ownerUsername: string;
  untilLabel: string;
  forcedPrivateBy: string | null;
};

type ModeratedPlayer = {
  id: string;
  username: string;
  banActive: boolean;
  accountPrivateActive: boolean;
  banUntilLabel: string;
  accountPrivateUntilLabel: string;
};

type AnnounceLogEntry = {
  id: string;
  username: string;
  message: string;
  createdAt: string;
  recipientCount: number;
};

export function AdminModeration() {
  const [announceMsg, setAnnounceMsg] = useState("");
  const [broadcastMsg, setBroadcastMsg] = useState("");
  const [activeAnnounce, setActiveAnnounce] = useState<string | null>(null);
  const [imageId, setImageId] = useState("");
  const [imageDays, setImageDays] = useState("7");
  const [imageForever, setImageForever] = useState(false);
  const [accountUser, setAccountUser] = useState("");
  const [accountDays, setAccountDays] = useState("1");
  const [banUser, setBanUser] = useState("");
  const [banDays, setBanDays] = useState("7");
  const [forcedImages, setForcedImages] = useState<ForcedImage[]>([]);
  const [players, setPlayers] = useState<ModeratedPlayer[]>([]);
  const [announceLog, setAnnounceLog] = useState<AnnounceLogEntry[]>([]);
  const [announcePeriodLabel, setAnnouncePeriodLabel] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const [modRes, annRes, logRes] = await Promise.all([
        fetch("/api/admin/moderation", {
          cache: "no-store",
          credentials: "same-origin",
        }),
        fetch("/api/admin/announcement", {
          cache: "no-store",
          credentials: "same-origin",
        }),
        fetch("/api/admin/announce-log", {
          cache: "no-store",
          credentials: "same-origin",
        }),
      ]);
      const mod = (await modRes.json()) as {
        ok?: boolean;
        forcedPrivateImages?: ForcedImage[];
        moderatedPlayers?: ModeratedPlayer[];
      };
      const ann = (await annRes.json()) as {
        ok?: boolean;
        active?: { message?: string } | null;
      };
      const log = (await logRes.json()) as {
        ok?: boolean;
        periodLabel?: string;
        entries?: AnnounceLogEntry[];
      };
      if (modRes.ok && mod.ok) {
        setForcedImages(mod.forcedPrivateImages || []);
        setPlayers(mod.moderatedPlayers || []);
      }
      if (annRes.ok && ann.ok) {
        setActiveAnnounce(ann.active?.message || null);
      }
      if (logRes.ok && log.ok) {
        setAnnounceLog(log.entries || []);
        setAnnouncePeriodLabel(log.periodLabel || "");
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function publishAnnouncement(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/announcement", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: announceMsg }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "Could not publish.");
      setAnnounceMsg("");
      setMsg("Announcement published at the top of the site.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish.");
    } finally {
      setBusy(false);
    }
  }

  async function clearAnnouncement() {
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/announcement", {
        method: "DELETE",
        credentials: "same-origin",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "Could not clear.");
      setMsg("Announcement cleared.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not clear.");
    } finally {
      setBusy(false);
    }
  }

  async function sendBroadcast(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/broadcast", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: broadcastMsg }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        sent?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not broadcast.");
      }
      setBroadcastMsg("");
      setMsg(
        `Alert sent to ${data.sent ?? 0} player account${
          (data.sent ?? 0) === 1 ? "" : "s"
        }.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not broadcast.");
    } finally {
      setBusy(false);
    }
  }

  function copyAnnounceLog() {
    const lines = [
      announcePeriodLabel || "Player announcement log",
      "",
      ...announceLog.map(
        (e) =>
          `[${e.createdAt}] ${e.username} → ${e.recipientCount} subscriber(s)\n${e.message}`,
      ),
    ];
    const text = lines.join("\n\n");
    void navigator.clipboard.writeText(text).then(
      () => setMsg("Weekly player announcement log copied."),
      () => setError("Could not copy the log."),
    );
  }

  async function postModeration(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/moderation", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "Failed.");
      setMsg("Moderation applied.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed.");
    } finally {
      setBusy(false);
    }
  }

  async function revoke(body: Record<string, unknown>) {
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/moderation", {
        method: "DELETE",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "Could not revoke.");
      setMsg("Revoked.");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not revoke.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-10 border border-[var(--line)] bg-[var(--paper)]/50 p-5">
      <div>
        <h2 className="font-[family-name:var(--font-display)] text-xl tracking-wide">
          Announcements
        </h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Publishes a banner at the top of every page. Visitors can hide it on
          their device.
        </p>
        {activeAnnounce ? (
          <p className="mt-3 rounded-md border border-[var(--moss)]/30 bg-[var(--moss)]/5 px-3 py-2 text-sm text-[var(--ink)]">
            Live: {activeAnnounce}
          </p>
        ) : (
          <p className="mt-3 text-sm text-[var(--muted)]">No live announcement.</p>
        )}
        <form onSubmit={(e) => void publishAnnouncement(e)} className="mt-4 space-y-3">
          <div className="space-y-2">
            <Label htmlFor="announce-message">Message</Label>
            <textarea
              id="announce-message"
              name="message"
              value={announceMsg}
              onChange={(e) => setAnnounceMsg(e.target.value)}
              rows={3}
              maxLength={500}
              className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={busy || !announceMsg.trim()}>
              Publish banner
            </Button>
            <Button
              type="button"
              variant="secondary"
              disabled={busy || !activeAnnounce}
              onClick={() => void clearAnnouncement()}
            >
              Clear banner
            </Button>
          </div>
        </form>

        <div className="mt-8 border-t border-[var(--line)] pt-6">
          <h3 className="font-[family-name:var(--font-display)] text-lg tracking-wide">
            Alert everyone
          </h3>
          <p className="mt-2 text-sm text-[var(--muted)]">
            Sends a site Alert notification to every player account (not the
            top banner).
          </p>
          <form
            onSubmit={(e) => void sendBroadcast(e)}
            className="mt-4 space-y-3"
          >
            <div className="space-y-2">
              <Label htmlFor="broadcast-message">Alert message</Label>
              <textarea
                id="broadcast-message"
                name="broadcast"
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                rows={3}
                maxLength={500}
                className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              />
            </div>
            <Button type="submit" disabled={busy || broadcastMsg.trim().length < 4}>
              Send Alert to everyone
            </Button>
          </form>
        </div>

        <div className="mt-8 border-t border-[var(--line)] pt-6">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="font-[family-name:var(--font-display)] text-lg tracking-wide">
                Player announcement log
              </h3>
              <p className="mt-2 text-sm text-[var(--muted)]">
                {announcePeriodLabel ||
                  "Weekly log of player → subscriber announcements (Europe/Amsterdam)."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={!announceLog.length}
                onClick={() => copyAnnounceLog()}
              >
                Copy log
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => void load()}
              >
                Refresh
              </Button>
            </div>
          </div>
          {announceLog.length === 0 ? (
            <p className="mt-4 text-sm text-[var(--muted)]">
              No player announcements this week.
            </p>
          ) : (
            <ul className="mt-4 max-h-80 space-y-3 overflow-y-auto">
              {announceLog.map((e) => (
                <li
                  key={e.id}
                  className="border border-[var(--line)] bg-[var(--paper)]/70 px-3 py-2"
                >
                  <p className="text-xs text-[var(--muted)]">
                    {e.createdAt} · {e.username} · {e.recipientCount}{" "}
                    recipient{e.recipientCount === 1 ? "" : "s"}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm text-[var(--ink)]">
                    {e.message}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div>
        <h2 className="font-[family-name:var(--font-display)] text-xl tracking-wide">
          Take down a frame
        </h2>
        <p className="mt-2 text-sm text-[var(--muted)]">
          Forces the frame private for a number of days, or forever. Paste the
          frame id from its URL (`/p/...`).
        </p>
        <form
          className="mt-4 space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void postModeration({
              action: "force_private_image",
              imageId,
              days: imageForever ? undefined : Number(imageDays),
              forever: imageForever,
            });
          }}
        >
          <div className="space-y-2">
            <Label htmlFor="mod-image-id">Frame id</Label>
            <Input
              id="mod-image-id"
              name="imageId"
              value={imageId}
              onChange={(e) => setImageId(e.target.value)}
              required
            />
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-2">
              <Label htmlFor="mod-image-days">Days</Label>
              <Input
                id="mod-image-days"
                name="days"
                type="number"
                min={1}
                max={3650}
                value={imageDays}
                disabled={imageForever}
                onChange={(e) => setImageDays(e.target.value)}
              />
            </div>
            <label
              htmlFor="mod-image-forever"
              className="flex items-center gap-2 pb-2 text-sm"
            >
              <input
                id="mod-image-forever"
                name="forever"
                type="checkbox"
                checked={imageForever}
                onChange={(e) => setImageForever(e.target.checked)}
              />
              Forever
            </label>
            <Button type="submit" disabled={busy || !imageId.trim()}>
              Take down
            </Button>
          </div>
        </form>
      </div>

      <div className="grid gap-8 md:grid-cols-2">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void postModeration({
              action: "account_private",
              username: accountUser,
              days: Number(accountDays),
            });
          }}
        >
          <h2 className="font-[family-name:var(--font-display)] text-xl tracking-wide">
            Hide a player wall
          </h2>
          <p className="text-sm text-[var(--muted)]">
            Hides their public frames for up to 7 days.
          </p>
          <div className="space-y-2">
            <Label htmlFor="mod-account-user">Username</Label>
            <Input
              id="mod-account-user"
              name="targetUsername"
              autoComplete="off"
              value={accountUser}
              onChange={(e) => setAccountUser(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mod-account-days">Days (max 7)</Label>
            <Input
              id="mod-account-days"
              name="days"
              type="number"
              min={1}
              max={7}
              value={accountDays}
              onChange={(e) => setAccountDays(e.target.value)}
              required
            />
          </div>
          <Button type="submit" disabled={busy || !accountUser.trim()}>
            Hide wall
          </Button>
        </form>

        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void postModeration({
              action: "ban",
              username: banUser,
              days: Number(banDays),
            });
          }}
        >
          <h2 className="font-[family-name:var(--font-display)] text-xl tracking-wide">
            Ban a player
          </h2>
          <p className="text-sm text-[var(--muted)]">
            Blocks sign-in, uploads, and comments for a set number of days.
          </p>
          <div className="space-y-2">
            <Label htmlFor="mod-ban-user">Username</Label>
            <Input
              id="mod-ban-user"
              name="targetUsername"
              autoComplete="off"
              value={banUser}
              onChange={(e) => setBanUser(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="mod-ban-days">Days</Label>
            <Input
              id="mod-ban-days"
              name="days"
              type="number"
              min={1}
              max={3650}
              value={banDays}
              onChange={(e) => setBanDays(e.target.value)}
              required
            />
          </div>
          <Button type="submit" disabled={busy || !banUser.trim()}>
            Ban
          </Button>
        </form>
      </div>

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
      {msg ? <p className="text-sm text-[var(--moss)]">{msg}</p> : null}

      <div className="space-y-4">
        <h3 className="text-sm uppercase tracking-[0.16em] text-[var(--muted)]">
          Forced-private frames
        </h3>
        {forcedImages.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">None active.</p>
        ) : (
          <ul className="space-y-3">
            {forcedImages.map((img) => (
              <li
                key={img.id}
                className="flex flex-wrap items-center justify-between gap-3 border border-[var(--line)] px-3 py-2"
              >
                <div>
                  <p className="text-sm text-[var(--ink)]">{img.title}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {img.ownerUsername} · until {img.untilLabel}
                    {img.forcedPrivateBy ? ` · by ${img.forcedPrivateBy}` : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={busy}
                  onClick={() =>
                    void revoke({
                      action: "revoke_force_private_image",
                      imageId: img.id,
                    })
                  }
                >
                  Revoke
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-4">
        <h3 className="text-sm uppercase tracking-[0.16em] text-[var(--muted)]">
          Bans and hidden walls
        </h3>
        {players.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">None active.</p>
        ) : (
          <ul className="space-y-3">
            {players.map((p) => (
              <li
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-3 border border-[var(--line)] px-3 py-2"
              >
                <div>
                  <p className="text-sm text-[var(--ink)]">{p.username}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {p.banActive ? `Banned until ${p.banUntilLabel}` : null}
                    {p.banActive && p.accountPrivateActive ? " · " : null}
                    {p.accountPrivateActive
                      ? `Wall hidden until ${p.accountPrivateUntilLabel}`
                      : null}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {p.banActive ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() =>
                        void revoke({
                          action: "revoke_ban",
                          username: p.username,
                        })
                      }
                    >
                      Revoke ban
                    </Button>
                  ) : null}
                  {p.accountPrivateActive ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={busy}
                      onClick={() =>
                        void revoke({
                          action: "revoke_account_private",
                          username: p.username,
                        })
                      }
                    >
                      Unhide wall
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
