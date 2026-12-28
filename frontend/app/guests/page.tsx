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
      if (!session) { router.replace("/"); return; }
      const { data: admin, error: adminError } = await supabase.from("users")
        .select("full_name,is_active,role,side").eq("id", session.user.id).maybeSingle();
      if (!alive) return;
      if (adminError) { setMessage(adminError.message); setLoading(false); return; }
      if (admin?.is_active) {
        setAccountRole(admin.role); setAccountSide(admin.side ?? null);
        setName(admin.full_name || session.user.user_metadata?.name || "Administrator");
        setAdminPreview(true); setLoading(false); return;
      }
      const { data: guest, error } = await supabase.from("guest_users")
        .select("full_name,is_active").eq("id", session.user.id).maybeSingle();
      if (!alive) return;
      if (error) setMessage(error.message);
      else if (!guest || !guest.is_active) setMessage("This account is not registered for guest access. Please contact the wedding organisers.");
      else setName(guest.full_name || session.user.user_metadata?.name || "Guest");
      setLoading(false);
    }
    void loadGuest();
    return () => { alive = false; };
  }, [router]);

  async function signOut() { await supabase.auth.signOut(); router.replace("/"); }

  if (loading) return <main className="grid min-h-screen place-items-center px-5" style={{ background: "var(--paper)" }}><div className="rounded-2xl border bg-white px-6 py-5 text-sm shadow-sm" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>Preparing your invitation…</div></main>;

  return (
    <main className="min-h-screen px-4 py-5 sm:px-6 sm:py-8" style={{ background: "var(--paper)" }}>
      <header className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: "var(--accent)", color: "#fff8ef" }}><Heart /></span>
          <div><div className="font-serif text-lg font-semibold" style={{ color: "var(--accent)" }}>WeddingOS</div><div className="text-[9px] font-semibold tracking-[.18em]" style={{ color: "var(--gold-dark)" }}>A CELEBRATION OF TWO FAMILIES</div></div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {adminPreview && <PortalSwitcher role={accountRole} side={accountSide} current="guest" />}
          <button onClick={signOut} className="flex items-center gap-2 rounded-full border bg-white px-4 py-2 text-sm" style={{ borderColor: "var(--line)" }}><LogOut size={15} /> Sign out</button>
        </div>
      </header>

      <section className="mx-auto mt-8 max-w-5xl overflow-hidden rounded-3xl border bg-white shadow-sm sm:mt-12" style={{ borderColor: "var(--line)" }}>
        <div className="relative overflow-hidden px-6 py-10 text-white sm:px-10 sm:py-14" style={{ background: "linear-gradient(115deg, #5b1b31 0%, #741f36 62%, #145b50 135%)" }}>
          <div className="absolute -right-8 -top-14 select-none text-[190px] leading-none opacity-[.10]">✦</div>
          <div className="relative text-xs font-semibold tracking-[.2em]" style={{ color: "#e8c98d" }}>YOU ARE INVITED</div>
          <h1 className="relative mt-3 font-serif text-3xl font-semibold sm:text-4xl">Welcome{name ? `, ${name.split(" ")[0]}` : ""}</h1>
          <p className="relative mt-3 max-w-xl text-sm leading-6" style={{ color: "#f5e9e1" }}>We look forward to celebrating together. Your wedding information and updates will be shared here.</p>
        </div>

        <div className="p-6 sm:p-9">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><div className="text-xs font-semibold tracking-[.18em]" style={{ color: "var(--gold-dark)" }}>YOUR WEDDING DETAILS</div><p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>Save the dates and location details.</p></div>
            {adminPreview && <div className="flex items-center gap-2 rounded-full px-3 py-2 text-xs font-semibold" style={{ background: "var(--soft)", color: "var(--accent)" }}><ShieldCheck size={14} /> Admin preview</div>}
          </div>

          {message ? <p role="alert" className="mt-6 rounded-xl bg-amber-50 p-4 text-sm text-amber-900">{message}</p> : (
            <>
              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <article className="rounded-2xl border p-5 sm:p-6" style={{ background: "var(--accent-wash)", borderColor: "var(--line)" }}>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-white" style={{ color: "var(--gold-dark)" }}><CalendarDays /></span>
                  <div className="mt-4 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--muted)" }}>Wedding celebrations</div>
                  <div className="mt-2 font-serif text-2xl font-semibold" style={{ color: "var(--accent)" }}>23–24 May 2027</div>
                  <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Two days of celebration</p>
                </article>
                <article className="rounded-2xl border p-5 sm:p-6" style={{ background: "var(--peacock-soft)", borderColor: "var(--line)" }}>
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-white" style={{ color: "var(--peacock)" }}><MapPin /></span>
                  <div className="mt-4 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--muted)" }}>Celebration location</div>
                  <div className="mt-2 font-serif text-2xl font-semibold" style={{ color: "var(--peacock)" }}>Coimbatore</div>
                  <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Tamil Nadu, India · Venue to be confirmed</p>
                </article>
              </div>
              <div className="mt-6 rounded-2xl border p-5 sm:p-6" style={{ borderColor: "var(--line)" }}>
                <h2 className="font-semibold" style={{ color: "var(--accent)" }}>Your guest space</h2>
                <p className="mt-2 text-sm leading-6" style={{ color: "var(--muted)" }}>Event schedules, announcements and accommodation information will appear here when the wedding organisers publish them. Only information assigned to your guest account will be shown.</p>
                <div className="mt-4 inline-flex rounded-full px-3 py-1.5 text-xs font-semibold" style={{ background: "var(--soft)", color: "var(--gold-dark)" }}>More guest features coming soon</div>
              </div>
            </>
          )}
        </div>
      </section>
      <footer className="mx-auto mt-6 max-w-5xl py-4 text-center text-xs" style={{ color: "var(--muted)" }}>Made with love · WeddingOS</footer>
    </main>
  );
}
