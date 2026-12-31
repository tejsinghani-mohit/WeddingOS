"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { Plus, RefreshCw, ShieldCheck, Trash2, UserRound, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

type AdminRole = "super_admin" | "bride_admin" | "groom_admin";
type AdminSide = "bride" | "groom" | "both";
type Admin = { id: string; full_name: string; email: string; role: AdminRole; side: AdminSide | null; is_active: boolean };
type Draft = { full_name: string; email: string; role: AdminRole; side: AdminSide; is_active: boolean };
const blank: Draft = { full_name: "", email: "", role: "bride_admin", side: "bride", is_active: true };

export function SuperAdminManagement({ weddingId, currentUserId }: { weddingId: string; currentUserId: string }) {
  const [admins, setAdmins] = useState<Admin[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [adding, setAdding] = useState(false);
  const [newAdmin, setNewAdmin] = useState<Draft>(blank);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    const { data, error: queryError } = await supabase.from("users")
      .select("id,full_name,email,role,side,is_active").eq("wedding_id", weddingId)
      .in("role", ["super_admin", "bride_admin", "groom_admin"]).order("role").order("full_name");
    if (queryError) setError(queryError.message);
    else {
      const rows = (data ?? []) as Admin[];
      setAdmins(rows);
      setDrafts(Object.fromEntries(rows.map((row) => [row.id, {
        full_name: row.full_name, email: row.email, role: row.role, side: row.side ?? "both", is_active: row.is_active,
      }])));
    }
    setLoading(false);
  }, [weddingId]);
  useEffect(() => { void load(); }, [load]);

  async function invoke(body: Record<string, unknown>, id = "new") {
    setBusyId(id); setError(""); setNotice("");
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) throw new Error("Please sign in again.");
      const { data, error: invokeError } = await supabase.functions.invoke("manage-wedding-admin", {
        body: { ...body, wedding_id: weddingId },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      // Supabase may return the function's JSON error body alongside FunctionsHttpError.
      // Prefer that actionable server message over the generic non-2xx wrapper.
      if (data?.error) throw new Error(data.error);
      if (invokeError) {
        let detail = invokeError.message;
        const context = (invokeError as { context?: Response }).context;
        if (context && typeof context.json === "function") {
          try {
            const payload = await context.clone().json() as { error?: string; message?: string };
            detail = payload.error ?? payload.message ?? detail;
          } catch { /* retain the SDK message when no JSON body is available */ }
        }
        throw new Error(detail);
      }
      setNotice(data?.message ?? "Admin account updated.");
      await load();
      return true;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Admin operation failed.");
      return false;
    } finally { setBusyId(""); }
  }

  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const ok = await invoke({ action: "create", ...newAdmin });
    if (ok) { setNewAdmin(blank); setAdding(false); }
  }
  async function save(admin: Admin) {
    const draft = drafts[admin.id];
    if (!draft) return;
    await invoke({ action: "update", target_user_id: admin.id, ...draft }, admin.id);
  }
  async function remove(admin: Admin) {
    if (admin.id === currentUserId) { setError("You cannot delete your own account."); return; }
    if (!window.confirm(`Permanently delete ${admin.full_name} (${admin.email})? Their WeddingOS admin profile and Supabase login will be removed.`)) return;
    await invoke({ action: "delete", target_user_id: admin.id }, admin.id);
  }

  const field = "mt-1 w-full rounded-lg border bg-white px-3 py-2 text-sm";
  const fieldStyle = { borderColor: "var(--line)", color: "var(--ink)" };
  function updateDraft(id: string, patch: Partial<Draft>) {
    setDrafts((current) => ({ ...current, [id]: { ...current[id], ...patch } }));
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div><div className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--gold-dark)" }}>Access & security</div>
          <h1 className="mt-2 font-serif text-3xl font-semibold">Admin Management</h1>
          <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>View and manage every administrator account in this wedding workspace.</p></div>
        <div className="flex gap-2">
          <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs font-medium disabled:opacity-60" style={{ borderColor: "var(--line)" }}><RefreshCw size={14} className={loading ? "animate-spin" : ""}/>Refresh</button>
          <button type="button" onClick={() => { setAdding((v) => !v); setError(""); setNotice(""); }} className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-xs font-semibold text-white" style={{ background: "var(--ink)" }}>{adding ? <X size={14}/> : <Plus size={14} />}{adding ? "Close" : "Add admin"}</button>
        </div>
      </div>
      <div className="rounded-xl border bg-white p-4 text-sm" style={{ borderColor: "var(--line)" }}>
        <div className="flex items-start gap-3"><ShieldCheck size={19} className="mt-0.5 shrink-0" style={{ color: "var(--gold-dark)" }}/><div><strong>Protected administration</strong><p className="mt-1" style={{ color: "var(--muted)" }}>Only an active Super Admin can perform these operations. You cannot delete or deactivate yourself, and the last active Super Admin cannot be deleted, deactivated or demoted.</p></div></div>
      </div>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      {adding && <form onSubmit={add} className="rounded-xl border bg-white p-4" style={{ borderColor: "var(--line)" }}>
        <h2 className="font-semibold">Add administrator</h2><p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>An invitation email will be sent to the new administrator.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-medium">Full name<input required maxLength={120} value={newAdmin.full_name} onChange={(e) => setNewAdmin({ ...newAdmin, full_name: e.target.value })} className={field} style={fieldStyle}/></label>
          <label className="text-xs font-medium">Email address<input required type="email" value={newAdmin.email} onChange={(e) => setNewAdmin({ ...newAdmin, email: e.target.value })} className={field} style={fieldStyle}/></label>
          <label className="text-xs font-medium">Role<select value={newAdmin.role} onChange={(e) => setNewAdmin({ ...newAdmin, role: e.target.value as AdminRole })} className={field} style={fieldStyle}><option value="bride_admin">Bride Admin</option><option value="groom_admin">Groom Admin</option><option value="super_admin">Super Admin</option></select></label>
          <label className="text-xs font-medium">Family side<select value={newAdmin.side} onChange={(e) => setNewAdmin({ ...newAdmin, side: e.target.value as AdminSide })} className={field} style={fieldStyle}><option value="bride">Bride</option><option value="groom">Groom</option><option value="both">Both</option></select></label>
        </div>
        <button disabled={busyId === "new"} className="mt-3 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--gold-dark)" }}>{busyId === "new" ? "Sending invitation…" : "Create & invite admin"}</button>
      </form>}
      <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-sm" style={{ color: "var(--muted)" }}>{admins.length} administrator account(s)</p><div className="flex gap-3 text-xs" style={{ color: "var(--muted)" }}><span>{admins.filter(a => a.is_active).length} active</span><span>{admins.filter(a => !a.is_active).length} inactive</span></div></div>
      {loading ? <div className="rounded-xl border bg-white p-6 text-sm" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>Loading administrator accounts…</div> : admins.length === 0 ? <div className="rounded-xl border bg-white p-6 text-sm" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>No administrator accounts found.</div> : <div className="space-y-3">
        {admins.map((admin) => {
          const draft = drafts[admin.id] ?? { full_name: admin.full_name, email: admin.email, role: admin.role, side: admin.side ?? "both", is_active: admin.is_active };
          const changed = draft.full_name !== admin.full_name || draft.email !== admin.email || draft.role !== admin.role || draft.side !== (admin.side ?? "both") || draft.is_active !== admin.is_active;
          return <article key={admin.id} className="rounded-xl border bg-white p-4 shadow-sm" style={{ borderColor: "var(--line)" }}>
            <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: "var(--soft)", color: "var(--gold-dark)" }}><UserRound size={18}/></span><div className="min-w-0"><div className="font-semibold">{admin.full_name || "Unnamed administrator"} {admin.id === currentUserId && <span className="text-xs font-normal" style={{ color: "var(--muted)" }}>(You)</span>}</div><div className="break-all text-xs" style={{ color: "var(--muted)" }}>{admin.email}</div></div></div><span className="rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: admin.is_active ? "#eaf6ee" : "#f4eeee", color: admin.is_active ? "#25643b" : "#8b3d3d" }}>{admin.is_active ? "Active" : "Inactive"}</span></div>
            <div className="mt-4 grid gap-2 sm:grid-cols-2 xl:grid-cols-4">
              <label className="text-xs font-medium">Full name<input value={draft.full_name} onChange={(e) => updateDraft(admin.id, { full_name: e.target.value })} className={field} style={fieldStyle}/></label>
              <label className="text-xs font-medium">Email<input type="email" value={draft.email} onChange={(e) => updateDraft(admin.id, { email: e.target.value })} className={field} style={fieldStyle}/></label>
              <label className="text-xs font-medium">Role<select value={draft.role} onChange={(e) => updateDraft(admin.id, { role: e.target.value as AdminRole })} className={field} style={fieldStyle}><option value="super_admin">Super Admin</option><option value="bride_admin">Bride Admin</option><option value="groom_admin">Groom Admin</option></select></label>
              <label className="text-xs font-medium">Family side<select value={draft.side} onChange={(e) => updateDraft(admin.id, { side: e.target.value as AdminSide })} className={field} style={fieldStyle}><option value="bride">Bride</option><option value="groom">Groom</option><option value="both">Both</option></select></label>
            </div>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><label className="flex items-center gap-2 text-xs font-medium"><input type="checkbox" checked={draft.is_active} disabled={admin.id === currentUserId} onChange={(e) => updateDraft(admin.id, { is_active: e.target.checked })}/>Account active</label><div className="flex gap-2"><button type="button" onClick={() => void remove(admin)} disabled={busyId === admin.id || admin.id === currentUserId} className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-40" style={{ borderColor: "var(--line)", color: "#9b3030" }}><Trash2 size={14}/>Delete</button><button type="button" onClick={() => void save(admin)} disabled={!changed || !draft.full_name.trim() || !draft.email.trim() || busyId === admin.id} className="rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-40" style={{ background: "var(--ink)" }}>{busyId === admin.id ? "Saving…" : "Save changes"}</button></div></div>
          </article>;
        })}
      </div>}
    </section>
  );
}
