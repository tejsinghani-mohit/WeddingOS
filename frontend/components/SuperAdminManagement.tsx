"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, ShieldCheck, UserRound, UserX } from "lucide-react";
import { supabase } from "@/lib/supabase";

type SuperAdmin = {
  id: string;
  full_name: string;
  email: string;
  is_active: boolean;
};

export function SuperAdminManagement({ weddingId, currentUserId }: { weddingId: string; currentUserId: string }) {
  const [admins, setAdmins] = useState<SuperAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [draftNames, setDraftNames] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    const { data, error: queryError } = await supabase
      .from("users")
      .select("id,full_name,email,is_active")
      .eq("wedding_id", weddingId)
      .eq("role", "super_admin")
      .order("full_name");
    if (queryError) setError(queryError.message);
    else {
      const rows = (data ?? []) as SuperAdmin[];
      setAdmins(rows);
      setDraftNames(Object.fromEntries(rows.map((row) => [row.id, row.full_name ?? ""])));
    }
    setLoading(false);
  }, [weddingId]);

  useEffect(() => { void load(); }, [load]);

  async function save(admin: SuperAdmin) {
    setBusyId(admin.id);
    setError("");
    setNotice("");
    const { error: updateError } = await supabase.rpc("manage_super_admin", {
      target_user_id: admin.id,
      new_full_name: draftNames[admin.id]?.trim() || null,
      set_active: null,
    });
    if (updateError) setError(updateError.message);
    else {
      setNotice("Super Admin details updated.");
      await load();
    }
    setBusyId("");
  }

  async function toggleActive(admin: SuperAdmin) {
    if (admin.id === currentUserId) return;
    const nextActive = !admin.is_active;
    const prompt = nextActive
      ? `Reactivate ${admin.full_name}'s Super Admin account?`
      : `Deactivate ${admin.full_name}'s Super Admin account? They will lose admin access immediately.`;
    if (!window.confirm(prompt)) return;
    setBusyId(admin.id);
    setError("");
    setNotice("");
    const { error: updateError } = await supabase.rpc("manage_super_admin", {
      target_user_id: admin.id,
      new_full_name: null,
      set_active: nextActive,
    });
    if (updateError) setError(updateError.message);
    else {
      setNotice(nextActive ? "Super Admin account reactivated." : "Super Admin account deactivated.");
      await load();
    }
    setBusyId("");
  }

  return (
    <section className="space-y-4">
      <div>
        <div className="text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--gold-dark)" }}>Access & security</div>
        <h1 className="mt-2 font-serif text-3xl font-semibold">Super Admin Management</h1>
        <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>Review and maintain the Super Admin accounts for this wedding workspace.</p>
      </div>
      <div className="rounded-xl border bg-white p-4 text-sm" style={{ borderColor: "var(--line)" }}>
        <div className="flex items-start gap-3">
          <ShieldCheck size={19} className="mt-0.5 shrink-0" style={{ color: "var(--gold-dark)" }} />
          <div><strong>Protected account controls</strong><p className="mt-1" style={{ color: "var(--muted)" }}>You cannot deactivate your own account or deactivate the last active Super Admin. Account deletion is intentionally not offered here; deactivation preserves the audit trail and identity record.</p></div>
        </div>
      </div>
      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{notice}</p>}
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm" style={{ color: "var(--muted)" }}>{admins.length} Super Admin account(s)</p>
        <button type="button" onClick={() => void load()} disabled={loading} className="inline-flex items-center gap-2 rounded-lg border bg-white px-3 py-2 text-xs font-medium disabled:opacity-60" style={{ borderColor: "var(--line)" }}><RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Refresh</button>
      </div>
      {loading ? <div className="rounded-xl border bg-white p-6 text-sm" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>Loading Super Admin accounts…</div> : admins.length === 0 ? <div className="rounded-xl border bg-white p-6 text-sm" style={{ borderColor: "var(--line)", color: "var(--muted)" }}>No Super Admin accounts were found.</div> : (
        <div className="space-y-3">
          {admins.map((admin) => (
            <article key={admin.id} className="rounded-xl border bg-white p-4 shadow-sm" style={{ borderColor: "var(--line)" }}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: "var(--soft)", color: "var(--gold-dark)" }}><UserRound size={18} /></span>
                  <div className="min-w-0"><div className="font-semibold">{admin.full_name || "Unnamed administrator"} {admin.id === currentUserId && <span className="text-xs font-normal" style={{ color: "var(--muted)" }}>(You)</span>}</div><div className="break-all text-xs" style={{ color: "var(--muted)" }}>{admin.email}</div></div>
                </div>
                <span className="rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: admin.is_active ? "#eaf6ee" : "#f4eeee", color: admin.is_active ? "#25643b" : "#8b3d3d" }}>{admin.is_active ? "Active" : "Inactive"}</span>
              </div>
              <div className="mt-4 grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto_auto]">
                <label className="text-xs font-medium" style={{ color: "var(--muted)" }}>Display name<input value={draftNames[admin.id] ?? ""} onChange={(event) => setDraftNames((current) => ({ ...current, [admin.id]: event.target.value }))} className="mt-1 w-full rounded-lg border px-3 py-2 text-sm font-normal" style={{ borderColor: "var(--line)", color: "var(--ink)" }} /></label>
                <button type="button" onClick={() => void save(admin)} disabled={busyId === admin.id || !(draftNames[admin.id] ?? "").trim() || draftNames[admin.id] === admin.full_name} className="self-end rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--ink)" }}>{busyId === admin.id ? "Saving…" : "Save details"}</button>
                <button type="button" onClick={() => void toggleActive(admin)} disabled={busyId === admin.id || admin.id === currentUserId} className="inline-flex items-center justify-center gap-2 self-end rounded-lg border px-3 py-2 text-sm font-medium disabled:opacity-40" style={{ borderColor: "var(--line)" }}><UserX size={15} />{admin.is_active ? "Deactivate" : "Reactivate"}</button>
              </div>
              {admin.id === currentUserId && <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>Your own account cannot be deactivated from this screen.</p>}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
