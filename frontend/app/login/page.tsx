"use client";

import { FormEvent, useState } from "react";
import { Heart, LockKeyhole } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { APP_BASE_PATH } from "@/lib/config";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    try {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) throw signInError;
      window.location.assign(`${APP_BASE_PATH}/`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in");
    } finally {
      setBusy(false);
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
            <div className="text-xs tracking-widest" style={{ color: "var(--muted)" }}>FAMILY ADMIN PORTAL</div>
          </div>
        </div>
        <h1 className="text-2xl font-semibold">Welcome back</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>
          Sign in to manage your family’s wedding workspace.
        </p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block text-sm font-medium">
            Email address
            <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" style={{ borderColor: "var(--line)" }} />
          </label>
          <label className="block text-sm font-medium">
            Password
            <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" style={{ borderColor: "var(--line)" }} />
          </label>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy} className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60" style={{ background: "var(--ink)" }}>
            <LockKeyhole size={16} />{busy ? "Signing in…" : "Sign in securely"}
          </button>
        </form>
        <p className="mt-6 text-center text-xs" style={{ color: "var(--muted)" }}>
          Access is limited to authorised wedding administrators.
        </p>
      </div>
    </main>
  );
}
