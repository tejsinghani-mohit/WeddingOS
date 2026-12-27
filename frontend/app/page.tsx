"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, ShieldCheck, Users, LockKeyhole, LogOut } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { APP_BASE_PATH } from "@/lib/config";

type PortalState = "checking" | "signed_out" | "admin" | "error";

export default function HomePage() {
  const router = useRouter();
  const [portalState, setPortalState] = useState<PortalState>("checking");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<"google" | "password" | null>(null);

  const routeAuthenticatedUser = useCallback(async (userId: string, metadata: Record<string, unknown>) => {
    setError("");
    const authName =
      (typeof metadata.full_name === "string" && metadata.full_name) ||
      (typeof metadata.name === "string" && metadata.name) ||
      (typeof metadata.display_name === "string" && metadata.display_name) ||
      "";

    const { data: admin, error: adminError } = await supabase
      .from("users")
      .select("full_name,role,is_active")
      .eq("id", userId)
      .maybeSingle();

    if (adminError) {
      setPortalState("error");
      setError(`Unable to verify administrator access: ${adminError.message}`);
      return;
    }

    if (admin) {
      if (!admin.is_active) {
        setPortalState("error");
        setError("This administrator account is inactive. Please contact the super-admin.");
        return;
      }
      setFullName(admin.full_name || authName);
      setPortalState("admin");
      return;
    }

    const { data: guest, error: guestError } = await supabase
      .from("guest_users")
      .select("full_name,is_active")
      .eq("id", userId)
      .maybeSingle();

    if (guestError) {
      setPortalState("error");
      setError(`Unable to verify guest access: ${guestError.message}. Apply the guest authentication migration in Supabase.`);
      return;
    }

    if (guest?.is_active) {
      router.replace("/guests/");
      return;
    }

    setPortalState("error");
    setError("Your account is authenticated, but it has not been registered as a WeddingOS administrator or guest. Please contact the wedding organisers.");
  }, [router]);

  useEffect(() => {
    let alive = true;

    async function initialise() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!alive) return;
      if (!session) {
        setPortalState("signed_out");
        return;
      }
      setEmail(session.user.email ?? "");
      await routeAuthenticatedUser(session.user.id, session.user.user_metadata ?? {});
    }

    void initialise();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive || event === "INITIAL_SESSION") return;
      if (!session) {
        setPortalState("signed_out");
        setFullName("");
      } else {
        setEmail(session.user.email ?? "");
        window.setTimeout(() => {
          if (alive) void routeAuthenticatedUser(session.user.id, session.user.user_metadata ?? {});
        }, 0);
      }
    });

    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, [routeAuthenticatedUser]);

  async function signInWithGoogle() {
    setError("");
    setBusy("google");
    const redirectTo = `${window.location.origin}${APP_BASE_PATH}/`;
    const { error: signInError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (signInError) {
      setError(signInError.message);
      setBusy(null);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy("password");
    const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password });
    if (signInError) {
      setError(signInError.message);
      setBusy(null);
      return;
    }
    if (data.user) await routeAuthenticatedUser(data.user.id, data.user.user_metadata ?? {});
    setBusy(null);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setPortalState("signed_out");
    setFullName("");
    setError("");
  }

  if (portalState === "checking") {
    return <main className="grid min-h-screen place-items-center text-sm" style={{ color: "var(--muted)" }}>Checking your WeddingOS access…</main>;
  }

  if (portalState === "admin") {
    return (
      <main className="grid min-h-screen place-items-center px-5 py-12">
        <div className="w-full max-w-2xl">
          <div className="mb-10 text-center">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl" style={{ background: "var(--soft)", color: "var(--gold)" }}><Heart size={26} /></div>
            <h1 className="text-3xl font-semibold">Welcome{fullName ? `, ${fullName.split(" ")[0]}` : ""}</h1>
            <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Choose where you would like to go.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <button onClick={() => router.push("/admin/")} className="rounded-2xl border bg-white p-6 text-left transition hover:shadow-md" style={{ borderColor: "var(--line)" }}>
              <ShieldCheck size={25} style={{ color: "var(--gold)" }} />
              <h2 className="mt-4 text-lg font-semibold">Admin portal</h2>
              <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Manage guests, events, accommodation and wedding operations.</p>
              <span className="mt-5 inline-block text-sm font-semibold">Open admin portal →</span>
            </button>
            <button onClick={() => router.push("/guests/")} className="rounded-2xl border bg-white p-6 text-left transition hover:shadow-md" style={{ borderColor: "var(--line)" }}>
              <Users size={25} style={{ color: "var(--gold)" }} />
              <h2 className="mt-4 text-lg font-semibold">Guest portal</h2>
              <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Preview the guest experience and invitation journey.</p>
              <span className="mt-5 inline-block text-sm font-semibold">Open guest portal →</span>
            </button>
          </div>
          <div className="mt-6 text-center">
            <button onClick={signOut} className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm"><LogOut size={15} /> Sign out</button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <div className="w-full max-w-md rounded-3xl border bg-white p-8 shadow-sm" style={{ borderColor: "var(--line)" }}>
        <div className="mb-8 flex items-center gap-3">
          <div className="grid h-12 w-12 place-items-center rounded-2xl" style={{ background: "var(--soft)", color: "var(--gold)" }}><Heart size={22} /></div>
          <div><div className="text-xl font-semibold">WeddingOS</div><div className="text-xs tracking-widest" style={{ color: "var(--muted)" }}>WEDDING COMMAND CENTRE</div></div>
        </div>
        <h1 className="text-2xl font-semibold">Welcome</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Sign in to access your wedding workspace.</p>
        <button type="button" onClick={signInWithGoogle} disabled={busy !== null} className="mt-7 flex w-full items-center justify-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold disabled:opacity-60" style={{ borderColor: "var(--line)", color: "var(--ink)", background: "white" }}>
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
          <label className="block text-sm font-medium">Email address
            <input required type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" style={{ borderColor: "var(--line)" }} />
          </label>
          <label className="block text-sm font-medium">Password
            <input required type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" style={{ borderColor: "var(--line)" }} />
          </label>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          <button type="submit" disabled={busy !== null} className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60" style={{ background: "var(--ink)" }}>
            <LockKeyhole size={16} />{busy === "password" ? "Signing in…" : "Sign in with email"}
          </button>
        </form>
        <p className="mt-6 text-center text-xs" style={{ color: "var(--muted)" }}>Access is limited to registered wedding administrators and invited guests.</p>
        {portalState === "error" && error && <p role="alert" className="mt-4 rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">{error}</p>}
      </div>
    </main>
  );
}
