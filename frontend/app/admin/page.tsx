"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarDays, Users, ClipboardList, Wallet, MapPin, Heart, LogOut, ShieldCheck } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { ApprovalQueues } from "@/components/AccessRequests";
import { PortalSwitcher } from "@/components/PortalSwitcher";

type Profile = {
  id: string;
  email: string;
  full_name: string;
  wedding_id: string | null;
  role: string;
  side: string | null;
  is_active: boolean;
};

const cards = [
  { label: "Guest households", icon: Users, note: "Import family guest lists" },
  { label: "Events", icon: CalendarDays, note: "Ceremonies and celebrations" },
  { label: "Planning tasks", icon: ClipboardList, note: "Owners and progress" },
  { label: "Budget tracked", icon: Wallet, note: "Expenses and vendor payments" },
];

export default function Dashboard() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [role, setRole] = useState("Administrator");
  const [weddingName, setWeddingName] = useState("Wedding workspace");
  const [weddingId, setWeddingId] = useState("");
  const [adminRole, setAdminRole] = useState("");
  const [adminSide, setAdminSide] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<"super" | "side">("super");
  const [previewSide, setPreviewSide] = useState<string | null>(null);
  const [profileMissing, setProfileMissing] = useState(false);
  const [inactive, setInactive] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let alive = true;

    const params = new URLSearchParams(window.location.search);
    const requestedMode = params.get("mode");
    const requestedSide = params.get("side");
    if (requestedMode === "side" && (requestedSide === "bride" || requestedSide === "groom")) { setPreviewMode("side"); setPreviewSide(requestedSide); }
    async function loadWorkspace() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.replace("/admin/login");
        return;
      }

      if (!alive) return;
      setEmail(session.user.email ?? "");
      const metadata = session.user.user_metadata ?? {};
      const authDisplayName =
        (typeof metadata.full_name === "string" && metadata.full_name) ||
        (typeof metadata.name === "string" && metadata.name) ||
        (typeof metadata.display_name === "string" && metadata.display_name) ||
        "";

      const { data: profile, error: profileError } = await supabase
        .from("users")
        .select("id,email,full_name,wedding_id,role,side,is_active")
        .eq("id", session.user.id)
        .maybeSingle();

      if (!alive) return;
      if (profileError) {
        setLoadError(profileError.message);
      } else if (!profile || !profile.is_active) {
        router.replace("/");
        return;
      } else {
        const user = profile as Profile;
        setFullName(user.full_name || authDisplayName);
        setRole(user.role.replaceAll("_", " "));
        setAdminRole(user.role);
        setAdminSide(user.side);
        if (user.wedding_id) {
          setWeddingId(user.wedding_id);
          const { data: wedding, error: weddingError } = await supabase
            .from("weddings")
            .select("name")
            .eq("id", user.wedding_id)
            .maybeSingle();
          if (weddingError) setLoadError(weddingError.message);
          if (wedding?.name) setWeddingName(wedding.name);
        }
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

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/admin/login");
  }

  if (loading) return <main className="grid min-h-screen place-items-center px-5"><div className="rounded-2xl border bg-white px-6 py-5 text-sm shadow-sm" style={{ borderColor: "var(--line)", color: "var(--muted)" }}><span className="mr-2 inline-block h-2 w-2 animate-pulse rounded-full" style={{ background: "var(--gold)" }} />Preparing your WeddingOS workspace…</div></main>;

  return (
    <main className="min-h-screen">
      <header className="border-b bg-white" style={{ borderColor: "var(--line)" }}>
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl" style={{ background: "var(--soft)", color: "var(--gold)" }}><Heart /></div>
            <div><div className="font-semibold">WeddingOS</div><div className="text-xs tracking-widest" style={{ color: "var(--muted)" }}>WEDDING COMMAND CENTRE</div></div>
          </div>
          <div className="flex flex-wrap items-center justify-end gap-3"><PortalSwitcher role={adminRole} side={adminSide} current="admin" /><button onClick={signOut} className="flex items-center gap-2 rounded-full border px-4 py-2 text-sm"><LogOut size={15} /> Sign out</button></div>
        </div>
      </header>

      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-8 lg:py-8">
        <aside>
          <div className="mb-5 rounded-2xl border bg-white p-4 shadow-sm" style={{ borderColor: "var(--line)" }}>
            <div className="text-xs uppercase tracking-widest" style={{ color: "var(--muted)" }}>Signed in as</div>
            <div className="mt-2 break-all text-sm font-semibold">{fullName || "WeddingOS user"}</div>
            <div className="mt-1 text-xs capitalize" style={{ color: "var(--gold)" }}>{role}</div>
          </div>
          <nav aria-label="Admin sections" className="grid grid-cols-2 gap-1.5 text-sm lg:grid-cols-1">
            {["Overview", "Guest management", "Events & schedule", "Accommodation", "Vendors & budget", "Announcements", "Settings"].map((item, index) => (
              <div key={item} className="rounded-xl px-3 py-2.5 transition-colors" style={{ background: index === 0 ? "var(--soft)" : "transparent", fontWeight: index === 0 ? 600 : 400, color: index === 0 ? "var(--ink)" : "var(--muted)" }}>{item}</div>
            ))}
          </nav>
          <div className="mt-6 hidden rounded-2xl p-4 lg:block" style={{ background: "#eee7db" }}>
            <div className="text-sm font-semibold">Two families, one celebration</div>
            <p className="mt-2 text-xs leading-5" style={{ color: "var(--muted)" }}>Each side will manage its own guests and responsibilities.</p>
          </div>
        </aside>

        <section>
          {adminRole === "super_admin" && previewMode === "side" && <div className="mb-5 rounded-xl border px-4 py-3 text-sm" style={{ borderColor: "var(--line)", background: "var(--soft)" }}><span className="inline-flex items-center gap-2 font-semibold"><ShieldCheck size={16} /> {previewSide === "bride" ? "Bride Admin" : "Groom Admin"} preview</span><span className="mt-1 block text-xs opacity-80">Preview only · Your Super Admin permissions are unchanged.</span></div>}
          <div className="mb-7">
            <div className="mb-2 text-sm" style={{ color: "var(--gold)" }}>WEDDING PLANNER</div>
            <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">Good morning{fullName ? `, ${fullName.split(" ")[0]}` : ""}.</h1>
            <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>A calm command centre for a beautifully organised wedding.</p>
          </div>

          {loadError && <div role="alert" className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">Could not load your workspace: {loadError}. Check the Supabase project URL, schema migration and Row Level Security policies.</div>}

          <div className="mb-7 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map(({ label, icon: Icon, note }) => <div key={label} className="rounded-2xl border bg-white p-5 shadow-sm transition-shadow hover:shadow-md"><div className="mb-5 flex items-center justify-between"><span className="text-sm" style={{ color: "var(--muted)" }}>{label}</span><Icon size={18} style={{ color: "var(--gold)" }} /></div><div className="text-3xl font-semibold">—</div><div className="mt-2 text-xs" style={{ color: "var(--muted)" }}>{note}</div></div>)}
          </div>

          {weddingId && adminRole && <ApprovalQueues weddingId={weddingId} role={adminRole === "super_admin" && previewMode === "side" ? `${previewSide}_admin` : adminRole} side={adminRole === "super_admin" && previewMode === "side" ? previewSide : adminSide} />}

          <div className="grid gap-5 xl:grid-cols-[1.3fr_.7fr]">
            <div className="rounded-2xl border bg-white p-5 shadow-sm sm:p-6">
              <h2 className="text-lg font-semibold">Your first planning steps</h2>
              <div className="mt-5 space-y-3">
                {["Create the wedding workspace", "Invite bride-side and groom-side admins", "Import the first guest lists", "Add ceremonies and venues"].map((item, index) => <div key={item} className="flex items-center gap-3 rounded-xl p-3" style={{ background: "var(--paper)" }}><span className="grid h-7 w-7 place-items-center rounded-full border text-xs">{index + 1}</span><span className="text-sm">{item}</span></div>)}
              </div>
            </div>
            <div className="rounded-2xl p-6 text-white" style={{ background: "#38332d" }}>
              <div className="text-sm" style={{ color: "#d7c7ac" }}>THE BIG DAYS</div>
              <div className="mt-3 text-3xl font-semibold">23–24 May 2027</div>
              <p className="mt-2 text-sm" style={{ color: "#d7d0c6" }}>Coimbatore, Tamil Nadu</p>
              <div className="my-6 h-px" style={{ background: "#625b52" }} />
              <div className="flex items-center gap-3"><CalendarDays size={20} /> Wedding celebrations</div>
              <div className="mt-5 flex items-center gap-2 text-xs"><MapPin size={14} /> Venue details to be added</div>
            </div>
          </div>

          <div className="mt-6 rounded-2xl border bg-white p-5">
            <div className="flex items-center gap-2 text-sm font-semibold"><Heart size={17} style={{ color: "var(--gold)" }} /> {weddingName} connected</div>
            <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Your profile and wedding workspace are loaded directly from Supabase. Dashboard figures remain placeholders until the planning modules are implemented.</p>
          </div>
        </section>
      </div>
    </main>
  );
}
