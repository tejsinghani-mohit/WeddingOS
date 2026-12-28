"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, LogOut, CalendarDays, MapPin, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { PortalSwitcher } from "@/components/PortalSwitcher";

export default function GuestsPage() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [adminPreview, setAdminPreview] = useState(false);
  const [accountRole, setAccountRole] = useState("guest");
  const [accountSide, setAccountSide] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    async function loadGuest() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.replace("/");
        return;
      }

      // Administrators may preview the guest experience without needing a
      // separate guest_users record. This does not change guest data access.
      const { data: admin, error: adminError } = await supabase
        .from("users")
        .select("full_name,is_active,role,side")
        .eq("id", session.user.id)
        .maybeSingle();

      if (!alive) return;
      if (adminError) {
        setMessage(adminError.message);
        setLoading(false);
        return;
      }
      if (admin?.is_active) {
        setAccountRole(admin.role);
        setAccountSide(admin.side ?? null);
        setName(admin.full_name || session.user.user_metadata?.name || "Administrator");
        setAdminPreview(true);
        setLoading(false);
        return;
      }

      const { data: guest, error } = await supabase
        .from("guest_users")
        .select("full_name,is_active")
        .eq("id", session.user.id)
        .maybeSingle();

      if (!alive) return;
      if (error) setMessage(error.message);
      else if (!guest || !guest.is_active) setMessage("This account is not registered for guest access. Please contact the wedding organisers.");
      else setName(guest.full_name || session.user.user_metadata?.name || "Guest");
      setLoading(false);
    }
    void loadGuest();
    return () => { alive = false; };
  }, [router]);

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/");
  }

  if (loading) return <main className="grid min-h-screen place-items-center px-5"><div className="rounded-2xl border bg-white px-6 py-5 text-sm shadow-sm" style={{ borderColor: "var(--line)", color: "var(--muted)" }}><span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full" style={{ background: "var(--gold)" }} />Loading your invitation…</div></main>;

  return (
    <main className="min-h-screen px-4 py-5 sm:px-6 sm:py-8" style={{ background: "var(--paper)" }}>
      <header className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: "var(--accent)", color: "#fff8ef" }}><Heart /></span><span className="font-serif text-lg font-semibold" style={{ color: "var(--accent)" }}>WeddingOS</span></div>
        <div className="flex flex-wrap items-center gap-3">{adminPreview && <PortalSwitcher role={accountRole} side={accountSide} current="guest" />}<button onClick={signOut} className="flex items-center gap-2 rounded-full border px-4 py-2 text-sm"><LogOut size={15} /> Sign out</button></div>
      </header>
      <section className="mx-auto mt-8 max-w-4xl overflow-hidden rounded-3xl border bg-white shadow-sm sm:mt-12" style={{ borderColor: "var(--line)" }}>
        <div className="relative overflow-hidden px-6 py-9 text-white sm:px-9 sm:py-12" style={{ background: "linear-gradient(115deg, #5b1b31 0%, #741f36 58%, #145b50 130%)" }}>
          <div className="absolute -right-8 -top-12 text-[180px] leading-none opacity-[.10]">✦</div>
          <div className="relative text-xs font-semibold tracking-[.2em]" style={{ color: "#e8c98d" }}>YOU ARE INVITED</div>
          <h1 className="relative mt-3 font-serif text-3xl font-semibold sm:text-4xl">Welcome{name ? `, ${name.split(" ")[0]}` : ""}</h1>
          <p className="relative mt-2 max-w-xl text-sm leading-6" style={{ color: "#f5e9e1" }}>We look forward to celebrating together. Your wedding information and updates will be shared here.</p>
        </div>
        <div className="p-6 sm:p-9">
          <div className="text-xs font-semibold tracking-widest" style={{ color: "var(--gold-dark)" }}>WEDDINGOS GUEST PORTAL</div>
        <div className="text-xs tracking-widest" style={{ color: "var(--gold)" }}>WEDDINGOS GUEST PORTAL</div>
        <div className="mt-5 grid gap-4 sm:grid-cols-2">
        {adminPreview && <div className="mt-4 flex items-center gap-2 rounded-xl p-3 text-sm" style={{ background: "var(--soft)", color: "var(--ink)" }}><ShieldCheck size={16} /> Admin preview — you're viewing the guest experience.</div>}
        {message ? <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{message}</p> : <>
          <p className="mt-3 text-sm" style={{ color: "var(--muted)" }}>Your wedding information will be available here as the guest experience is rolled out.</p>
          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl border p-5" style={{ background: "var(--accent-wash)", borderColor: "var(--line)" }}><CalendarDays style={{ color: "var(--gold)" }} /><div className="mt-3 font-semibold">23–24 May 2027</div><p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>Wedding celebrations</p></div>
            <div className="rounded-2xl p-5" style={{ background: "var(--paper)" }}><MapPin style={{ color: "var(--gold)" }} /><div className="mt-3 font-semibold">Coimbatore</div><p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>Tamil Nadu, India</p></div>
          </div>
        </>}
      </section>
    </main>
  );
}
