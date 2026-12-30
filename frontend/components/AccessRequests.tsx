"use client";

import { useEffect, useMemo, useRef, useState } from "react";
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
  const [countryQuery, setCountryQuery] = useState("");
  const [city, setCity] = useState("");
  const [countries, setCountries] = useState<string[]>([]);
  const [cities, setCities] = useState<string[]>([]);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [countryMenuOpen, setCountryMenuOpen] = useState(false);
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const [countryActiveIndex, setCountryActiveIndex] = useState(0);
  const [cityActiveIndex, setCityActiveIndex] = useState(0);
  const countryFieldRef = useRef<HTMLDivElement>(null);
  const cityFieldRef = useRef<HTMLDivElement>(null);
  const [diet, setDiet] = useState("Veg");
  const [dietOther, setDietOther] = useState("");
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

  useEffect(() => {
    let active = true;
    fetch("https://countriesnow.space/api/v0.1/countries/positions")
      .then((response) => { if (!response.ok) throw new Error("Country list unavailable"); return response.json(); })
      .then((result: { data?: { name?: string }[] }) => {
        if (active) setCountries((result.data ?? []).map((item) => item.name ?? "").filter(Boolean).sort((a, b) => a.localeCompare(b)));
      })
      .catch(() => { if (active) setError("Country suggestions are temporarily unavailable. You can still enter a country manually."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!country) { setCities([]); return; }
    let active = true;
    setCitiesLoading(true);
    fetch("https://countriesnow.space/api/v0.1/countries/cities", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ country }),
    }).then((response) => { if (!response.ok) throw new Error("City list unavailable"); return response.json(); })
      .then((result: { data?: string[] }) => { if (active) setCities((result.data ?? []).filter(Boolean).sort((a, b) => a.localeCompare(b))); })
      .catch(() => { if (active) setCities([]); })
      .finally(() => { if (active) setCitiesLoading(false); });
    return () => { active = false; };
  }, [country]);

  useEffect(() => {
    function closeMenus(event: PointerEvent) {
      const target = event.target as Node;
      if (!countryFieldRef.current?.contains(target)) setCountryMenuOpen(false);
      if (!cityFieldRef.current?.contains(target)) setCityMenuOpen(false);
    }
    document.addEventListener("pointerdown", closeMenus);
    return () => document.removeEventListener("pointerdown", closeMenus);
  }, []);

  const countryAliases: Record<string, string> = { uae: "United Arab Emirates", usa: "United States", uk: "United Kingdom" };
  const countrySuggestions = useMemo(() => {
    const term = countryQuery.trim().toLowerCase();
    if (!term) return [];
    const matches = countries.filter((item) => item.toLowerCase().includes(term));
    const alias = countryAliases[term];
    if (alias && countries.includes(alias) && !matches.includes(alias)) matches.unshift(alias);
    return matches.slice(0, 10);
  }, [countries, countryQuery]);
  const citySuggestions = useMemo(() => {
    const term = city.trim().toLowerCase();
    return (term ? cities.filter((item) => item.toLowerCase().includes(term)) : cities).slice(0, 8);
  }, [cities, city]);

  function handleCountryKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault(); setCityMenuOpen(false); setCountryMenuOpen(true);
      setCountryActiveIndex((index) => event.key === "ArrowDown" ? Math.min(index + 1, Math.max(0, countrySuggestions.length - 1)) : Math.max(index - 1, 0));
    } else if (event.key === "Enter" && countryMenuOpen) {
      event.preventDefault(); const selected = countrySuggestions[countryActiveIndex];
      if (selected) { setCountry(selected); setCountryQuery(selected); setCity(""); setCountryMenuOpen(false); }
    } else if (event.key === "Escape") setCountryMenuOpen(false);
  }

  function handleCityKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault(); setCountryMenuOpen(false); setCityMenuOpen(true);
      setCityActiveIndex((index) => event.key === "ArrowDown" ? Math.min(index + 1, Math.max(0, citySuggestions.length - 1)) : Math.max(index - 1, 0));
    } else if (event.key === "Enter" && cityMenuOpen) {
      event.preventDefault(); const selected = citySuggestions[cityActiveIndex];
      if (selected) { setCity(selected); setCityMenuOpen(false); }
    } else if (event.key === "Escape") setCityMenuOpen(false);
  }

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
      applicant_city: city.trim(), applicant_dietary: diet === "Other" ? `Other: ${dietOther.trim()}` : diet, applicant_notes: notes.trim(),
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
      <p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>{wedding ? wedding.name : "Loading wedding workspace…"} · Signed in as {email}</p>
      <p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>Enter your details and choose your family side. An organiser will review your request before your profile is added to the guest directory. Fields marked * are required.</p>
      <div className="mt-3 rounded-2xl border p-3 sm:p-4" style={{ borderColor: "var(--line)", background: "var(--paper)" }}>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm font-medium">First name *<input required value={name} onChange={(e) => setName(e.target.value)} className={inputClass} style={inputStyle} /></label>
          <label className="text-sm font-medium">Last name *<input required value={familyName} onChange={(e) => setFamilyName(e.target.value)} className={inputClass} style={inputStyle} /></label>
          <label className="text-sm font-medium sm:col-span-2">Email address *<input readOnly value={email} className={inputClass+" bg-slate-50"} style={inputStyle} /></label>
          <label className="text-sm font-medium">Phone number<input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={inputClass} style={inputStyle} /></label>
          <label className="text-sm font-medium">Relationship to the couple<input value={relationship} onChange={(e) => setRelationship(e.target.value)} placeholder="e.g. Cousin, Friend" className={inputClass} style={inputStyle} /></label>
          <div ref={countryFieldRef} className="relative text-sm font-medium"><label htmlFor="guest-registration-country">Country *</label><input required id="guest-registration-country" value={countryQuery} onFocus={() => { setCityMenuOpen(false); setCountryMenuOpen(true); }} onKeyDown={handleCountryKeyDown} onChange={(e) => { setCountryQuery(e.target.value); setCountry(""); setCountryActiveIndex(0); setCity(""); setCountryMenuOpen(true); }} placeholder="Start typing a country (e.g. Ind)" className={inputClass} style={inputStyle} />{countryMenuOpen && countryQuery.trim() && <div className="absolute left-0 right-0 top-full z-40 mt-0.5 max-h-52 overflow-y-auto rounded-xl border py-1 shadow-xl" style={{ borderColor: "rgba(255,255,255,.28)", background: "rgba(112,111,108,.96)", color: "#fff", backdropFilter: "blur(12px)" }} role="listbox" aria-label="Matching countries">{countrySuggestions.length ? countrySuggestions.map((item, index) => <button type="button" key={item} role="option" aria-selected={country === item} ref={(element) => { if (index === countryActiveIndex) element?.scrollIntoView({ block: "nearest" }); }} onClick={() => { setCountry(item); setCountryQuery(item); setCity(""); setCountryMenuOpen(false); }} className={`block w-full px-3 py-0.5 text-left text-[13px] leading-5 ${index === countryActiveIndex ? "bg-[#0d6efd] text-white" : "text-white hover:bg-white/15"}`}>{item}</button>) : <p className="px-3 py-1 text-[13px] leading-5 text-white/80">No matching countries</p>}</div>}<span className="mt-1 block text-[11px]" style={{ color: "var(--muted)" }}>Type to search countries.</span></div>
          <div ref={cityFieldRef} className="relative text-sm font-medium"><label htmlFor="guest-registration-city">City / town *</label><input required id="guest-registration-city" value={city} onFocus={() => { setCountryMenuOpen(false); if (country) setCityMenuOpen(true); setCityActiveIndex(0); }} onKeyDown={handleCityKeyDown} onChange={(e) => { setCity(e.target.value); setCityActiveIndex(0); setCityMenuOpen(true); }} disabled={!country} placeholder={country ? (citiesLoading ? "Loading cities…" : "Start typing a city") : "Select country first"} className={inputClass+" disabled:opacity-50"} style={inputStyle} />{cityMenuOpen && country && city.trim() && <div className="absolute left-0 right-0 top-full z-40 mt-0.5 max-h-52 overflow-y-auto rounded-xl border py-1 shadow-xl" style={{ borderColor: "rgba(255,255,255,.28)", background: "rgba(112,111,108,.96)", color: "#fff", backdropFilter: "blur(12px)" }} role="listbox" aria-label="Matching cities">{citySuggestions.length ? citySuggestions.map((item, index) => <button type="button" key={item} role="option" aria-selected={city === item} ref={(element) => { if (index === cityActiveIndex) element?.scrollIntoView({ block: "nearest" }); }} onClick={() => { setCity(item); setCityMenuOpen(false); }} className={`block w-full px-3 py-0.5 text-left text-[13px] leading-5 ${index === cityActiveIndex ? "bg-[#0d6efd] text-white" : "text-white hover:bg-white/15"}`}>{item}</button>) : <p className="px-3 py-1 text-[13px] leading-5 text-white/80">{citiesLoading ? "Loading cities…" : "No matching cities"}</p>}</div>}<span className="mt-1 block text-[11px]" style={{ color: "var(--muted)" }}>You can also enter a city manually.</span></div>
          <div className="sm:col-span-2 grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Dietary preference<select value={diet} onChange={(e) => { setDiet(e.target.value); if (e.target.value !== "Other") setDietOther(""); }} className={inputClass} style={inputStyle}><option value="Veg">Veg</option><option value="Non-veg">Non-veg</option><option value="Other">Other</option></select></label>{diet === "Other" && <label className="text-sm font-medium">Please specify<input value={dietOther} onChange={(e) => setDietOther(e.target.value)} placeholder="Enter dietary preference" className={inputClass} style={inputStyle} /></label>}</div>
        </div>
        <div className="mt-3 border-t pt-3" style={{ borderColor: "var(--line)" }}>
          <h3 className="text-sm font-semibold">Family side *</h3>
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

