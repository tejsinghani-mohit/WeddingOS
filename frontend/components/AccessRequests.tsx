"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type WeddingInfo = { id: string; name: string };
type RequestRow = {
  id: string;
  email: string;
  full_name: string;
  requested_role?: string;
  requested_side?: string;
  status: string;
  requested_at: string;
  review_note?: string | null;
};

function pretty(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function AccessRequestPanel({ userId, email, fullName }: { userId: string; email: string; fullName: string }) {
  const [wedding, setWedding] = useState<WeddingInfo | null>(null);
  const [adminRequests, setAdminRequests] = useState<RequestRow[]>([]);
  const [guestRequests, setGuestRequests] = useState<RequestRow[]>([]);
  const [adminRole, setAdminRole] = useState("bride_admin");
  const [guestSide, setGuestSide] = useState("bride");
  const [name, setName] = useState(fullName);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    const [{ data: weddingData, error: weddingError }, { data: adminData }, { data: guestData }] = await Promise.all([
      supabase.rpc("get_wedding_registration_info"),
      supabase.from("admin_access_requests").select("id,email,full_name,requested_role,status,requested_at,review_note").eq("auth_user_id", userId).order("requested_at", { ascending: false }),
      supabase.from("guest_access_requests").select("id,email,full_name,requested_side,status,requested_at,review_note").eq("auth_user_id", userId).order("requested_at", { ascending: false }),
    ]);
    if (weddingError) setError(weddingError.message);
    const firstWedding = Array.isArray(weddingData) ? weddingData[0] : null;
    if (firstWedding) setWedding(firstWedding as WeddingInfo);
    setAdminRequests((adminData ?? []) as RequestRow[]);
    setGuestRequests((guestData ?? []) as RequestRow[]);
  }

  useEffect(() => { void refresh(); }, [userId]);

  async function submitRequest(kind: "admin" | "guest") {
    if (!wedding) { setError("Wedding workspace could not be found. Contact the super-admin."); return; }
    setBusy(true); setError(""); setNotice("");
    const result = kind === "admin"
      ? await supabase.rpc("request_admin_access", { target_wedding_id: wedding.id, requested_role: adminRole, applicant_name: name })
      : await supabase.rpc("request_guest_access", { target_wedding_id: wedding.id, requested_side: guestSide, applicant_name: name });
    if (result.error) setError(result.error.message);
    else {
      setNotice(kind === "admin" ? "Administrator access request submitted. The super-admin must approve it." : "Guest access request submitted. The relevant family administrator must approve it.");
      await refresh();
    }
    setBusy(false);
  }

  return (
    <section className="mt-6 rounded-2xl border bg-white p-6" style={{ borderColor: "var(--line)" }}>
      <h2 className="text-xl font-semibold">Request WeddingOS access</h2>
      <p className="mt-2 text-sm" style={{ color: "var(--muted)" }}>{wedding ? wedding.name : "Loading wedding workspace…"} · Signed in as {email}</p>
      <label className="mt-5 block text-sm font-medium">Your full name
        <input value={name} onChange={(e) => setName(e.target.value)} className="mt-2 w-full rounded-xl border px-3 py-2.5" style={{ borderColor: "var(--line)" }} />
      </label>
      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl p-4" style={{ background: "var(--paper)" }}>
          <h3 className="font-semibold">Administrator access</h3>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>For bride-side or groom-side organisers. Approval is handled by the super-admin.</p>
          <select value={adminRole} onChange={(e) => setAdminRole(e.target.value)} className="mt-3 w-full rounded-lg border bg-white px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }}>
            <option value="bride_admin">Bride admin</option><option value="groom_admin">Groom admin</option>
          </select>
          <button disabled={busy || !wedding || !name.trim()} onClick={() => void submitRequest("admin")} className="mt-3 w-full rounded-lg px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--ink)" }}>Request admin access</button>
        </div>
        <div className="rounded-xl p-4" style={{ background: "var(--paper)" }}>
          <h3 className="font-semibold">Guest access</h3>
          <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>For invited family members and guests. Both-side requests go to the super-admin.</p>
          <select value={guestSide} onChange={(e) => setGuestSide(e.target.value)} className="mt-3 w-full rounded-lg border bg-white px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }}>
            <option value="bride">Bride side</option><option value="groom">Groom side</option><option value="both">Both sides</option>
          </select>
          <button disabled={busy || !wedding || !name.trim()} onClick={() => void submitRequest("guest")} className="mt-3 w-full rounded-lg px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--gold)" }}>Request guest access</button>
        </div>
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      <div className="mt-6 space-y-4">
        <div><h3 className="text-sm font-semibold">Your administrator requests</h3>
          {adminRequests.length === 0 ? <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>No administrator requests yet.</p> : adminRequests.map((r) => <div key={r.id} className="mt-2 flex items-center justify-between gap-3 rounded-lg border p-3 text-sm" style={{ borderColor: "var(--line)" }}><span>{pretty(r.requested_role ?? "admin")}</span><span className="text-xs font-semibold capitalize">{r.status}</span></div>)}
        </div>
        <div><h3 className="text-sm font-semibold">Your guest requests</h3>
          {guestRequests.length === 0 ? <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>No guest requests yet.</p> : guestRequests.map((r) => <div key={r.id} className="mt-2 flex items-center justify-between gap-3 rounded-lg border p-3 text-sm" style={{ borderColor: "var(--line)" }}><span>{pretty(r.requested_side ?? "guest")}</span><span className="text-xs font-semibold capitalize">{r.status}</span></div>)}
        </div>
      </div>
    </section>
  );
}

