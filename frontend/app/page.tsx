"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, ShieldCheck, Users, LogOut, LockKeyhole } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { APP_BASE_PATH } from "@/lib/config";
import { AccessRequestPanel } from "@/components/AccessRequests";

type View = "checking" | "signed_out" | "admin" | "request" | "error";

export default function HomePage() {
  const router = useRouter();
  const [view, setView] = useState<View>("checking");
  const [userId, setUserId] = useState("");
  const [adminRole, setAdminRole] = useState("");
  const [adminSide, setAdminSide] = useState<string | null>(null);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState<"google" | "password" | "signup" | null>(null);
  const [mode, setMode] = useState<"signin" | "signup">("signin");

  const routeAuthenticatedUser = useCallback(async (id: string, metadata: Record<string, unknown>) => {
    setError("");
    setUserId(id);
    const authName = (typeof metadata.full_name === "string" && metadata.full_name) ||
      (typeof metadata.name === "string" && metadata.name) ||
      (typeof metadata.display_name === "string" && metadata.display_name) || "";

    const { data: admin, error: adminError } = await supabase.from("users")
      .select("full_name,role,side,is_active").eq("id", id).maybeSingle();
    if (adminError) { setView("error"); setError(adminError.message); return; }
    if (admin) {
      if (!admin.is_active) { setView("error"); setError("This administrator account is inactive. Contact the super-admin."); return; }
      setFullName(admin.full_name || authName);
      setAdminRole(admin.role);
      setAdminSide(admin.side ?? null);
      setView("admin");
      return;
    }

    const { data: guest, error: guestError } = await supabase.from("guest_users")
      .select("full_name,is_active").eq("id", id).maybeSingle();
    if (guestError) { setView("error"); setError(guestError.message); return; }
    if (guest?.is_active) { router.replace("/guests/"); return; }

    setFullName(authName);
    setView("request");
  }, [router]);

  useEffect(() => {
    let alive = true;
    async function initialise() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!alive) return;
      if (!session) { setView("signed_out"); return; }
      setEmail(session.user.email ?? "");
      await routeAuthenticatedUser(session.user.id, session.user.user_metadata ?? {});
    }
    void initialise();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (!alive || event === "INITIAL_SESSION") return;
      if (!session) {
        setView("signed_out");
        setUserId("");
        setEmail("");
        setPassword("");
        setFullName("");
      }
      else {
        setEmail(session.user.email ?? "");
        window.setTimeout(() => { if (alive) void routeAuthenticatedUser(session.user.id, session.user.user_metadata ?? {}); }, 0);
      }
    });
    return () => { alive = false; subscription.unsubscribe(); };
  }, [routeAuthenticatedUser]);

  async function googleSignIn() {
    setError(""); setBusy("google");
    const { error: authError } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}${APP_BASE_PATH}/` },
    });
    if (authError) { setError(authError.message); setBusy(null); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setError(""); setNotice("");
    setBusy(mode === "signup" ? "signup" : "password");
    if (mode === "signup") {
      const { data, error: authError } = await supabase.auth.signUp({
        email, password, options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}${APP_BASE_PATH}/` },
      });
      if (authError) setError(authError.message);
      else if (data.session && data.user) await routeAuthenticatedUser(data.user.id, data.user.user_metadata ?? {});
      else setNotice("Account created. Check your email to confirm your address, then sign in to request wedding access.");
    } else {
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email, password });
      if (authError) setError(authError.message);
      else if (data.user) await routeAuthenticatedUser(data.user.id, data.user.user_metadata ?? {});
    }
    setBusy(null);
  }

  async function signOut() {
    await supabase.auth.signOut();
    setView("signed_out");
    setUserId("");
    setEmail("");
    setPassword("");
    setFullName("");
    setError("");
    setNotice("");
  }

  if (view === "checking") return <main className="grid min-h-screen place-items-center text-sm" style={{ color: "var(--muted)" }}>Checking your WeddingOS access…</main>;

  if (view === "admin") return (
    <main className="grid min-h-screen place-items-center px-5 py-12">
      <div className="w-full max-w-3xl">
        <div className="mb-10 text-center"><div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl" style={{ background: "var(--soft)", color: "var(--gold)" }}><Heart size={26} /></div><h1 className="text-3xl font-semibold">Welcome{fullName ? `, ${fullName.split(" ")[0]}` : ""}</h1><p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Choose the workspace you want to open.</p></div>
        {adminRole === "super_admin" ? (
          <div className="grid gap-4 sm:grid-cols-2">
            <button onClick={() => router.push("/admin/?mode=super")} className="rounded-2xl border bg-white p-6 text-left transition hover:shadow-md sm:col-span-2" style={{ borderColor: "var(--line)" }}><ShieldCheck size={25} style={{ color: "var(--gold)" }} /><h2 className="mt-4 text-lg font-semibold">Super Admin view</h2><p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Manage the complete wedding workspace, both family sides and administrator approvals.</p><span className="mt-5 inline-block text-sm font-semibold">Open Super Admin view →</span></button>
            <div className="rounded-2xl border bg-white p-6" style={{ borderColor: "var(--line)" }}><ShieldCheck size={25} style={{ color: "var(--gold)" }} /><h2 className="mt-4 text-lg font-semibold">Bride / Groom Admin view</h2><p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Preview the admin workspace for either family side.</p><div className="mt-5 flex gap-2"><button onClick={() => router.push("/admin/?mode=side&side=bride")} className="rounded-lg px-4 py-2 text-sm font-semibold text-white" style={{ background: "var(--ink)" }}>Bride Admin</button><button onClick={() => router.push("/admin/?mode=side&side=groom")} className="rounded-lg border px-4 py-2 text-sm font-semibold" style={{ borderColor: "var(--line)" }}>Groom Admin</button></div></div>
            <button onClick={() => router.push("/guests/")} className="rounded-2xl border bg-white p-6 text-left transition hover:shadow-md" style={{ borderColor: "var(--line)" }}><Users size={25} style={{ color: "var(--gold)" }} /><h2 className="mt-4 text-lg font-semibold">Guest view</h2><p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Preview the guest-facing experience.</p><span className="mt-5 inline-block text-sm font-semibold">Open Guest view →</span></button>
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            <button onClick={() => router.push("/admin/")} className="rounded-2xl border bg-white p-6 text-left transition hover:shadow-md" style={{ borderColor: "var(--line)" }}><ShieldCheck size={25} style={{ color: "var(--gold)" }} /><h2 className="mt-4 text-lg font-semibold">Admin view</h2><p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Manage your family-side wedding responsibilities.</p><span className="mt-5 inline-block text-sm font-semibold">Open admin view →</span></button>
            <button onClick={() => router.push("/guests/")} className="rounded-2xl border bg-white p-6 text-left transition hover:shadow-md" style={{ borderColor: "var(--line)" }}><Users size={25} style={{ color: "var(--gold)" }} /><h2 className="mt-4 text-lg font-semibold">Guest view</h2><p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Preview the guest experience.</p><span className="mt-5 inline-block text-sm font-semibold">Open guest view →</span></button>
          </div>
        )}
        <div className="mt-6 text-center"><button onClick={signOut} className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm"><LogOut size={15} /> Sign out</button></div>
      </div>
    </main>
  );

  if (view === "request" && userId) return (
    <main className="min-h-screen px-5 py-10"><div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between"><div className="flex items-center gap-3"><Heart style={{ color: "var(--gold)" }} /><span className="font-semibold">WeddingOS</span></div><button onClick={signOut} className="flex items-center gap-2 rounded-full border px-4 py-2 text-sm"><LogOut size={15} /> Sign out</button></div>
      <div className="mt-12"><h1 className="text-3xl font-semibold">Your account is not yet approved</h1><p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Choose which family side you belong to. The relevant wedding administrator will review your request.</p>
      <AccessRequestPanel userId={userId} email={email} fullName={fullName} /></div>
    </div></main>
  );

  return (
    <main className="auth-shell grid min-h-screen place-items-center px-4 py-6 sm:px-6 sm:py-10">
      <div className="auth-card relative w-full max-w-md overflow-hidden rounded-[1.75rem] border bg-white p-6 shadow-sm sm:p-8" style={{ borderColor: "var(--line)" }}>
        <div className="mb-6 flex items-center gap-3"><div className="grid h-12 w-12 place-items-center rounded-2xl" style={{ background: "var(--soft)", color: "var(--gold)" }}><Heart size={22} /></div><div><div className="text-xl font-semibold">WeddingOS</div><div className="text-[11px] font-medium tracking-[0.18em]" style={{ color: "var(--muted)" }}>शुभ विवाह · WEDDING COMMAND CENTRE</div></div></div>
        <h1 className="text-2xl font-semibold">{mode === "signin" ? "Welcome" : "Create your account"}</h1><p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>{mode === "signin" ? "Sign in to access your wedding workspace." : "Create an account, then request Bride-side or Groom-side guest access."}</p>
        <button type="button" onClick={googleSignIn} disabled={busy !== null} className="mt-5 flex w-full items-center justify-center gap-3 rounded-xl border px-4 py-3 text-sm font-semibold disabled:opacity-60" style={{ borderColor: "var(--line)", color: "var(--ink)", background: "white" }}>
          <span className="text-lg font-bold">G</span>{busy === "google" ? "Connecting to Google…" : "Continue with Google"}
        </button>
        <div className="my-4 flex items-center gap-3"><div className="h-px flex-1" style={{ background: "var(--line)" }} /><span className="text-xs" style={{ color: "var(--muted)" }}>OR USE EMAIL</span><div className="h-px flex-1" style={{ background: "var(--line)" }} /></div>
        <form onSubmit={submit} autoComplete="off" className="space-y-4">
          {mode === "signup" && <label className="block text-sm font-medium">Full name<input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" style={{ borderColor: "var(--line)" }} /></label>}
          <label className="block text-sm font-medium">Email address<input required type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" style={{ borderColor: "var(--line)" }} /></label>
          <label className="block text-sm font-medium">Password<input required minLength={8} type="password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 w-full rounded-xl border px-4 py-3 font-normal" style={{ borderColor: "var(--line)" }} /></label>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</p>}
          {view === "error" && error && <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">Access check failed. Confirm that all Supabase migrations have been applied.</p>}
          <button type="submit" disabled={busy !== null} className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60" style={{ background: "var(--ink)" }}><LockKeyhole size={16} />{busy === "signup" ? "Creating account…" : busy === "password" ? "Signing in…" : mode === "signin" ? "Sign in with email" : "Create account"}</button>
        </form>
        <button onClick={() => { setMode(mode === "signin" ? "signup" : "signin"); setError(""); setNotice(""); }} className="mt-5 w-full rounded-xl border px-4 py-3 text-center text-sm font-bold leading-5 transition hover:bg-amber-50 hover:shadow-sm" style={{ color: "var(--accent)", borderColor: "var(--accent-soft)", background: "var(--accent-wash)" }}>{mode === "signin" ? "New here? Create an account" : "Already have an account? Sign in"}</button>
        <p className="mt-6 text-center text-xs" style={{ color: "var(--muted)" }}>Portal access is granted only after approval by the wedding organisers.</p>
      </div>
    </main>
  );
}
