"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatNotificationWhen } from "@/lib/dates";

type ChatSummary = {
  id: string;
  playerUsername: string;
  adminUsername: string;
  updatedAt: string;
  preview: string;
  unread: number;
};

type ChatMessage = {
  id: string;
  authorUsername: string;
  fromAdmin: boolean;
  body: string;
  createdAt: string;
};

type Props = {
  compact?: boolean;
  block?: boolean;
  /** Auto-open when URL has ?chat=1 */
  autoOpenFromQuery?: boolean;
};

export function PlayerChatButton({
  compact = false,
  block = false,
  autoOpenFromQuery = true,
}: Props) {
  const [open, setOpen] = useState(false);
  const [chats, setChats] = useState<ChatSummary[]>([]);
  const [unread, setUnread] = useState(0);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeAdmin, setActiveAdmin] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const loadList = useCallback(async () => {
    try {
      const res = await fetch("/api/players/chats", {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        signedIn?: boolean;
        chats?: ChatSummary[];
        unread?: number;
      };
      if (!res.ok || !data.ok || !data.signedIn) {
        setVisible(false);
        setChats([]);
        setUnread(0);
        return;
      }
      const rows = data.chats || [];
      setChats(rows);
      setUnread(data.unread || 0);
      setVisible(rows.length > 0);
      if (rows.length === 0) {
        setOpen(false);
        setActiveId(null);
      }
    } catch {
      /* ignore poll errors */
    }
  }, []);

  const loadThread = useCallback(async (id: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/players/chats/${encodeURIComponent(id)}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        chat?: { adminUsername: string };
        messages?: ChatMessage[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not open chat.");
      }
      setMessages(data.messages || []);
      setActiveAdmin(data.chat?.adminUsername || null);
      setActiveId(id);
      void loadList();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not open chat.");
    }
  }, [loadList]);

  useEffect(() => {
    void loadList();
    const id = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      void loadList();
      if (open && activeId) void loadThread(activeId);
    }, 5000);
    return () => window.clearInterval(id);
  }, [loadList, loadThread, open, activeId]);

  useEffect(() => {
    if (!autoOpenFromQuery || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("chat") === "1") {
      setOpen(true);
    }
  }, [autoOpenFromQuery]);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open, activeId]);

  async function onSend(e: FormEvent) {
    e.preventDefault();
    if (!activeId || !draft.trim()) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/players/chats/${encodeURIComponent(activeId)}`,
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
      void loadList();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send.");
    } finally {
      setBusy(false);
    }
  }

  if (!visible) return null;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
          setError(null);
          if (chats.length === 1 && !activeId) {
            void loadThread(chats[0].id);
          }
        }}
        className={
          compact
            ? "relative inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--ink)]/15 text-[var(--ink)]"
            : block
              ? "relative flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm tracking-wide text-[var(--ink)]/85 transition hover:bg-[var(--wash)]/80 hover:text-[var(--moss)]"
              : "relative inline-flex items-center gap-2 rounded-md border border-[var(--moss)]/35 bg-[var(--moss)]/10 px-3 py-1.5 text-sm text-[var(--moss)] transition hover:bg-[var(--moss)]/15"
        }
        aria-label={
          unread > 0 ? `Chat with admin, ${unread} unread` : "Chat with admin"
        }
      >
        <MessageCircle
          className={compact ? "h-5 w-5" : "h-4 w-4"}
          strokeWidth={1.7}
        />
        {compact ? null : <span>Chat</span>}
        {unread > 0 ? (
          <span
            className={
              compact
                ? "absolute -right-1 -top-1 inline-flex min-w-[1.1rem] items-center justify-center rounded-sm bg-[var(--moss)] px-1 text-[10px] font-medium text-[var(--paper)]"
                : "ml-0.5 inline-flex min-w-[1.1rem] items-center justify-center rounded-sm bg-[var(--moss)] px-1 text-[10px] font-medium text-[var(--paper)]"
            }
          >
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="fixed inset-0 z-[60]" role="dialog" aria-modal>
          <button
            type="button"
            className="absolute inset-0 bg-[var(--ink)]/40"
            aria-label="Close chat"
            onClick={() => setOpen(false)}
          />
          <div
            className="absolute inset-x-0 bottom-0 mx-auto flex max-h-[88vh] w-full max-w-lg flex-col border border-[var(--line)] bg-[var(--paper)] shadow-2xl pad:inset-auto pad:left-1/2 pad:top-1/2 pad:bottom-auto pad:h-[min(36rem,86vh)] pad:w-[min(28rem,92vw)] pad:-translate-x-1/2 pad:-translate-y-1/2 pad:rounded-md"
            style={{ paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))" }}
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
              <div>
                <p className="font-[family-name:var(--font-display)] text-lg tracking-wide">
                  {activeId ? "Staff chat" : "Your chats"}
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {activeId && activeAdmin
                    ? `With ${activeAdmin}`
                    : "An admin chose to talk with you."}
                </p>
              </div>
              <div className="flex gap-2">
                {activeId ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setActiveId(null);
                      setMessages([]);
                      setActiveAdmin(null);
                    }}
                  >
                    Back
                  </Button>
                ) : null}
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setOpen(false)}
                >
                  Close
                </Button>
              </div>
            </div>

            {!activeId ? (
              <ul className="flex-1 overflow-y-auto">
                {chats.map((c) => (
                  <li key={c.id} className="border-b border-[var(--line)]">
                    <button
                      type="button"
                      onClick={() => void loadThread(c.id)}
                      className="flex w-full flex-col items-start gap-1 px-4 py-3 text-left transition hover:bg-[var(--wash)]/70"
                    >
                      <span className="flex items-center gap-2 text-sm font-medium text-[var(--ink)]">
                        {c.adminUsername}
                        <span className="rounded-sm bg-[var(--moss)]/15 px-1.5 py-0.5 text-[10px] uppercase tracking-[0.14em] text-[var(--moss)]">
                          Admin
                        </span>
                        {c.unread > 0 ? (
                          <span className="rounded-sm bg-[var(--moss)] px-1 text-[10px] text-[var(--paper)]">
                            {c.unread}
                          </span>
                        ) : null}
                      </span>
                      <span className="line-clamp-2 text-xs text-[var(--muted)]">
                        {c.preview || "No messages yet."}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <>
                <div className="flex-1 space-y-3 overflow-y-auto px-4 py-3">
                  {messages.map((m) => (
                    <div
                      key={m.id}
                      className={`max-w-[90%] rounded-md px-3 py-2 text-sm ${
                        m.fromAdmin
                          ? "bg-[var(--moss)]/10 text-[var(--ink)]"
                          : "ml-auto bg-[var(--wash)] text-[var(--ink)]"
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
                  className="border-t border-[var(--line)] px-4 py-3"
                >
                  {error ? (
                    <p className="mb-2 text-xs text-[var(--danger)]">{error}</p>
                  ) : null}
                  <Label htmlFor="player-chat-draft" className="sr-only">
                    Write a reply
                  </Label>
                  <div className="flex gap-2">
                    <textarea
                      id="player-chat-draft"
                      name="playerChatDraft"
                      autoComplete="off"
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      rows={2}
                      maxLength={4000}
                      placeholder="Write a reply…"
                      className="min-h-[2.75rem] flex-1 rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pad:text-sm"
                    />
                    <Button type="submit" disabled={busy || !draft.trim()}>
                      {busy ? "…" : "Send"}
                    </Button>
                  </div>
                </form>
              </>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}
