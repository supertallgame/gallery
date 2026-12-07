"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

type Props = {
  creatorUsername: string;
};

export function SubscribeButton({ creatorUsername }: Props) {
  const router = useRouter();
  const [signedIn, setSignedIn] = useState(false);
  const [me, setMe] = useState<string | null>(null);
  const [subscribed, setSubscribed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch(
        `/api/players/subscribe?creator=${encodeURIComponent(creatorUsername)}`,
        { cache: "no-store", credentials: "same-origin" },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        signedIn?: boolean;
        subscribed?: boolean;
        me?: string;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not load subscription.");
      }
      setSignedIn(Boolean(data.signedIn));
      setMe(data.me || null);
      setSubscribed(Boolean(data.subscribed));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load subscription.");
    } finally {
      setLoading(false);
    }
  }, [creatorUsername]);

  useEffect(() => {
    void load();
  }, [load]);

  const isSelf = Boolean(
    me &&
      me.trim().toLowerCase() === creatorUsername.trim().toLowerCase(),
  );

  async function onToggle() {
    if (!signedIn) {
      router.push("/players/login");
      return;
    }
    if (busy || isSelf) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/players/subscribe", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creator: creatorUsername }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        subscribed?: boolean;
        needLogin?: boolean;
        error?: string;
      };
      if (res.status === 401 || data.needLogin) {
        router.push("/players/login");
        return;
      }
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not update subscription.");
      }
      setSubscribed(Boolean(data.subscribed));
    } catch (e) {
      setError(
        e instanceof Error ? e.message : "Could not update subscription.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (loading || isSelf) return null;

  return (
    <div className="mt-5">
      <button
        type="button"
        disabled={busy}
        onClick={() => void onToggle()}
        className={`inline-flex items-center border px-4 py-2 text-sm tracking-wide transition disabled:opacity-60 ${
          subscribed
            ? "border-[var(--moss)] bg-[var(--moss)]/10 text-[var(--moss)]"
            : "border-[var(--ink)]/25 text-[var(--ink)] hover:border-[var(--moss)] hover:text-[var(--moss)]"
        }`}
      >
        {busy
          ? "Saving…"
          : subscribed
            ? "Unsubscribe"
            : signedIn
              ? "Subscribe"
              : "Sign in to subscribe"}
      </button>
      <p className="mt-2 max-w-sm text-xs leading-relaxed text-[var(--muted)]">
        {subscribed
          ? "You’re subscribed — Alerts will mention new frames. Tap Unsubscribe to stop."
          : "Get a site notification when they hang a new frame (while you’re signed in)."}
      </p>
      {error ? (
        <p className="mt-2 text-xs text-[var(--danger)]">{error}</p>
      ) : null}
    </div>
  );
}
