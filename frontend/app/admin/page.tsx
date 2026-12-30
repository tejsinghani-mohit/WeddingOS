"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Users, ClipboardCheck, ShieldCheck, Heart, LogOut, MapPin, ListChecks, LayoutDashboard, ClipboardList } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ApprovalQueues } from "@/components/AccessRequests";
import { PortalSwitcher } from "@/components/PortalSwitcher";
import { InviteUsers } from "@/components/InviteUsers";
import { GuestManagement } from "@/components/GuestManagement";

type Profile = {
  id: string;
  email: string;
  full_name: string;
  wedding_id: string | null;
  role: string;
  side: string | null;
  is_active: boolean;
};

type Metrics = {
  guests: number | null;
  pendingGuests: number | null;
  admins: number | null;
};

const navigation = [
  { label: "Overview", href: "#overview", icon: LayoutDashboard },
  { label: "Guests & approvals", href: "#approvals", icon: Users },
  { label: "Guest directory", href: "#guests", icon: Users },
  { label: "Family & wedding", href: "#wedding", icon: Heart },
  { label: "Events", href: "#events", icon: CalendarDays },
  { label: "Accommodation", href: "#accommodation", icon: MapPin },
  { label: "Announcements", href: "#announcements", icon: ClipboardList },
  { label: "Reports", href: "#reports", icon: ListChecks },
];

function MetricCard({ label, value, note, icon: Icon }: {
  label: string; value: string; note: string; icon: typeof Users;
}) {
  return (
    <article className="rounded-2xl border bg-white p-5 shadow-sm" style={{ borderColor: "var(--line)" }}>
      <div className="flex items-start justify-between gap-3">
        <div className="text-sm" style={{ color: "var(--muted)" }}>{label}</div>
        <span className="grid h-9 w-9 place-items-center rounded-xl" style={{ background: "var(--soft)", color: "var(--gold)" }}><Icon size={18} /></span>
      </div>
      <div className="mt-4 text-3xl font-semibold tracking-tight tabular-nums">{value}</div>
      <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{note}</p>
    </article>
  );
}