export function ApprovalQueues({ weddingId, role, side }: { weddingId: string; role: string; side: string | null }) {
  const [adminRows, setAdminRows] = useState<RequestRow[]>([]);
  const [guestRows, setGuestRows] = useState<RequestRow[]>([]);
  const [busyId, setBusyId] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");

  async function refresh() {
    const adminQuery = supabase.from("admin_access_requests").select("id,email,full_name,requested_role,status,requested_at").eq("wedding_id", weddingId).eq("status", "pending").order("requested_at");
    const guestQuery = supabase.from("guest_access_requests").select("id,email,full_name,requested_side,status,requested_at").eq("wedding_id", weddingId).eq("status", "pending").order("requested_at");
    const [{ data: a, error: ae }, { data: g, error: ge }] = await Promise.all([adminQuery, guestQuery]);
    if (ae || ge) setError(ae?.message ?? ge?.message ?? "Could not load approval queue.");
    setAdminRows((a ?? []) as RequestRow[]);
    setGuestRows((g ?? []) as RequestRow[]);
  }

  useEffect(() => { void refresh(); }, [weddingId]);

  async function review(kind: "admin" | "guest", id: string, decision: "approved" | "rejected") {
    setBusyId(id); setError("");
    const result = kind === "admin"
      ? await supabase.rpc("review_admin_access_request", { request_id: id, decision, reviewer_note: note || null })
      : await supabase.rpc("review_guest_access_request", { request_id: id, decision, reviewer_note: note || null });
    if (result.error) setError(result.error.message);
    else { setNote(""); await refresh(); }
    setBusyId("");
  }

  const visibleAdminRows = role === "super_admin" ? adminRows : [];
  const visibleGuestRows = guestRows.filter((r) => role === "super_admin" || (r.requested_side === side));

  function RequestCard({ row, kind }: { row: RequestRow; kind: "admin" | "guest" }) {
    const label = kind === "admin" ? pretty(row.requested_role ?? "") : pretty(row.requested_side ?? "");
    return <div key={row.id} className="rounded-xl border p-4" style={{ borderColor: "var(--line)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><div className="font-semibold">{row.full_name}</div><div className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{row.email}</div><div className="mt-2 text-xs font-medium">{label}</div></div>
        <div className="flex gap-2">
          <button disabled={!!busyId} onClick={() => void review(kind, row.id, "approved")} className="rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" style={{ background: "#356b50" }}>{busyId === row.id ? "Saving…" : "Approve"}</button>
          <button disabled={!!busyId} onClick={() => void review(kind, row.id, "rejected")} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--line)" }}>Reject</button>
        </div>
      </div>
    </div>;
  }

  return <section className="mt-7 rounded-2xl border bg-white p-6" style={{ borderColor: "var(--line)" }}>
    <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Access approvals</h2><p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>Review access requests for your authorised scope.</p></div><button onClick={() => void refresh()} className="rounded-lg border px-3 py-2 text-xs" style={{ borderColor: "var(--line)" }}>Refresh</button></div>
    <label className="mt-4 block text-xs font-medium">Optional review note<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason or instructions" className="mt-2 w-full rounded-lg border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} /></label>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {role === "super_admin" && <div className="mt-5"><h3 className="mb-3 text-sm font-semibold">Administrator requests ({visibleAdminRows.length})</h3>{visibleAdminRows.length ? <div className="space-y-3">{visibleAdminRows.map((r) => <RequestCard key={r.id} row={r} kind="admin" />)}</div> : <p className="text-sm" style={{ color: "var(--muted)" }}>No pending administrator requests.</p>}</div>}
    <div className="mt-6"><h3 className="mb-3 text-sm font-semibold">Guest requests ({visibleGuestRows.length})</h3>{visibleGuestRows.length ? <div className="space-y-3">{visibleGuestRows.map((r) => <RequestCard key={r.id} row={r} kind="guest" />)}</div> : <p className="text-sm" style={{ color: "var(--muted)" }}>No pending guest requests for your side.</p>}</div>
  </section>;
}
