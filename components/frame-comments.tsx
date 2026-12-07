"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { ThumbIcon } from "@/components/thumb-icon";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { formatReleasedDate } from "@/lib/dates";
import type { PublicComment } from "@/lib/social-store";

const POLL_MS = 6000;

type Props = {
  imageId: string;
  canPinComments: boolean;
  focusCommentId?: string | null;
  onCommentCountChange?: (count: number) => void;
};

function countAll(comments: PublicComment[]): number {
  return comments.reduce((n, c) => n + 1 + c.replies.length, 0);
}

export function FrameComments({
  imageId,
  canPinComments,
  focusCommentId = null,
  onCommentCountChange,
}: Props) {
  const [comments, setComments] = useState<PublicComment[] | null>(null);
  const [signedIn, setSignedIn] = useState(false);
  const [me, setMe] = useState<string | null>(null);
  const [canPin, setCanPin] = useState(canPinComments);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [replyDraft, setReplyDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [highlightId, setHighlightId] = useState<string | null>(
    focusCommentId || null,
  );

  const applyComments = useCallback(
    (next: PublicComment[]) => {
      setComments(next);
      onCommentCountChange?.(countAll(next));
    },
    [onCommentCountChange],
  );

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(
        `/api/images/${encodeURIComponent(imageId)}/comments`,
        { cache: "no-store", credentials: "same-origin" },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        comments?: PublicComment[];
        canPin?: boolean;
        signedIn?: boolean;
        username?: string | null;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not load comments.");
      }
      applyComments(data.comments || []);
      setCanPin(Boolean(data.canPin));
      setSignedIn(Boolean(data.signedIn));
      setMe(data.username || null);
    } catch (e) {
      setComments([]);
      setError(e instanceof Error ? e.message : "Could not load comments.");
    }
  }, [imageId, applyComments]);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(id);
  }, [load]);

  useEffect(() => {
    setHighlightId(focusCommentId || null);
  }, [focusCommentId]);

  useEffect(() => {
    if (!highlightId || !comments) return;
    const el = document.getElementById(`comment-${highlightId}`);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    const clear = window.setTimeout(() => setHighlightId(null), 4500);
    return () => window.clearTimeout(clear);
  }, [highlightId, comments]);

  async function postComment(body: string, parentId?: string | null) {
    const text = body.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/images/${encodeURIComponent(imageId)}/comments`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ body: text, parentId: parentId || null }),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        comments?: PublicComment[];
        needLogin?: boolean;
        error?: string;
      };
      if (res.status === 401 || data.needLogin) {
        window.location.href = "/players/login";
        return;
      }
      if (!res.ok || !data.ok || !data.comments) {
        throw new Error(data.error || "Could not post comment.");
      }
      applyComments(data.comments);
      if (parentId) {
        setReplyTo(null);
        setReplyDraft("");
      } else {
        setDraft("");
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not post comment.");
    } finally {
      setBusy(false);
    }
  }

  async function onLikeComment(commentId: string) {
    if (!signedIn) {
      window.location.href = "/players/login";
      return;
    }
    try {
      const res = await fetch(
        `/api/comments/${encodeURIComponent(commentId)}/like`,
        { method: "POST", credentials: "same-origin" },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        likeCount?: number;
        likedByMe?: boolean;
        needLogin?: boolean;
      };
      if (res.status === 401 || data.needLogin) {
        window.location.href = "/players/login";
        return;
      }
      if (!res.ok || !data.ok || !comments) return;
      const patch = (list: PublicComment[]): PublicComment[] =>
        list.map((c) => {
          if (c.id === commentId) {
            return {
              ...c,
              likeCount: data.likeCount ?? c.likeCount,
              likedByMe: Boolean(data.likedByMe),
            };
          }
          return {
            ...c,
            replies: patch(c.replies),
          };
        });
      setComments(patch(comments));
    } catch {
      /* ignore */
    }
  }

  async function onPin(commentId: string, pinned: boolean) {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/comments/${encodeURIComponent(commentId)}/pin`,
        {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pinned }),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        comments?: PublicComment[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.comments) {
        throw new Error(data.error || "Could not update pin.");
      }
      applyComments(data.comments);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update pin.");
    } finally {
      setBusy(false);
    }
  }

  async function onDelete(commentId: string) {
    const ok = window.confirm("Delete this comment?");
    if (!ok) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/comments/${encodeURIComponent(commentId)}`,
        { method: "DELETE", credentials: "same-origin" },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        comments?: PublicComment[];
        error?: string;
      };
      if (!res.ok || !data.ok || !data.comments) {
        throw new Error(data.error || "Could not delete comment.");
      }
      applyComments(data.comments);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete comment.");
    } finally {
      setBusy(false);
    }
  }

  function onSubmitTop(e: FormEvent) {
    e.preventDefault();
    void postComment(draft);
  }

  function renderComment(c: PublicComment, isReply = false) {
    const ownComment =
      Boolean(me) &&
      me!.trim().toLowerCase() === c.authorUsername.trim().toLowerCase();
    const canDelete = Boolean(canPin || ownComment);
    const likeLocked = ownComment && !c.likedByMe;

    const focused = highlightId === c.id;

    return (
      <li
        key={c.id}
        id={`comment-${c.id}`}
        className={[
          isReply
            ? "border-l border-[var(--line)] pl-4"
            : "border-t border-[var(--line)] pt-4 first:border-t-0 first:pt-0",
          focused
            ? "rounded-md bg-[var(--moss)]/10 ring-1 ring-[var(--moss)]/40 transition"
            : "",
        ]
          .filter(Boolean)
          .join(" ")}
      >
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <UserAvatar
            username={c.authorUsername}
            avatarUrl={`/api/avatars/${encodeURIComponent(c.authorUsername)}`}
            size="sm"
          />
          <Link
            href={`/u/${encodeURIComponent(c.authorUsername)}`}
            className="text-sm font-medium text-[var(--moss)] underline-offset-4 hover:underline"
          >
            {c.authorUsername}
          </Link>
          <time
            dateTime={c.createdAt}
            className="text-xs text-[var(--muted)]"
          >
            {formatReleasedDate(c.createdAt)}
          </time>
          {c.pinned ? (
            <span className="text-xs uppercase tracking-[0.14em] text-[var(--moss)]">
              Pinned
            </span>
          ) : null}
        </div>
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]/90">
          {c.body}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => {
              if (likeLocked) return;
              void onLikeComment(c.id);
            }}
            disabled={likeLocked}
            title={
              likeLocked ? "You cannot like your own comment" : undefined
            }
            className={`inline-flex items-center gap-1 text-xs tracking-wide transition hover:text-[var(--moss)] disabled:opacity-60 ${
              c.likedByMe ? "text-[var(--moss)]" : "text-[var(--muted)]"
            }`}
            aria-pressed={c.likedByMe}
            aria-label={
              likeLocked
                ? "You cannot like your own comment"
                : c.likedByMe
                  ? "Remove like"
                  : "Like comment"
            }
          >
            <ThumbIcon filled={c.likedByMe} className="h-3.5 w-3.5" />
            {c.likeCount}
          </button>
          {!isReply ? (
            <button
              type="button"
              onClick={() => {
                setReplyTo(replyTo === c.id ? null : c.id);
                setReplyDraft("");
              }}
              className="text-xs text-[var(--muted)] underline-offset-4 hover:text-[var(--moss)] hover:underline"
            >
              Reply
            </button>
          ) : null}
          {canPin && !isReply ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onPin(c.id, !c.pinned)}
              className="text-xs text-[var(--muted)] underline-offset-4 hover:text-[var(--moss)] hover:underline disabled:opacity-60"
            >
              {c.pinned ? "Unpin" : "Pin"}
            </button>
          ) : null}
          {canDelete ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => void onDelete(c.id)}
              className="text-xs text-[var(--danger)] underline-offset-4 hover:underline disabled:opacity-60"
            >
              Delete
            </button>
          ) : null}
        </div>

        {replyTo === c.id ? (
          <form
            className="mt-3 space-y-2"
            onSubmit={(e) => {
              e.preventDefault();
              void postComment(replyDraft, c.id);
            }}
          >
            <Label htmlFor={`reply-${c.id}`} className="sr-only">
              Reply to {c.authorUsername}
            </Label>
            <textarea
              id={`reply-${c.id}`}
              name="reply"
              value={replyDraft}
              onChange={(e) => setReplyDraft(e.target.value)}
              rows={2}
              maxLength={2000}
              placeholder={`Reply to ${c.authorUsername}…`}
              className="flex min-h-[64px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <div className="flex flex-wrap gap-2">
              <Button type="submit" size="sm" disabled={busy || !replyDraft.trim()}>
                {busy ? "Posting…" : "Post reply"}
              </Button>
              <Button
                type="button"
                size="sm"
                variant="secondary"
                onClick={() => {
                  setReplyTo(null);
                  setReplyDraft("");
                }}
              >
                Cancel
              </Button>
            </div>
          </form>
        ) : null}

        {c.replies.length > 0 ? (
          <ul className="mt-4 space-y-4">
            {c.replies.map((r) => renderComment(r, true))}
          </ul>
        ) : null}
      </li>
    );
  }

  return (
    <section className="mt-12 border-t border-[var(--line)] pt-10">
      <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-[var(--ink)]">
        Comments
      </h2>
      <p className="mt-2 text-sm text-[var(--muted)]">
        Leave a note on this frame. The artwork owner can pin a top-level
        comment.
      </p>

      {error ? (
        <p className="mt-4 text-sm text-[var(--danger)]">{error}</p>
      ) : null}

      {signedIn ? (
        <form onSubmit={onSubmitTop} className="mt-6 space-y-3">
          <Label htmlFor="frame-comment" className="sr-only">
            Write a comment
          </Label>
          <textarea
            id="frame-comment"
            name="comment"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder="Write a comment…"
            className="flex min-h-[88px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
          <Button type="submit" disabled={busy || !draft.trim()}>
            {busy ? "Posting…" : "Post comment"}
          </Button>
        </form>
      ) : (
        <p className="mt-6 text-sm text-[var(--muted)]">
          <Link
            href="/players/login"
            className="text-[var(--moss)] underline underline-offset-4"
          >
            Sign in
          </Link>{" "}
          to comment or like.
        </p>
      )}

      {comments === null ? (
        <p className="mt-8 animate-pulse text-sm text-[var(--muted)]">
          Loading comments…
        </p>
      ) : comments.length === 0 ? (
        <p className="mt-8 text-sm text-[var(--muted)]">
          No comments yet. Be the first.
        </p>
      ) : (
        <ul className="mt-8 space-y-5">
          {comments.map((c) => renderComment(c))}
        </ul>
      )}
    </section>
  );
}
