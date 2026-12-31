"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, ShieldCheck, Users, LogOut, LockKeyhole } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { APP_BASE_PATH } from "@/lib/config";
import { AccessRequestPanel } from "@/components/AccessRequests";

type View = "checking" | "signed_out" | "admin" | "request" | "error" | "inactive";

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
      if (!admin.is_active) { setView("inactive"); setError(""); return; }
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

  if (view === "inactive") return (\n    <main className="grid min-h-screen place-items-center px-5 py-10">\n      <section className="w-full max-w-md rounded-2xl border bg-white p-8 text-center shadow-sm" style={{ borderColor: "var(--line)" }}>\n        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full" style={{ background: "var(--soft)", color: "var(--gold-dark)" }}><LockKeyhole size={22} /></div>\n        <h1 className="mt-5 font-serif text-2xl font-semibold" style={{ color: "var(--ink)" }}>Account deactivated</h1>\n        <p className="mt-3 text-sm leading-6" style={{ color: "var(--muted)" }}>This administrator account is currently inactive and cannot access WeddingOS. Please contact a wedding Super Admin if you believe this is a mistake.</p>\n        <button onClick={signOut} className="mt-6 rounded-xl px-5 py-2.5 text-sm font-semibold text-white" style={{ background: "var(--ink)" }}>Sign out</button>\n      </section>\n    </main>\n  );\n\n  if (view === "request" && userId) return (
    <main className="min-h-screen px-5 py-10"><div className="mx-auto max-w-3xl">
      <div className="flex items-center justify-between"><div className="flex items-center gap-3"><Heart style={{ color: "var(--gold)" }} /><span className="font-semibold">WeddingOS</span></div><button onClick={signOut} className="flex items-center gap-2 rounded-full border px-4 py-2 text-sm"><LogOut size={15} /> Sign out</button></div>
      <div className="mt-12"><h1 className="text-3xl font-semibold">Your account is not yet approved</h1><p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Choose which family side you belong to. The relevant wedding administrator will review your request.</p>
      <AccessRequestPanel userId={userId} email={email} fullName={fullName} /></div>
    </div></main>
  );

  return (
    <main className="auth-shell flex min-h-[100svh] items-center justify-center px-3 py-3 sm:px-5 sm:py-4">
      <div className="auth-card relative w-full max-w-[440px] overflow-hidden rounded-[1.5rem] border bg-white px-5 py-5 shadow-sm sm:px-8 sm:py-6" style={{ borderColor: "var(--line)" }}>
        <div className="auth-brand mb-5 text-center">
          <div className="mx-auto mb-2 grid h-11 w-11 place-items-center rounded-xl" style={{ background: "var(--soft)", color: "var(--gold)" }}><Heart size={21} strokeWidth={1.8} /></div>
          <div className="font-serif text-[23px] font-semibold leading-tight tracking-tight" style={{ color: "var(--accent)" }}>WeddingOS</div>
          <div className="mt-1 text-[9px] font-semibold leading-4 tracking-[0.15em]" style={{ color: "var(--gold-dark)" }}>शुभ विवाह <span className="px-1">·</span> WEDDING COMMAND CENTRE</div>
        </div>
        <div className="text-center">
          <h1 className="font-serif text-[25px] font-semibold leading-tight tracking-tight" style={{ color: "var(--ink)" }}>{mode === "signin" ? "Welcome" : "Create your account"}</h1>
          <p className="mx-auto mt-1 max-w-[290px] text-[12px] leading-[18px]" style={{ color: "var(--muted)" }}>{mode === "signin" ? "Sign in to start planning." : "Create an account to join the celebration."}</p>
        </div>
        <div className="mt-5 grid grid-cols-2 rounded-xl p-[3px]" style={{ background: "var(--soft)" }}>
          <button type="button" onClick={() => { setMode("signin"); setError(""); setNotice(""); setPassword(""); }} className="rounded-lg px-3 py-2 text-[13px] font-semibold leading-5 transition" style={{ background: mode === "signin" ? "white" : "transparent", color: mode === "signin" ? "var(--accent)" : "var(--muted)", boxShadow: mode === "signin" ? "0 1px 4px rgba(75,24,40,.10)" : "none" }}>Sign In</button>
          <button type="button" onClick={() => { setMode("signup"); setError(""); setNotice(""); setPassword(""); }} className="rounded-lg px-4 py-2.5 text-sm font-semibold transition" style={{ background: mode === "signup" ? "white" : "transparent", color: mode === "signup" ? "var(--accent)" : "var(--muted)", boxShadow: mode === "signup" ? "0 1px 4px rgba(75,24,40,.10)" : "none" }}>Sign Up</button>
        </div>
        <form onSubmit={submit} autoComplete="off" className="mt-4 space-y-3">
          {mode === "signup" && <label className="auth-field">Full name<input required value={fullName} onChange={(e) => setFullName(e.target.value)} className="auth-input" style={{ borderColor: "var(--line)" }} /></label>}
          <label className="auth-field">Email address<input required type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} className="auth-input" style={{ borderColor: "var(--line)" }} /></label>
          <label className="auth-field">Password<input required minLength={8} type="password" autoComplete={mode === "signin" ? "current-password" : "new-password"} value={password} onChange={(e) => setPassword(e.target.value)} className="auth-input" style={{ borderColor: "var(--line)" }} /></label>
          {error && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          {notice && <p role="status" className="rounded-xl bg-green-50 px-3 py-2 text-sm text-green-800">{notice}</p>}
          {view === "error" && error && <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">Access check failed. Confirm that all Supabase migrations have been applied.</p>}
          <button type="submit" disabled={busy !== null} className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-[13px] font-semibold leading-5 text-white transition hover:brightness-95 disabled:opacity-60" style={{ background: "var(--ink)" }}><LockKeyhole size={16} />{busy === "signup" ? "Creating account…" : busy === "password" ? "Signing in…" : mode === "signin" ? "Sign in with email" : "Create account"}</button>
        </form>
        <div className="my-3 flex items-center gap-3"><div className="h-px flex-1" style={{ background: "var(--line)" }} /><span className="text-xs font-medium" style={{ color: "var(--muted)" }}>OR</span><div className="h-px flex-1" style={{ background: "var(--line)" }} /></div>
        <button type="button" onClick={googleSignIn} disabled={busy !== null} className="flex min-h-[44px] w-full items-center justify-center gap-3 rounded-xl border px-4 py-2 text-[13px] font-semibold leading-5 transition hover:bg-amber-50 disabled:opacity-60" style={{ borderColor: "var(--line)", color: "var(--ink)", background: "white" }}>
          <span className="text-lg font-bold">G</span>{busy === "google" ? "Connecting to Google…" : "Continue with Google"}
        </button>
        <p className="mx-auto mt-4 max-w-[300px] text-center text-[10px] leading-4" style={{ color: "var(--muted)" }}>Portal access is granted only after approval by the wedding organisers.</p>
      </div>
    </main>
  );
}
