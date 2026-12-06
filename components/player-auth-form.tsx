"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FORGOT_PASSWORD_HINT } from "@/lib/player-auth-public";

type Mode = "login" | "register";

export function PlayerAuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setHint(null);
    try {
      const res = await fetch(
        mode === "login" ? "/api/players/login" : "/api/players/register",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            username: username.trim(),
            password,
          }),
        },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        hint?: string;
      };
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not continue.");
        setHint(data.hint || (mode === "login" ? FORGOT_PASSWORD_HINT : null));
        setBusy(false);
        return;
      }
      router.push("/players/desk");
      router.refresh();
    } catch {
      setError("Could not reach the gallery. Try again.");
      setBusy(false);
    }
  }

  return (
    <form onSubmit={(e) => void onSubmit(e)} className="mx-auto w-full max-w-md space-y-5">
      <div className="space-y-2">
        <Label htmlFor="player-username">Username</Label>
        <Input
          id="player-username"
          name="username"
          autoComplete="username"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          required
          minLength={3}
          maxLength={32}
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="player-password">Password</Label>
        <Input
          id="player-password"
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={4}
        />
      </div>
      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
      {hint ? <p className="text-sm text-[var(--muted)]">{hint}</p> : null}
      <Button type="submit" className="w-full" disabled={busy}>
        {busy
          ? "Working…"
          : mode === "login"
            ? "Sign in"
            : "Create account"}
      </Button>
      <p className="text-sm text-[var(--muted)]">
        {mode === "login" ? (
          <>
            No account yet?{" "}
            <Link href="/players/register" className="underline underline-offset-4">
              Create one
            </Link>
          </>
        ) : (
          <>
            Already have an account?{" "}
            <Link href="/players/login" className="underline underline-offset-4">
              Sign in
            </Link>
          </>
        )}
      </p>
      {mode === "login" ? (
        <p className="text-xs leading-relaxed text-[var(--muted)]">
          {FORGOT_PASSWORD_HINT}
        </p>
      ) : null}
    </form>
  );
}
