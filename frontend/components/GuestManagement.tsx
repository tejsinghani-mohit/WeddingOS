"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Download, FileUp, Plus, RefreshCw, Search, Trash2, Users, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

type Guest = {
  id: string;
  full_name: string;
  family_name: string | null;
  email: string | null;
  phone: string | null;
  origin_location: string | null;
  origin_country: string | null;
  side: "bride" | "groom" | "both";
  relationship: string | null;
  invitation_status: "not_sent" | "sent" | "delivered" | "failed";
  rsvp_status: "pending" | "accepted" | "declined";
  plus_one_allowed: boolean;
  plus_one_count: number;
  dietary_requirements: string | null;
  notes: string | null;
};

type Draft = Omit<Guest, "id">;
const emptyDraft: Draft = {
  full_name: "", family_name: "", email: "", phone: "", origin_location: "", origin_country: "", side: "bride",
  relationship: "", invitation_status: "not_sent", rsvp_status: "pending",
  plus_one_allowed: false, plus_one_count: 0, dietary_requirements: "", notes: "",
};

function csvCell(value: string) {
  return '"' + value.replaceAll('"', '""') + '"';
}
function downloadCsv(rows: Guest[]) {
  const columns: (keyof Guest)[] = ["full_name", "family_name", "email", "phone", "origin_location", "origin_country", "side", "relationship", "invitation_status", "rsvp_status", "plus_one_allowed", "plus_one_count", "dietary_requirements", "notes"];
  const csv = [columns.join(","), ...rows.map((row) => columns.map((key) => csvCell(String(row[key] ?? ""))).join(","))].join("\r\n");
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
  const anchor = document.createElement("a");
  anchor.href = url; anchor.download = "weddingos-guests.csv"; anchor.click();
  URL.revokeObjectURL(url);
}
function parseCsvLine(line: string): string[] {
  const values: string[] = []; let value = ""; let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && quoted && line[i + 1] === '"') { value += '"'; i++; }
    else if (ch === '"') quoted = !quoted;
    else if (ch === "," && !quoted) { values.push(value.trim()); value = ""; }
    else value += ch;
  }
  values.push(value.trim()); return values;
}