export function ApprovalQueues({ weddingId, role, side, onGuestApproved }: { weddingId: string; role: string; side: string | null; onGuestApproved?: () => void }) {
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
    else { setNote(""); await refresh(); if (kind === "guest" && decision === "approved") onGuestApproved?.(); }
    setBusyId("");
  }

  const visibleAdminRows = role === "super_admin" ? adminRows : [];
  const visibleGuestRows = guestRows.filter((r) => role === "super_admin" || (r.requested_side === side));

  function RequestCard({ row, kind }: { row: RequestRow; kind: "admin" | "guest" }) {
    const label = kind === "admin" ? pretty(row.requested_role ?? "") : pretty(row.requested_side ?? "");
    return <div key={row.id} className="rounded-lg border p-3" style={{ borderColor: "var(--line)" }}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div><div className="font-semibold">{row.full_name} {kind === "guest" ? row.family_name ?? "" : ""}</div><div className="mt-1 text-xs" style={{ color: "var(--muted)" }}>{row.email}</div><div className="mt-1 text-xs font-medium">{label}</div>
          {kind === "guest" && <div className="mt-2 grid gap-0.5 text-xs" style={{ color: "var(--muted)" }}>
            {row.phone && <span>Phone: {row.phone}</span>}{row.relationship && <span>Relationship: {row.relationship}</span>}
            {(row.origin_location || row.origin_country) && <span>Location: {[row.origin_location,row.origin_country].filter(Boolean).join(", ")}</span>}
            {row.dietary_requirements && <span>Diet: {row.dietary_requirements}</span>}{row.notes && <span>Notes: {row.notes}</span>}
          </div>}
        </div>
        <div className="flex gap-2"><button disabled={!!busyId} onClick={() => void review(kind, row.id, "approved")} className="rounded-lg px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" style={{ background: "#356b50" }}>{busyId === row.id ? "Saving…" : "Approve"}</button><button disabled={!!busyId} onClick={() => void review(kind, row.id, "rejected")} className="rounded-lg border px-3 py-2 text-xs font-semibold disabled:opacity-50" style={{ borderColor: "var(--line)" }}>Reject</button></div>
      </div>
    </div>;
  }

  return <section className="mt-4 mb-4 rounded-xl border bg-white p-4 shadow-sm" style={{ borderColor: "var(--line)" }}>
    <div className="flex items-center justify-between gap-3"><div><h2 className="text-base font-semibold">Access approvals</h2><p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>Review access requests for your authorised scope.</p></div><button onClick={() => void refresh()} className="rounded-lg border px-3 py-2 text-xs" style={{ borderColor: "var(--line)" }}>Refresh</button></div>
    <label className="mt-3 block text-xs font-medium">Optional review note<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Reason or instructions" className="mt-1.5 h-9 w-full rounded-lg border px-3 text-xs" style={{ borderColor: "var(--line)" }} /></label>
    {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
    {role === "super_admin" && <div className="mt-4"><h3 className="mb-2 text-xs font-semibold">Administrator requests ({visibleAdminRows.length})</h3>{visibleAdminRows.length ? <div className="space-y-2">{visibleAdminRows.map((r) => <RequestCard key={r.id} row={r} kind="admin" />)}</div> : <p className="text-xs" style={{ color: "var(--muted)" }}>No pending administrator requests.</p>}</div>}
    <div className="mt-4 border-t pt-3" style={{ borderColor: "var(--line)" }}><h3 className="mb-2 text-xs font-semibold">Guest requests ({visibleGuestRows.length})</h3>{visibleGuestRows.length ? <div className="space-y-3">{visibleGuestRows.map((r) => <RequestCard key={r.id} row={r} kind="guest" />)}</div> : <p className="text-sm" style={{ color: "var(--muted)" }}>No pending guest requests for your side.</p>}</div>
  </section>;
}
