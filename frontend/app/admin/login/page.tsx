"use client";

import { FormEvent, useState } from "react";
import { Heart, LockKeyhole } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { APP_BASE_PATH } from "@/lib/config";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"google" | "password" | null>(null);

  async function signInWithGoogle() {
    setError("");
    setBusy("google");
    try {
      const redirectTo = `${window.location.origin}${APP_BASE_PATH}/admin/`;
      const { error: signInError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (signInError) throw signInError;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to start Google sign-in");
      setBusy(null);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy("password");
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) throw signInError;
      window.location.assign(`${APP_BASE_PATH}/admin/`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in");
      setBusy(null);
    }
  }

  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border bg-white p-8 shadow-sm" style={{ borderColor: "var(--line)" }}>
        <div className="mb-8 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl" style={{ background: "var(--soft)", color: "var(--gold)" }}>
            <Heart size={22} />
          </div>
          <div>
            <div className="text-xl font-semibold">WeddingOS</div>
            <div className="text-xs tracking-widest" style={{ color: "var(--muted)" }}>ADMIN PORTAL</div>
          </div>
        </div>
        <h1 className="text-2xl font-semibold">Welcome back</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
          Sign in to manage your family’s wedding workspace.
        </p>

        <button
          type="button"
          onClick={signInWithGoogle}
          disabled={busy !== null}
          className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold disabled:opacity-60"
          style={{ borderColor: "var(--line)", color: "var(--ink)", background: "white" }}
        >
          <svg aria-hidden="true" viewBox="0 0 48 48" className="h-5 w-5">
            <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5Z" />
            <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.9c-.58 2.96-2.25 5.48-4.73 7.18l7.62 5.91c4.45-4.11 7.19-10.17 7.19-17.56Z" />
            <path fill="#FBBC05" d="M10.53 28.59A14.4 14.4 0 0 1 9.75 24c0-1.59.27-3.13.76-4.59l-7.98-6.19A23.9 23.9 0 0 0 0 24c0 3.87.93 7.53 2.56 10.78l7.97-6.19Z" />
            <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.9-5.89l-7.62-5.91c-2.11 1.41-4.81 2.25-8.28 2.25-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48Z" />
          </svg>
          {busy === "google" ? "Connecting to Google…" : "Continue with Google"}
        </button>

        <div className="my-6 flex items-center gap-3">
          <div className="h-px flex-1" style={{ background: "var(--line)" }} />
          <span className="text-xs" style={{ color: "var(--muted)" }}>OR CONTINUE WITH EMAIL</span>
          <div className="h-px flex-1" style={{ background: "var(--line)" }} />
        </div>

        <form onSubmit={submit} className="space-y-4">
          <label className="block text-sm font-medium">
            Email address
            <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" style={{ borderColor: "var(--line)" }} />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" style={{ borderColor: "var(--line)" }} />
          </label>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy !== null} className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60" style={{ background: "var(--ink)" }}>
            <LockKeyhole size={16} />{busy === "password" ? "Signing in…" : "Sign in with email"}
          </button>
        </form>
        <p className="mt-6 text-center text-xs" style={{ color: "var(--muted)" }}>
          Access is limited to authorised wedding administrators.
        </p>
      </div>
    </main>
  );
}