export function GuestManagement({ weddingId, role }: { weddingId: string; role: string }) {
  const [guests, setGuests] = useState<Guest[]>([]);
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [countries, setCountries] = useState<string[]>([]);
  const [countryQuery, setCountryQuery] = useState("");
  const [countryMenuOpen, setCountryMenuOpen] = useState(false);
  const [countryActiveIndex, setCountryActiveIndex] = useState(0);
  const [cities, setCities] = useState<string[]>([]);
  const [citiesLoading, setCitiesLoading] = useState(false);
  const [cityQuery, setCityQuery] = useState("");
  const [cityMenuOpen, setCityMenuOpen] = useState(false);
  const [cityActiveIndex, setCityActiveIndex] = useState(0);
  const [search, setSearch] = useState("");
  const [filterSide, setFilterSide] = useState("all");
  const [filterFamily, setFilterFamily] = useState("all");
  const [filterCountry, setFilterCountry] = useState("all");
  const [filterRsvp, setFilterRsvp] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const countryFieldRef = useRef<HTMLDivElement>(null);
  const cityFieldRef = useRef<HTMLDivElement>(null);
  const canManageBoth = role === "super_admin";
  const allowedSide = role === "bride_admin" ? "bride" : role === "groom_admin" ? "groom" : null;

  const refresh = useCallback(async () => {
    setLoading(true);
    const { data, error: queryError } = await supabase.from("wedding_guests")
      .select("id,full_name,family_name,email,phone,origin_location,origin_country,side,relationship,invitation_status,rsvp_status,plus_one_allowed,plus_one_count,dietary_requirements,notes")
      .eq("wedding_id", weddingId).order("family_name").order("full_name");
    if (queryError) setError(queryError.message);
    else setGuests((data ?? []) as Guest[]);
    setLoading(false);
  }, [weddingId]);

  useEffect(() => { void refresh(); }, [refresh]);

  useEffect(() => {
    function closeSuggestionMenus(event: PointerEvent) {
      const target = event.target as Node;
      if (!countryFieldRef.current?.contains(target)) setCountryMenuOpen(false);
      if (!cityFieldRef.current?.contains(target)) setCityMenuOpen(false);
    }
    document.addEventListener("pointerdown", closeSuggestionMenus);
    return () => document.removeEventListener("pointerdown", closeSuggestionMenus);
  }, []);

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
    if (!draft.origin_country) { setCities([]); return; }
    let active = true;
    setCitiesLoading(true);
    fetch("https://countriesnow.space/api/v0.1/countries/cities", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ country: draft.origin_country }),
    }).then((response) => { if (!response.ok) throw new Error("City list unavailable"); return response.json(); })
      .then((result: { data?: string[] }) => { if (active) setCities((result.data ?? []).filter(Boolean).sort((a, b) => a.localeCompare(b))); })
      .catch(() => { if (active) setCities([]); })
      .finally(() => { if (active) setCitiesLoading(false); });
    return () => { active = false; };
  }, [draft.origin_country]);

  const countryAliases: Record<string, string> = {
    uae: "United Arab Emirates",
    usa: "United States",
    uk: "United Kingdom",
  };

  const countrySuggestions = useMemo(() => {
    const term = countryQuery.trim().toLowerCase();
    if (term.length < 1) return [];
    const matches = countries.filter((country) => country.toLowerCase().includes(term));
    const aliasMatch = countryAliases[term];
    if (aliasMatch && countries.includes(aliasMatch) && !matches.includes(aliasMatch)) {
      matches.unshift(aliasMatch);
    }
    return matches.slice(0, 10);
  }, [countries, countryQuery]);

  const citySuggestions = useMemo(() => {
    const term = cityQuery.trim().toLowerCase();
    return (term ? cities.filter((city) => city.toLowerCase().includes(term)) : cities).slice(0, 8);
  }, [cities, cityQuery]);

  const families = useMemo(() => [...new Set(guests.map((guest) => guest.family_name?.trim()).filter((name): name is string => Boolean(name)))].sort((a, b) => a.localeCompare(b)), [guests]);

  const countryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    guests.forEach((guest) => {
      const country = guest.origin_country?.trim();
      if (country) counts.set(country, (counts.get(country) ?? 0) + 1);
    });
    return [...counts.entries()].sort(([a], [b]) => a.localeCompare(b));
  }, [guests]);

  const visible = useMemo(() => guests.filter((guest) => {
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [guest.full_name, guest.family_name, guest.email, guest.phone, guest.origin_location, guest.origin_country].some((v) => v?.toLowerCase().includes(term));
    return matchesSearch && (filterFamily === "all" || guest.family_name?.trim() === filterFamily) && (filterCountry === "all" || guest.origin_country?.trim() === filterCountry) && (filterSide === "all" || guest.side === filterSide) && (filterRsvp === "all" || guest.rsvp_status === filterRsvp);
  }), [guests, search, filterFamily, filterCountry, filterSide, filterRsvp]);

  function openNew() {
    setFormOpen(true);
    setEditingId(null);
    setDraft({ ...emptyDraft, side: (allowedSide ?? "bride") as Draft["side"] });
    setCityQuery(""); setCountryQuery(""); setCountryMenuOpen(false); setCityMenuOpen(false);
    setError(""); setNotice("");
  }
  function edit(guest: Guest) {
    setFormOpen(true);
    const { id, ...values } = guest;
    setEditingId(id); setDraft(values); setCityQuery(values.origin_location ?? ""); setCountryQuery(values.origin_country ?? ""); setCountryMenuOpen(false); setCityMenuOpen(false); setError(""); setNotice("");
  }
  function closeForm() { setFormOpen(false); setEditingId(null); setDraft(emptyDraft); setCityQuery(""); setCountryQuery(""); setCountryMenuOpen(false); setCityMenuOpen(false); }

  async function save() {
    if (!draft.full_name.trim()) { setError("First Name is required."); return; }
    if (!draft.family_name?.trim()) { setError("Family (Last) Name is required."); return; }
    if (!draft.side) { setError("Family side is required."); return; }
    if (!draft.origin_country?.trim()) { setError("Please select a valid country from the suggestions."); return; }
    if (!draft.origin_location?.trim()) { setError("City / town is required."); return; }
    if (draft.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(draft.email)) { setError("Enter a valid email address."); return; }
    setSaving(true); setError(""); setNotice("");
    const payload = {
      ...draft,
      full_name: draft.full_name.trim(),
      family_name: draft.family_name?.trim() || null,
      email: draft.email?.trim().toLowerCase() || null,
      phone: draft.phone?.trim() || null,
      origin_location: draft.origin_location?.trim() || null,
      origin_country: draft.origin_country?.trim() || null,
      relationship: draft.relationship?.trim() || null,
      dietary_requirements: draft.dietary_requirements?.trim() || null,
      notes: draft.notes?.trim() || null,
      plus_one_count: draft.plus_one_allowed ? Math.max(0, Number(draft.plus_one_count) || 0) : 0,
    };
    const result = editingId
      ? await supabase.from("wedding_guests").update(payload).eq("id", editingId).eq("wedding_id", weddingId)
      : await supabase.from("wedding_guests").insert({ ...payload, wedding_id: weddingId, created_by: (await supabase.auth.getUser()).data.user?.id });
    if (result.error) setError(result.error.message);
    else { closeForm(); setNotice(editingId ? "Guest details updated." : "Guest added to the roster."); await refresh(); }
    setSaving(false);
  }

  async function remove(guest: Guest) {
    if (!window.confirm(`Remove ${guest.full_name} from the guest roster?`)) return;
    const { error: deleteError } = await supabase.from("wedding_guests").delete().eq("id", guest.id).eq("wedding_id", weddingId);
    if (deleteError) setError(deleteError.message);
    else { setNotice("Guest removed."); await refresh(); }
  }

  async function importCsv(file: File) {
    setError(""); setNotice("");
    const lines = (await file.text()).split(/\r?\n/).filter((line) => line.trim());
    if (lines.length < 2) { setError("CSV must include a header row and at least one guest."); return; }
    const headers = parseCsvLine(lines[0]).map((v) => v.toLowerCase().replaceAll(" ", "_"));
    const nameIndex = headers.indexOf("full_name");
    if (nameIndex < 0) { setError("CSV needs a full_name column. Optional columns: family_name, email, phone, side, relationship."); return; }
    const records = lines.slice(1).map((line) => {
      const cells = parseCsvLine(line);
      const get = (key: string) => cells[headers.indexOf(key)] ?? "";
      const candidateSide = get("side").toLowerCase();
      const guestSide = (["bride", "groom", "both"].includes(candidateSide) ? candidateSide : (allowedSide ?? "bride")) as Draft["side"];
      return {
        wedding_id: weddingId, created_by: null,
        full_name: get("full_name").trim(), family_name: get("family_name") || null,
        email: get("email").trim().toLowerCase() || null, phone: get("phone") || null,
        origin_location: get("origin_location") || null, origin_country: get("origin_country") || null,
        side: canManageBoth ? guestSide : (allowedSide ?? "bride"),
        relationship: get("relationship") || null,
        invitation_status: "not_sent" as const, rsvp_status: "pending" as const,
        plus_one_allowed: false, plus_one_count: 0,
      };
    }).filter((row) => row.full_name);
    if (!records.length) { setError("No valid guest names found in the CSV."); return; }
    const { data: { user } } = await supabase.auth.getUser();
    const { error: insertError } = await supabase.from("wedding_guests").insert(records.map((row) => ({ ...row, created_by: user?.id })));
    if (insertError) setError(insertError.message);
    else { setNotice(`Imported ${records.length} guest(s).`); await refresh(); }
    if (fileRef.current) fileRef.current.value = "";
  }

  function handleCountryKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setCityMenuOpen(false);
      setCountryMenuOpen(true);
      setCountryActiveIndex((index) => {
        const last = Math.max(0, countrySuggestions.length - 1);
        return event.key === "ArrowDown" ? Math.min(index + 1, last) : Math.max(index - 1, 0);
      });
    } else if (event.key === "Enter" && countryMenuOpen) {
      event.preventDefault();
      const selected = countrySuggestions[countryActiveIndex];
      if (selected) {
        setCountryQuery(selected);
        setDraft({ ...draft, origin_country: selected, origin_location: "" });
        setCityQuery("");
        setCountryMenuOpen(false);
      }
    } else if (event.key === "Escape") {
      setCountryMenuOpen(false);
    }
  }

  function handleCityKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setCountryMenuOpen(false);
      setCityMenuOpen(true);
      setCityActiveIndex((index) => {
        const last = Math.max(0, citySuggestions.length - 1);
        return event.key === "ArrowDown" ? Math.min(index + 1, last) : Math.max(index - 1, 0);
      });
    } else if (event.key === "Enter" && cityMenuOpen) {
      event.preventDefault();
      const selected = citySuggestions[cityActiveIndex];
      if (selected) {
        setDraft({ ...draft, origin_location: selected });
        setCityQuery(selected);
        setCityMenuOpen(false);
      }
    } else if (event.key === "Escape") {
      setCityMenuOpen(false);
    }
  }

  const count = (status: Guest["rsvp_status"]) => visible.filter((g) => g.rsvp_status === status).length;

  return (
    <section id="guests" className="scroll-mt-24 rounded-xl border bg-white p-3 shadow-sm sm:p-4" style={{ borderColor: "var(--line)" }}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div><div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest" style={{ color: "var(--gold-dark)" }}><Users size={15} /> Guest directory</div><h2 className="mt-1 text-lg font-semibold">Guests & families</h2><p className="mt-0.5 text-xs" style={{ color: "var(--muted)" }}>Manage the wedding roster independently of guest login accounts.</p></div>
        <div className="flex flex-wrap items-center gap-2"><button type="button" onClick={() => void refresh()} disabled={loading} className="inline-flex items-center gap-1.5 rounded-lg border bg-white px-2.5 py-2 text-xs font-medium disabled:opacity-60" style={{ borderColor: "var(--line)", color: "var(--accent)" }}><RefreshCw size={15} className={loading ? "animate-spin" : ""} /> {loading ? "Refreshing…" : "Refresh"}</button><button onClick={openNew} className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-white" style={{ background: "var(--ink)" }}><Plus size={16} /> Add guest</button></div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2">
        <div className="rounded-lg p-2.5" style={{ background: "var(--paper)" }}><div className="text-[11px]" style={{ color: "var(--muted)" }}>Total guests</div><div className="mt-0.5 text-xl font-semibold tabular-nums">{visible.length}</div></div>
        <div className="rounded-lg p-2.5" style={{ background: "var(--paper)" }}><div className="text-[11px]" style={{ color: "var(--muted)" }}>Accepted</div><div className="mt-0.5 text-xl font-semibold tabular-nums">{count("accepted")}</div></div>
        <div className="rounded-lg p-2.5" style={{ background: "var(--paper)" }}><div className="text-[11px]" style={{ color: "var(--muted)" }}>Pending RSVP</div><div className="mt-0.5 text-xl font-semibold tabular-nums">{count("pending")}</div></div>
      </div>
      {error && <p role="alert" className="mt-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="mt-4 rounded-lg bg-green-50 p-3 text-sm text-green-800">{notice}</p>}
      {formOpen ? (
        <div className="mt-4 rounded-xl border p-3" style={{ borderColor: "var(--line)", background: "var(--paper)" }}>
          <div className="mb-3 flex items-center justify-between"><h3 className="font-semibold">{editingId ? "Edit guest" : "Add a guest"}</h3><button onClick={closeForm} aria-label="Close form"><X size={18} /></button></div>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <label className="text-xs font-medium">First Name *<input required value={draft.full_name} onChange={(e) => setDraft({ ...draft, full_name: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-xs" style={{ borderColor: "var(--line)" }} /></label>
            <label className="text-xs font-medium">Family (Last) Name *<input required value={draft.family_name ?? ""} onChange={(e) => setDraft({ ...draft, family_name: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-xs" style={{ borderColor: "var(--line)" }} /></label>
            <label className="text-xs font-medium">Email<input type="email" value={draft.email ?? ""} onChange={(e) => setDraft({ ...draft, email: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-xs" style={{ borderColor: "var(--line)" }} /></label>
            <label className="text-xs font-medium">Relationship<input value={draft.relationship ?? ""} onChange={(e) => setDraft({ ...draft, relationship: e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-xs" style={{ borderColor: "var(--line)" }} /></label>
            <label className="text-xs font-medium">Family side *<select required value={draft.side} disabled={!canManageBoth} onChange={(e) => setDraft({ ...draft, side: e.target.value as Draft["side"] })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-xs" style={{ borderColor: "var(--line)" }}>{(canManageBoth ? ["bride", "groom", "both"] : [allowedSide ?? "bride"]).map((v) => <option key={v} value={v}>{v[0].toUpperCase() + v.slice(1)}</option>)}</select></label>
            <div className="grid gap-2 sm:grid-cols-2 sm:col-span-2"><label className="text-xs font-medium">Diet requirement<select value={draft.dietary_requirements?.startsWith("Other:") ? "Other" : (draft.dietary_requirements ?? "")} onChange={(e) => setDraft({ ...draft, dietary_requirements: e.target.value === "Other" ? "Other: " : e.target.value })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-xs" style={{ borderColor: "var(--line)" }}><option value="">Not specified</option><option value="Veg">Veg</option><option value="Non-veg">Non-veg</option><option value="Other">Other</option></select></label>{draft.dietary_requirements?.startsWith("Other:") && <label className="text-xs font-medium">Please specify<input value={draft.dietary_requirements.slice(6).trimStart()} onChange={(e) => setDraft({ ...draft, dietary_requirements: `Other: ${e.target.value}` })} placeholder="Enter dietary preference" className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-xs" style={{ borderColor: "var(--line)" }} /></label>}</div>
            <div ref={countryFieldRef} className="text-xs font-medium"><label htmlFor="weddingos-country-input">Country *</label><div className="relative"><input required id="weddingos-country-input" value={countryQuery} onFocus={() => { setCityMenuOpen(false); setCountryMenuOpen(true); }} onKeyDown={handleCountryKeyDown} onChange={(e) => { const value = e.target.value; setCountryQuery(value); setCountryActiveIndex(0); setDraft({ ...draft, origin_country: "", origin_location: "" }); setCityQuery(""); setCountryMenuOpen(true); }} placeholder="Start typing a country (e.g. Ind)" className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-xs" style={{ borderColor: "var(--line)" }} />{countryMenuOpen && countryQuery.trim() && <div className="absolute left-0 right-0 top-full z-40 mt-0.5 max-h-52 overflow-y-auto rounded-xl border py-1 shadow-xl" style={{ borderColor: "rgba(255,255,255,.28)", background: "rgba(112,111,108,.96)", color: "#fff", backdropFilter: "blur(12px)" }} role="listbox" aria-label="Matching countries">{countrySuggestions.length ? countrySuggestions.map((country, index) => <button type="button" key={country} role="option" aria-selected={draft.origin_country === country} ref={(element) => { if (index === countryActiveIndex) element?.scrollIntoView({ block: "nearest" }); }} onClick={() => { setCountryQuery(country); setDraft({ ...draft, origin_country: country, origin_location: "" }); setCityQuery(""); setCountryMenuOpen(false); }} className={`block w-full px-3 py-0.5 text-left text-[13px] leading-5 ${countrySuggestions.indexOf(country) === countryActiveIndex ? "bg-[#0d6efd] text-white" : "text-white hover:bg-white/15"}`}>{country}</button>) : <p className="px-3 py-1 text-[13px] leading-5 text-white/80">No matching countries</p>}</div>}</div><span className="mt-1 block text-[11px]" style={{ color: "var(--muted)" }}>Type to search countries.</span></div>
            <div ref={cityFieldRef} className="text-xs font-medium"><label htmlFor="weddingos-city-input">City / town *</label><div className="relative"><input required id="weddingos-city-input" value={draft.origin_location ?? ""} onFocus={() => { setCountryMenuOpen(false); if (draft.origin_country) setCityMenuOpen(true); setCityActiveIndex(0); }} onKeyDown={handleCityKeyDown} onChange={(e) => { setDraft({ ...draft, origin_location: e.target.value }); setCityQuery(e.target.value); setCityActiveIndex(0); setCityMenuOpen(true); }} disabled={!draft.origin_country} placeholder={draft.origin_country ? (citiesLoading ? "Loading cities…" : "Start typing a city") : "Select country first"} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-xs disabled:opacity-50" style={{ borderColor: "var(--line)" }} />{cityMenuOpen && draft.origin_country && cityQuery.trim() && <div className="absolute left-0 right-0 top-full z-40 mt-0.5 max-h-52 overflow-y-auto rounded-xl border py-1 shadow-xl" style={{ borderColor: "rgba(255,255,255,.28)", background: "rgba(112,111,108,.96)", color: "#fff", backdropFilter: "blur(12px)" }} role="listbox" aria-label="Matching cities">{citySuggestions.length ? citySuggestions.map((city, index) => <button type="button" key={city} role="option" aria-selected={draft.origin_location === city} ref={(element) => { if (index === cityActiveIndex) element?.scrollIntoView({ block: "nearest" }); }} onClick={() => { setDraft({ ...draft, origin_location: city }); setCityQuery(city); setCityMenuOpen(false); }} className={`block w-full px-3 py-0.5 text-left text-[13px] leading-5 ${citySuggestions.indexOf(city) === cityActiveIndex ? "bg-[#0d6efd] text-white" : "text-white hover:bg-white/15"}`}>{city}</button>) : <p className="px-3 py-1 text-[13px] leading-5 text-white/80">{citiesLoading ? "Loading cities…" : "No matching cities"}</p>}</div>}</div><span className="mt-1 block text-[11px]" style={{ color: "var(--muted)" }}>You can also enter a city manually.</span></div>
            <label className="text-xs font-medium">RSVP status<select value={draft.rsvp_status} onChange={(e) => setDraft({ ...draft, rsvp_status: e.target.value as Draft["rsvp_status"] })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-xs" style={{ borderColor: "var(--line)" }}><option value="pending">Pending</option><option value="accepted">Accepted</option><option value="declined">Declined</option></select></label>
            <div className="grid grid-cols-2 items-end gap-3 sm:col-span-2"><label className="flex min-h-[42px] items-center gap-2 text-sm"><input type="checkbox" checked={draft.plus_one_allowed} onChange={(e) => setDraft({ ...draft, plus_one_allowed: e.target.checked, plus_one_count: e.target.checked ? draft.plus_one_count : 0 })} /> Plus one allowed</label><label className="text-xs font-medium">Plus-one count<input type="number" min="0" disabled={!draft.plus_one_allowed} value={draft.plus_one_count} onChange={(e) => setDraft({ ...draft, plus_one_count: Number(e.target.value) })} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-xs disabled:opacity-50" style={{ borderColor: "var(--line)" }} /></label></div>
            <label className="text-xs font-medium sm:col-span-2">Notes<textarea value={draft.notes ?? ""} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} rows={2} className="mt-1 w-full rounded-lg border bg-white px-2.5 py-2 text-xs" style={{ borderColor: "var(--line)" }} /></label>
          </div>
          <div className="mt-3 flex justify-end gap-2"><button onClick={closeForm} className="rounded-lg border px-4 py-2 text-sm" style={{ borderColor: "var(--line)" }}>Cancel</button><button disabled={saving} onClick={() => void save()} className="rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" style={{ background: "var(--ink)" }}>{saving ? "Saving…" : "Save guest"}</button></div>
        </div>
      ) : null}
      <div className="mt-3 grid grid-cols-2 gap-1.5 lg:grid-cols-8">
        <label className="relative col-span-2 min-w-0 lg:col-span-2"><Search size={15} className="absolute left-2.5 top-2.5" style={{ color: "var(--muted)" }} /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name, family, email or phone" className="h-8 w-full rounded-lg border bg-white py-1.5 pl-8 pr-2 text-[11px] leading-none" style={{ borderColor: "var(--line)" }} /></label>
        <select aria-label="Filter by family" value={filterFamily} onChange={(e) => setFilterFamily(e.target.value)} className="h-8 min-w-0 w-full whitespace-nowrap rounded-lg border bg-white px-2 text-[11px] leading-none" style={{ borderColor: "var(--line)" }}><option value="all">All families</option>{families.map((family) => <option key={family} value={family}>{family}</option>)}</select>
        <select aria-label="Filter by country" value={filterCountry} onChange={(e) => setFilterCountry(e.target.value)} className="h-8 min-w-0 w-full whitespace-nowrap rounded-lg border bg-white px-2 text-[11px] leading-none" style={{ borderColor: "var(--line)" }}><option value="all">All countries ({guests.length})</option>{countryCounts.map(([country, count]) => <option key={country} value={country}>{country} ({count})</option>)}</select>
        <select value={filterSide} onChange={(e) => setFilterSide(e.target.value)} className="h-8 min-w-0 w-full whitespace-nowrap rounded-lg border bg-white px-2 text-[11px] leading-none" style={{ borderColor: "var(--line)" }}><option value="all">All sides</option><option value="bride">Bride</option><option value="groom">Groom</option><option value="both">Both</option></select>
        <select value={filterRsvp} onChange={(e) => setFilterRsvp(e.target.value)} className="h-8 min-w-0 w-full whitespace-nowrap rounded-lg border bg-white px-2 text-[11px] leading-none" style={{ borderColor: "var(--line)" }}><option value="all">All RSVP</option><option value="pending">Pending</option><option value="accepted">Accepted</option><option value="declined">Declined</option></select>
        <button onClick={() => downloadCsv(visible)} className="inline-flex h-8 min-w-0 items-center justify-center gap-1 rounded-lg border bg-white px-2 text-[11px] leading-none whitespace-nowrap" style={{ borderColor: "var(--line)" }}><Download size={15} /> Export</button>
        <button onClick={() => fileRef.current?.click()} className="inline-flex h-8 min-w-0 items-center justify-center gap-1 rounded-lg border bg-white px-2 text-[11px] whitespace-nowrap" style={{ borderColor: "var(--line)" }}><FileUp size={15} /> Import CSV</button>
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" onChange={(e) => { const file = e.target.files?.[0]; if (file) void importCsv(file); }} />
      </div>
      <div className="mt-2 overflow-x-auto rounded-lg border" style={{ borderColor: "var(--line)" }}>
        <table className="w-full min-w-[720px] text-left text-[13px]">
          <thead style={{ background: "var(--paper)" }}><tr>{["Guest / family", "Side", "Travelling from", "Country", "Contact", "RSVP", "Actions"].map((v) => <th key={v} className="px-3 py-2 text-xs font-semibold" style={{ color: "var(--muted)" }}>{v}</th>)}</tr></thead>
          <tbody>{loading ? <tr><td colSpan={7} className="px-3 py-6 text-center" style={{ color: "var(--muted)" }}>Loading guest list…</td></tr> : visible.length === 0 ? <tr><td colSpan={5} className="px-3 py-6 text-center" style={{ color: "var(--muted)" }}>No guests found. Add a guest or import a CSV.</td></tr> : visible.map((guest) => <tr key={guest.id} className="border-t" style={{ borderColor: "var(--line)" }}><td className="px-3 py-2"><div className="font-semibold">{guest.full_name}</div><div className="text-xs" style={{ color: "var(--muted)" }}>{guest.family_name || guest.relationship || "Individual guest"}</div></td><td className="px-3 py-2 capitalize">{guest.side}</td><td className="px-3 py-2">{guest.origin_location || "—"}</td><td className="px-3 py-2">{guest.origin_country || "—"}</td><td className="px-3 py-2"><div>{guest.email || "—"}</div><div className="text-xs" style={{ color: "var(--muted)" }}>{guest.phone || ""}</div></td><td className="px-3 py-2"><span className="rounded-full px-2 py-0.5 text-xs font-medium capitalize" style={{ background: guest.rsvp_status === "accepted" ? "#e8f4ec" : guest.rsvp_status === "declined" ? "#fbecec" : "var(--paper)" }}>{guest.rsvp_status}</span></td><td className="px-3 py-2"><div className="flex gap-2"><button onClick={() => edit(guest)} className="rounded-md border px-2 py-1 text-xs" style={{ borderColor: "var(--line)" }}>Edit</button><button onClick={() => void remove(guest)} aria-label={`Delete ${guest.full_name}`} className="rounded-md border p-1 text-red-700" style={{ borderColor: "var(--line)" }}><Trash2 size={14} /></button></div></td></tr>)}</tbody>
        </table>
      </div>
      <p className="mt-2 text-[11px]" style={{ color: "var(--muted)" }}>Showing {visible.length} of {guests.length} guests. Guest portal accounts are separate and can be linked later.</p>
    </section>
  );
}
