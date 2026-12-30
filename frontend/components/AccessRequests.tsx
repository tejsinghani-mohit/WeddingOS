"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

type WeddingInfo = { id: string; name: string };
type RequestRow = {
  id: string; email: string; full_name: string; family_name?: string | null;
  phone?: string | null; relationship?: string | null; origin_country?: string | null;
  origin_location?: string | null; dietary_requirements?: string | null; notes?: string | null;
  requested_role?: string; requested_side?: string; status: string; requested_at: string; review_note?: string | null;
};

function pretty(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function AccessRequestPanel({ userId, email, fullName }: { userId: string; email: string; fullName: string }) {
  const [wedding, setWedding] = useState<WeddingInfo | null>(null);
  const [guestRequests, setGuestRequests] = useState<RequestRow[]>([]);
  const [guestSide, setGuestSide] = useState("bride");
  const [name, setName] = useState(fullName);
  const [familyName, setFamilyName] = useState("");
  const [phone, setPhone] = useState("");
  const [relationship, setRelationship] = useState("");
  const [country, setCountry] = useState("");
  const [city, setCity] = useState("");
  const [diet, setDiet] = useState("Veg");
  const [notes, setNotes] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  async function refresh() {
    const [{ data: weddingData, error: weddingError }, { data: guestData }] = await Promise.all([
      supabase.rpc("get_wedding_registration_info"),
      supabase.from("guest_access_requests").select("id,email,full_name,family_name,phone,relationship,origin_country,origin_location,dietary_requirements,notes,requested_side,status,requested_at,review_note").eq("auth_user_id", userId).order("requested_at", { ascending: false }),
    ]);
    if (weddingError) setError(weddingError.message);
    const firstWedding = Array.isArray(weddingData) ? weddingData[0] : null;
    if (firstWedding) setWedding(firstWedding as WeddingInfo);
    setGuestRequests((guestData ?? []) as RequestRow[]);
  }

  useEffect(() => { void refresh(); }, [userId]);

  async function submitRequest() {
    if (!wedding) { setError("Wedding workspace could not be found. Contact the super-admin."); return; }
    if (!name.trim() || !familyName.trim() || !country.trim() || !city.trim()) {
      setError("Please complete your first name, last name, country and city."); return;
    }
    setBusy(true); setError(""); setNotice("");
    const result = await supabase.rpc("request_guest_access", {
      target_wedding_id: wedding.id, requested_side: guestSide, applicant_name: name.trim(),
      applicant_family_name: familyName.trim(), applicant_phone: phone.trim(),
      applicant_relationship: relationship.trim(), applicant_country: country.trim(),
      applicant_city: city.trim(), applicant_dietary: diet, applicant_notes: notes.trim(),
    });
    if (result.error) setError(result.error.message);
    else {
      setNotice("Your details have been submitted. They will appear in the Guest & Families directory after approval.");
      await refresh();
    }
    setBusy(false);
  }

  const inputClass = "mt-1 w-full rounded-lg border bg-white px-3 py-2 text-[13px]";
  const inputStyle = { borderColor: "var(--line)" };

  return (
    <section className="mt-4 rounded-2xl border bg-white p-4 shadow-sm sm:p-5" style={{ borderColor: "var(--line)" }}>
      <h2 className="text-lg font-semibold">Guest registration</h2>
      <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{wedding ? wedding.name : "Loading wedding workspace…"} · Signed in as {email}</p>
      <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>Enter your details and choose your family side. An organiser will review your request before your profile is added to the guest directory.</p>
      <div className="mt-3 rounded-2xl border p-3 sm:p-4" style={{ borderColor: "var(--line)", background: "var(--paper)" }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">First name<input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} style={inputStyle} /></label>
          <label className="text-sm font-medium">Last name<input required value={familyName} onChange={(e) => setFamilyName(e.target.value)} className={inputClass} style={inputStyle} /></label>
          <label className="text-sm font-medium sm:col-span-2">Email address<input readOnly value={email} className={inputClass+" bg-slate-50"} style={inputStyle} /></label>
          <label className="text-sm font-medium">Phone number<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} style={inputStyle} /></label>
          <label className="text-sm font-medium">Relationship to the couple<input value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder="e.g. Cousin, Friend" className={inputClass} style={inputStyle} /></label>
          <label className="text-sm font-medium">Country<input required value={country} onChange={(e) => setCountry(e.target.value)} placeholder="Country" className={inputClass} style={inputStyle} /></label>
          <label className="text-sm font-medium">City / town<input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City or town" className={inputClass} style={inputStyle} /></label>
          <label className="text-sm font-medium">Dietary preference<select value={diet} onChange={(e) => setDiet(e.target.value)} className={inputClass} style={inputStyle}><option>Veg</option><option>Non-veg</option><option>Other / Prefer to specify</option></select></label>
        </div>
        <div className="mt-3 border-t pt-3" style={{ borderColor: "var(--line)" }}>
          <h3 className="text-sm font-semibold">Family side</h3>
          <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Select guest family side">
          {(["bride", "groom"] as const).map((side) => {
            const selected = guestSide === side;
            return <button key={side} type="button" role="radio" aria-checked={selected} onClick={() => setGuestSide(side)} className="rounded-lg border-2 p-2.5 text-left" style={{ borderColor: selected ? "var(--gold)" : "var(--line)", background: selected ? "var(--soft)" : "white" }}><span className="font-semibold">{side === "bride" ? "Bride" : "Groom"}</span><span className="mt-0.5 block text-[11px]" style={{ color: "var(--muted)" }}>{side === "bride" ? "Bride-side guest" : "Groom-side guest"}</span></button>;
          })}
          </div>
        </div>
        <label className="mt-3 block text-sm font-medium">Notes / special requirements<textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className={inputClass} style={inputStyle} /></label>
      </div>
      <button disabled={busy || !wedding} onClick={() => void submitRequest()} className="mt-3 w-full rounded-xl px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--gold)" }}>{busy ? "Submitting…" : "Submit guest registration"}</button>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      <div className="mt-6 space-y-2"><h3 className="text-sm font-semibold">Your guest requests</h3>
        {guestRequests.length === 0 ? <p className="text-xs" style={{ color: "var(--muted)" }}>No guest requests yet.</p> : guestRequests.map((r) => <div key={r.id} className="rounded-lg border p-3 text-sm" style={{ borderColor: "var(--line)" }}><div className="flex justify-between gap-3"><span>{pretty(r.requested_side ?? "guest")}</span><span className="text-xs font-semibold capitalize">{r.status}</span></div>{r.review_note && <p className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{r.review_note}</p>}</div>)}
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
    const guestQuery = supabase.from("guest_access_requests").select("id,email,full_name,family_name,phone,relationship,origin_country,origin_location,dietary_requirements,notes,requested_side,status,requested_at").eq("wedding_id", weddingId).eq("status", "pending").order("requested_at");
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
    return <div key={row.id} className="rounded-xl border p-4 shadow-sm" style={{ borderColor: "var(--line)" }}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><div className="font-semibold">{row.full_name} {kind === "guest" ? row.family_name ?? "" : ""}</div><div className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{row.email}</div><div className="mt-2 text-xs font-medium">{label}</div>
          {kind === "guest" && <div className="mt-3 grid gap-1 text-xs" style={{ color: "var(--muted)" }}>
            {row.phone && <span>Phone: {row.phone}</span>}{row.relationship && <span>Relationship: {row.relationship}</span>}
            {(row.origin_location || row.origin_country) && <span>Location: {[row.origin_location,row.origin_country].filter(Boolean).join(", ")}</span>}
            {row.dietary_requirements && <span>Diet: {row.dietary_requirements}</span>}{row.notes && <span>Notes: {row.notes}</span>}
          </div>}
        </div>
        <div className="flex gap-2"><button disabled={!!busyId} onClick={() => void review(kind, row.id, "approved")} className="rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" style={{ background: "#356b50" }}>{busyId === row.id ? "Saving…" : "Approve"}</button><button disabled={!!busyId} onClick={() => void review(kind, row.id, "rejected")} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--line)" }}>Reject</button></div>
      </div>
    </div>;
  }

  return <section className="mt-6 mb-6 rounded-2xl border bg-white p-5 shadow-sm sm:mb-8 sm:p-6" style={{ borderColor: "var(--line)" }}>
    <div className="flex items-center justify-between gap-3"><div><h2 className="text-lg font-semibold">Access approvals</h2><p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>Review access requests for your authorised scope.</p></div><button onClick={() => void refresh()} className="rounded-lg border px-3 py-2 text-xs" style={{ borderColor: "var(--line)" }}>Refresh</button></div>
    <label className="mt-4 block text-xs font-medium">Optional review note<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason or instructions" className="mt-2 w-full rounded-lg border px-3 py-2 text-sm" style={{ borderColor: "var(--line)" }} /></label>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {role === "super_admin" && <div className="mt-5"><h3 className="mb-3 text-sm font-semibold">Administrator requests ({visibleAdminRows.length})</h3>{visibleAdminRows.length ? <div className="space-y-3">{visibleAdminRows.map((r) => <RequestCard key={r.id} row={r} kind="admin" />)}</div> : <p className="text-sm" style={{ color: "var(--muted)" }}>No pending administrator requests.</p>}</div>}
    <div className="mt-5 border-t pt-4" style={{ borderColor: "var(--line)" }}><h3 className="mb-3 text-sm font-semibold">Guest requests ({visibleGuestRows.length})</h3>{visibleGuestRows.length ? <div className="space-y-3">{visibleGuestRows.map((r) => <RequestCard key={r.id} row={r} kind="guest" />)}</div> : <p className="text-sm" style={{ color: "var(--muted)" }}>No pending guest requests for your side.</p>}</div>
  </section>;
}