export default function Dashboard() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("Administrator");
  const [weddingName, setWeddingName] = useState("Wedding workspace");
  const [weddingId, setWeddingId] = useState("");
  const [adminRole, setAdminRole] = useState("");
  const [adminSide, setAdminSide] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<"super" | "side">("super");
  const [previewSide, setPreviewSide] = useState<string | null>(null);
  const [metrics, setMetrics] = useState<Metrics>({ guests: null, pendingGuests: null, admins: null });
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);
  const [activeSection, setActiveSection] = useState("overview");

  useEffect(() => {
    let alive = true;
    const params = new URLSearchParams(window.location.search);
    const requestedMode = params.get("mode");
    const requestedSide = params.get("side");
    if (requestedMode === "side" && (requestedSide === "bride" || requestedSide === "groom")) {
      setPreviewMode("side");
      setPreviewSide(requestedSide);
    }

    async function loadWorkspace() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.replace("/admin/login");
        return;
      }
      if (!alive) return;

      const metadata = session.user.user_metadata ?? {};
      const authDisplayName =
        (typeof metadata.full_name === "string" && metadata.full_name) ||
        (typeof metadata.name === "string" && metadata.name) ||
        (typeof metadata.display_name === "string" && metadata.display_name) || "";

      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("id,email,full_name,wedding_id,role,side,is_active")
        .eq("id", session.user.id)
        .maybeSingle();

      if (!alive) return;
      if (profileError) {
        setLoadError(profileError.message);
        setLoading(false);
        return;
      }
      if (!profile || !profile.is_active) {
        router.replace("/");
        return;
      }

      const user = profile as Profile;
      const displayName = user.full_name || authDisplayName;
      setFullName(displayName);
      setRole(user.role.replaceAll("_", " "));
      setAdminRole(user.role);
      setAdminSide(user.side);

      if (user.wedding_id) {
        setWeddingId(user.wedding_id);
        const [{ data: wedding, error: weddingError }, guests, requests, admins] = await Promise.all([
          supabase.from("weddings").select("name").eq("id", user.wedding_id).maybeSingle(),
          supabase.from("guest_users").select("id", { count: "exact", head: true }).eq("wedding_id", user.wedding_id).eq("is_active", true),
          supabase.from("guest_access_requests").select("id", { count: "exact", head: true }).eq("wedding_id", user.wedding_id).eq("status", "pending"),
          supabase.from("users").select("id", { count: "exact", head: true }).eq("wedding_id", user.wedding_id).eq("is_active", true),
        ]);
        if (!alive) return;
        if (weddingError) setLoadError(weddingError.message);
        if (wedding?.name) setWeddingName(wedding.name);
        const countErrors = [guests.error, requests.error, admins.error].filter(Boolean);
        if (countErrors.length) setLoadError(countErrors.map((item) => item?.message).join(" · "));
        setMetrics({
          guests: guests.error ? null : (guests.count ?? 0),
          pendingGuests: requests.error ? null : (requests.count ?? 0),
          admins: admins.error ? null : (admins.count ?? 0),
        });
      }
      setLoading(false);
    }

    void loadWorkspace();
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session) router.replace("/admin/login");
    });
    return () => {
      alive = false;
      subscription.unsubscribe();
    };
  }, [router]);

  useEffect(() => {
    const ids = navigation.map((item) => item.href.slice(1));
    const elements = ids.map((id) => document.getElementById(id)).filter((item): item is HTMLElement => Boolean(item));
    if (!elements.length) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActiveSection(visible.target.id);
    }, { rootMargin: "-18% 0px -62% 0px", threshold: [0, 0.15, 0.35, 0.6] });
    elements.forEach((element) => observer.observe(element));
    return () => observer.disconnect();
  }, [loading]);

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/admin/login");
  }

  if (loading) return (
    <main className="grid min-h-screen place-items-center px-5">
      <div className="rounded-2xl border bg-white px-6 py-5 text-sm shadow-sm" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>
        <span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full" style={{ background: "var(--gold)" }} />
        Preparing your WeddingOS workspace…
      </div>
    </main>
  );

  const effectiveRole = adminRole === "super_admin" && previewMode === "side" ? `${previewSide}_admin` : adminRole;
  const effectiveSide = adminRole === "super_admin" && previewMode === "side" ? previewSide : adminSide;
  const daysToWedding = Math.max(0, Math.ceil((new Date("2027-05-23T00:00:00+05:30").getTime() - Date.now()) / 86400000));

  return (
    <main className="min-h-screen" style={{ background: "var(--paper)" }}>
      <header className="sticky top-0 z-20 border-b bg-white/95 backdrop-blur" style={{ borderColor: "var(--line)" }}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <a href="#overview" className="flex items-center gap-3" aria-label="WeddingOS overview">
            <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: "var(--accent)", color: "#fff8ef" }}><Heart /></span>
            <span><span className="block font-serif text-lg font-semibold" style={{ color: "var(--accent)" }}>WeddingOS</span><span className="block text-[10px] tracking-[.18em]" style={{ color: "var(--muted)" }}>WEDDING COMMAND CENTRE</span></span>
          </a>
          <div className="flex flex-wrap items-center justify-end gap-2">
            <span className="hidden rounded-full px-3 py-2 text-xs font-semibold capitalize sm:inline-flex" style={{ background: "var(--accent-wash)", color: "var(--accent)" }}>{adminRole === "super_admin" && previewMode === "super" ? "Super Admin" : previewSide ? `${previewSide} Admin preview` : role}</span>
            <PortalSwitcher role={adminRole} side={adminSide} current="admin" />
            <button onClick={signOut} className="flex items-center gap-2 rounded-full border px-4 py-2.5 text-sm font-medium transition hover:bg-stone-50" style={{ borderColor: "var(--line)" }}><LogOut size={15} /> Sign out</button>
          </div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[224px_minmax(0,1fr)] lg:gap-8 lg:py-8">
        <aside className="space-y-4">
          <div className="rounded-2xl border bg-white p-4 shadow-sm" style={{ borderColor: "var(--line)" }}>
            <div className="text-[11px] font-semibold uppercase tracking-widest" style={{ color: "var(--muted)" }}>Signed in as</div>
            <div className="mt-2 break-words text-sm font-semibold">{fullName || "WeddingOS user"}</div>
            <div className="mt-1 text-xs capitalize" style={{ color: "var(--gold-dark)" }}>{role}</div>
          </div>
          <nav aria-label="Admin sections" className="grid grid-cols-2 gap-1.5 rounded-2xl border bg-white p-2 text-sm shadow-sm lg:grid-cols-1" style={{ borderColor: "var(--line)" }}>
            {navigation.map(({ label, href, icon: Icon }) => {
              const selected = activeSection === href.slice(1);
              return (
                <a key={href} href={href} aria-current={selected ? "location" : undefined} onClick={() => setActiveSection(href.slice(1))} className="flex items-center gap-2 rounded-xl px-3 py-3 transition-colors duration-200 hover:bg-amber-50 focus-visible:bg-amber-50" style={{ background: selected ? "var(--accent-wash)" : "transparent", color: selected ? "var(--accent)" : "var(--muted)", fontWeight: selected ? 650 : 500, boxShadow: selected ? "inset 3px 0 0 var(--gold)" : "none" }}>
                  <Icon size={16} />{label}
                </a>
              );
            })}
          </nav>
          <div className="hidden rounded-2xl p-4 lg:block" style={{ background: "var(--soft)", border: "1px solid var(--line)" }}>
            <div className="text-sm font-semibold">Two families, one celebration</div>
            <p className="mt-2 text-xs leading-5" style={{ color: "var(--muted)" }}>Each side can manage its own guests and responsibilities while sharing one wedding workspace.</p>
          </div>
        </aside>

        <section className="min-w-0">
          {adminRole === "super_admin" && previewMode === "side" && (
            <div className="mb-5 flex items-start gap-2 rounded-xl border px-4 py-3 text-sm" style={{ borderColor: "var(--line)", background: "var(--soft)" }}>
              <ShieldCheck size={17} className="mt-0.5 shrink-0" />
              <div><span className="font-semibold">{previewSide === "bride" ? "Bride Admin" : "Groom Admin"} preview</span><span className="mt-1 block text-xs opacity-80">Preview only. Your Super Admin permissions remain unchanged.</span></div>
            </div>
          )}

          <section id="overview" className="scroll-mt-24">
            <div className="mb-6">
              <div className="mb-2 text-xs font-semibold tracking-[.18em]" style={{ color: "var(--gold-dark)" }}>WEDDING PLANNER · COIMBATORE</div>
              <h1 className="font-serif text-3xl font-semibold tracking-tight sm:text-4xl">Welcome{fullName ? `, ${fullName.split(" ")[0]}` : ""}.</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6" style={{ color: "var(--muted)" }}>{adminRole === "super_admin" && previewMode === "super" ? "Your complete wedding workspace across both families. Review access and keep every part of the celebration in sync." : `Your ${(effectiveSide ?? adminSide ?? "family")} family workspace. Review guest access and coordinate your side of the celebration.`}</p>
            </div>

            {loadError && <div role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Some workspace data could not be loaded: {loadError}</div>}

            <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <MetricCard label="Active guests" value={metrics.guests === null ? "—" : String(metrics.guests)} note="Approved guest accounts" icon={Users} />
              <MetricCard label="Pending guest requests" value={metrics.pendingGuests === null ? "—" : String(metrics.pendingGuests)} note="Awaiting organiser review" icon={ClipboardCheck} />
              <MetricCard label="Active administrators" value={metrics.admins === null ? "—" : String(metrics.admins)} note="Across this wedding workspace" icon={ShieldCheck} />
              <MetricCard label="Days to celebration" value={String(daysToWedding)} note="First wedding day · 23 May 2027" icon={CalendarDays} />
            </div>
          </section>

          {weddingId && adminRole && <div className="mb-6"><InviteUsers weddingId={weddingId} role={adminRole} side={adminSide} /></div>}

          {weddingId && adminRole && (
            <div id="approvals" className="scroll-mt-24">
              <ApprovalQueues weddingId={weddingId} role={effectiveRole} side={effectiveSide} />
            </div>
          )}

          {weddingId && adminRole && (
            <div className="mt-6">
              <GuestManagement weddingId={weddingId} role={effectiveRole} />
            </div>
          )}

          <div className="mt-6 grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
            <section id="checklist" className="scroll-mt-24 rounded-2xl border bg-white p-5 shadow-sm sm:p-6" style={{ borderColor: "var(--line)" }}>
              <div className="flex items-start justify-between gap-3">
                <div><div className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--gold)" }}>Next steps</div><h2 className="mt-2 text-lg font-semibold">Planning checklist</h2><p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>A simple starting point for the organising team.</p></div>
                <ClipboardList size={20} style={{ color: "var(--gold)" }} />
              </div>
              <ol className="mt-5 space-y-3">
                {["Confirm venues and ceremony timings", "Prepare bride-side and groom-side guest lists", "Collect guest RSVP and accommodation needs", "Assign owners for key wedding tasks"].map((item, index) => (
                  <li key={item} className="flex items-start gap-3 rounded-xl p-3" style={{ background: "var(--paper)" }}>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full border text-xs font-semibold" style={{ borderColor: "var(--line)" }}>{index + 1}</span>
                    <span className="pt-1 text-sm">{item}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-4 text-xs" style={{ color: "var(--muted)" }}>Checklist items are guidance only; task tracking will be added in a later planning module.</p>
            </section>

            <section id="wedding" className="scroll-mt-24 rounded-2xl p-6 text-white shadow-sm" style={{ background: "var(--accent)" }}>
              <div className="text-xs font-semibold tracking-[.18em]" style={{ color: "#e8c98d" }}>THE BIG DAYS</div>
              <h2 className="mt-3 text-3xl font-semibold">23–24 May 2027</h2>
              <p className="mt-2 text-sm" style={{ color: "#f0dfd4" }}>Coimbatore, Tamil Nadu</p>
              <div className="my-6 h-px" style={{ background: "rgba(255,255,255,.22)" }} />
              <div className="flex items-center gap-3 text-sm"><CalendarDays size={18} /> Wedding celebrations</div>
              <div className="mt-4 flex items-center gap-3 text-sm"><MapPin size={18} /> Venue details to be confirmed</div>
              <div className="mt-4 text-xs" style={{ color: "#f0dfd4" }}>Two days · One celebration · Both families</div>
              <div className="mt-7 rounded-xl p-4" style={{ background: "rgba(255,255,255,.08)" }}>
                <div className="text-xs" style={{ color: "#d7c7ac" }}>CONNECTED WORKSPACE</div>
                <div className="mt-1 font-semibold">{weddingName}</div>
              </div>
            </section>
          </div>

          <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {[
              { id: "events", title: "Events & ceremonies", detail: "Ceremony schedule and event details will appear here once configured.", icon: CalendarDays },
              { id: "accommodation", title: "Accommodation", detail: "Guest stay assignments and rooming details will be managed here.", icon: MapPin },
              { id: "announcements", title: "Announcements", detail: "Wedding updates shared with guests and family members will appear here.", icon: Heart },
              { id: "reports", title: "Reports & insights", detail: "Verified guest, RSVP and planning summaries will be available here.", icon: ListChecks },
            ].map(({ id, title, detail, icon: Icon }) => <article id={id} key={id} className="scroll-mt-24 rounded-2xl border bg-white p-5 shadow-sm" style={{ borderColor: "var(--line)" }}>
              <span className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: "var(--soft)", color: "var(--gold-dark)" }}><Icon size={19} /></span>
              <h3 className="mt-4 font-semibold">{title}</h3><p className="mt-2 text-sm leading-6" style={{ color: "var(--muted)" }}>{detail}</p>
              <span className="mt-4 inline-flex rounded-full px-3 py-1 text-xs font-semibold" style={{ background: "var(--accent-wash)", color: "var(--accent)" }}>Planned module</span>
            </article>)}
          </section>

          <footer className="mt-6 border-t py-5 text-xs" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>
            WeddingOS · Shared wedding workspace for both families
          </footer>
        </section>
      </div>
    </main>
  );
}
