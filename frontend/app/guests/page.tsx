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
    <main className="min-h-screen px-4 py-5 sm:px-6 sm:py-8">
      <header className="mx-auto flex max-w-4xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3"><Heart style={{ color: "var(--gold)" }} /><span className="font-semibold">WeddingOS</span></div>
        <div className="flex flex-wrap items-center gap-3">{adminPreview && <PortalSwitcher role={accountRole} side={accountSide} current="guest" />}<button onClick={signOut} className="flex items-center gap-2 rounded-full border px-4 py-2 text-sm"><LogOut size={15} /> Sign out</button></div>
      </header>
      <section className="mx-auto mt-10 max-w-2xl rounded-3xl border bg-white p-6 shadow-sm sm:mt-14 sm:p-8" style={{ borderColor: "var(--line)" }}>
        <div className="text-xs tracking-widest" style={{ color: "var(--gold)" }}>WEDDINGOS GUEST PORTAL</div>
        <h1 className="mt-3 text-3xl font-semibold">Welcome{name ? `, ${name.split(" ")[0]}` : ""}</h1>
        {adminPreview && <div className="mt-4 flex items-center gap-2 rounded-xl p-3 text-sm" style={{ background: "var(--soft)", color: "var(--ink)" }}><ShieldCheck size={16} /> Admin preview — you're viewing the guest experience.</div>}
        {message ? <p role="alert" className="mt-4 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{message}</p> : <>
          <p className="mt-3 text-sm" style={{ color: "var(--muted)" }}>Your wedding information will be available here as the guest experience is rolled out.</p>
          <div className="mt-7 grid gap-3 sm:grid-cols-2">
            <div className="rounded-2xl p-5" style={{ background: "var(--paper)" }}><CalendarDays style={{ color: "var(--gold)" }} /><div className="mt-3 font-semibold">23–24 May 2027</div><p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>Wedding celebrations</p></div>
            <div className="rounded-2xl p-5" style={{ background: "var(--paper)" }}><MapPin style={{ color: "var(--gold)" }} /><div className="mt-3 font-semibold">Coimbatore</div><p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>Tamil Nadu, India</p></div>
          </div>
        </>}
      </section>
    </main>
  );
}
