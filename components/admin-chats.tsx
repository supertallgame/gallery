"use client";

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatNotificationWhen } from "@/lib/dates";

type PlayerOption = { id: string; username: string };

type ChatSummary = {
  id: string;
  playerUsername: string;
  adminUsername: string;
  updatedAt: string;
  closedAt: string | null;
  preview: string;
  unread: number;
  messageCount: number;
};

type ChatMessage = {
  id: string;
  authorUsername: string;
  fromAdmin: boolean;
  body: string;
  createdAt: string;
};

export function AdminChats() {
  const [players, setPlayers] = useState<PlayerOption[]>([]);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [me, setMe] = useState<string | null>(null);
  const [playerUsername, setPlayerUsername] = useState("");
  const [opening, setOpening] = useState("");
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activePlayer, setActivePlayer] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showClosed, setShowClosed] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const chatTargets = useMemo(() => {
    if (!me) return players;
    const key = me.trim().toLowerCase();
    return players.filter((p) => p.username.trim().toLowerCase() !== key);
  }, [players, me]);

  const loadPlayers = useCallback(async () => {
    try {
      const [playersRes, meRes] = await Promise.all([
        fetch("/api/admin/players", { cache: "no-store" }),
        fetch("/api/admin/me", { cache: "no-store", credentials: "same-origin" }),
      ]);
      const data = (await playersRes.json()) as {
        ok?: boolean;
        players?: PlayerOption[];
      };
      const meData = (await meRes.json()) as {
        admin?: boolean;
        username?: string | null;
      };
      if (playersRes.ok && data.ok) setPlayers(data.players || []);
      if (meRes.ok && meData.username) setMe(meData.username);
    } catch {
      /* ignore */
    }
  }, []);

  const loadChats = useCallback(async () => {
    try {
      const qs = showClosed ? "?closed=1" : "";
      const res = await fetch(`/api/admin/chats${qs}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        chats?: ChatSummary[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not load chats.");
      }
      setChats(data.chats || []);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load chats.");
    }
  }, [showClosed]);

  const loadThread = useCallback(async (id: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/admin/chats/${encodeURIComponent(id)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        chat?: { playerUsername: string; closedAt: string | null };
        messages?: ChatMessage[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not open chat.");
      }
      setActiveId(id);
      setActivePlayer(data.chat?.playerUsername || null);
      setMessages(data.messages || []);
      void loadChats();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open chat.");
    }
  }, [loadChats]);

  useEffect(() => {
    void loadPlayers();
    void loadChats();
  }, [loadPlayers, loadChats]);

  useEffect(() => {
    if (!activeId) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      void loadThread(activeId);
    }, 5000);
    return () => window.clearInterval(id);
  }, [activeId, loadThread]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, activeId]);

  async function onStart(e: FormEvent) {
    e.preventDefault();
    if (!playerUsername.trim()) {
      setError("Choose a player first.");
      return;
    }
    if (
      me &&
      playerUsername.trim().toLowerCase() === me.trim().toLowerCase()
    ) {
      setError("You cannot open a staff chat with yourself.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/chats", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          playerUsername,
          message: opening,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        chat?: { id: string };
        error?: string;
      };
      if (!res.ok || !data.ok || !data.chat) {
        throw new Error(data.error || "Could not start chat.");
      }
      setOpening("");
      await loadChats();
      await loadThread(data.chat.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start chat.");
    } finally {
      setBusy(false);
    }
  }

  async function onSend(e: FormEvent) {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/admin/chats/${encodeURIComponent(activeId)}`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: draft }),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        message?: ChatMessage;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.message) {
        throw new Error(data.error || "Could not send.");
      }
      setDraft("");
      setMessages((prev) => [...prev, data.message!]);
      void loadChats();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send.");
    } finally {
      setBusy(false);
    }
  }

  async function onCloseChat(close: boolean) {
    if (!activeId) return;
    setBusy(true);
    try {
      const res = await fetch(
        `/api/admin/chats/${encodeURIComponent(activeId)}`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(close ? { close: true } : { reopen: true }),
        },
      );
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not update chat.");
      }
      if (close) {
        setActiveId(null);
        setMessages([]);
        setActivePlayer(null);
      }
      await loadChats();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update chat.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="space-y-4 border border-[var(--line)] bg-[var(--paper)]/80 p-5">
      <div>
        <p className="font-[family-name:var(--font-display)] text-lg tracking-wide">
          Staff chats
        </p>
        <p className="mt-1 text-sm text-[var(--muted)]">
          Start a chat with a player. They get a Chat button and see your Admin
          tag on every staff message.
        </p>
      </div>

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

      <form onSubmit={onStart} className="space-y-3 border border-[var(--line)] p-4">
        <div className="space-y-2">
          <Label htmlFor="chat-player">Player</Label>
          <select
            id="chat-player"
            name="chatPlayer"
            autoComplete="off"
            value={playerUsername}
            onChange={(e) => setPlayerUsername(e.target.value)}
            required
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="">Choose a player…</option>
            {chatTargets.map((p) => (
              <option key={p.id} value={p.username}>
                {p.username}
              </option>
            ))}
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="chat-opening">Opening message (optional)</Label>
          <Input
            id="chat-opening"
            name="chatOpening"
            autoComplete="off"
            value={opening}
            onChange={(e) => setOpening(e.target.value)}
            placeholder="Hi — we need to talk about…"
            maxLength={4000}
          />
        </div>
        <Button type="submit" disabled={busy || !playerUsername}>
          {busy ? "Starting…" : "Start chat"}
        </Button>
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs uppercase tracking-[0.16em] text-[var(--muted)]">
          Threads
        </p>
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setShowClosed((v) => !v)}
        >
          {showClosed ? "Hide closed" : "Show closed"}
        </Button>
      </div>

      <div className="grid gap-4 pad:grid-cols-2">
        <ul className="max-h-80 space-y-2 overflow-y-auto">
          {chats.length === 0 ? (
            <li className="text-sm text-[var(--muted)]">No chats yet.</li>
          ) : (
            chats.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => void loadThread(c.id)}
                  className={`w-full rounded-md border px-3 py-2 text-left transition ${
                    activeId === c.id
                      ? "border-[var(--moss)] bg-[var(--moss)]/10"
                      : "border-[var(--line)] hover:bg-[var(--wash)]/60"
                  }`}
                >
                  <span className="flex items-center justify-between gap-2 text-sm font-medium">
                    {c.playerUsername}
                    {c.unread > 0 ? (
                      <span className="rounded-sm bg-[var(--moss)] px-1 text-[10px] text-[var(--paper)]">
                        {c.unread}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-1 line-clamp-2 block text-xs text-[var(--muted)]">
                    {c.closedAt ? "Closed · " : ""}
                    {c.preview || "No messages yet."}
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>

        <div className="flex min-h-[16rem] flex-col border border-[var(--line)]">
          {!activeId ? (
            <p className="m-auto px-4 text-center text-sm text-[var(--muted)]">
              Select a thread or start a new chat.
            </p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--line)] px-3 py-2">
                <p className="text-sm font-medium text-[var(--ink)]">
                  Chat with {activePlayer}
                </p>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={busy}
                  onClick={() => void onCloseChat(true)}
                >
                  Close chat
                </Button>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto px-3 py-3">
                {messages.map((m) => (
                  <div
                    key={m.id}
                    className={`max-w-[92%] rounded-md px-3 py-2 text-sm ${
                      m.fromAdmin
                        ? "ml-auto bg-[var(--moss)]/10"
                        : "bg-[var(--wash)]"
                    }`}
                  >
                    <div className="mb-1 flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-[var(--moss)]">
                        {m.authorUsername}
                      </span>
                      {m.fromAdmin ? (
                        <span className="rounded-sm bg-[var(--moss)] px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[var(--paper)]">
                          Admin
                        </span>
                      ) : null}
                      <span className="text-[10px] text-[var(--muted)]">
                        {formatNotificationWhen(m.createdAt)}
                      </span>
                    </div>
                    <p className="whitespace-pre-wrap leading-relaxed">
                      {m.body}
                    </p>
                  </div>
                ))}
                <div ref={bottomRef} />
              </div>
              <form
                onSubmit={onSend}
                className="border-t border-[var(--line)] px-3 py-3"
              >
                <Label htmlFor="admin-chat-draft" className="sr-only">
                  Message as admin
                </Label>
                <div className="flex gap-2">
                  <textarea
                    id="admin-chat-draft"
                    name="adminChatDraft"
                    autoComplete="off"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    rows={2}
                    maxLength={4000}
                    placeholder="Message as admin…"
                    className="min-h-[2.75rem] flex-1 rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <Button type="submit" disabled={busy || !draft.trim()}>
                    Send
                  </Button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </section>
  );
}
