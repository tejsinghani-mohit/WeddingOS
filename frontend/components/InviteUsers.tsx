"use client";

import { FormEvent, useState } from "react";
import { MailPlus, X, LoaderCircle, CheckCircle2 } from "lucide-react";
import { supabase } from "@/lib/supabase";

type InviteUsersProps = { weddingId: string; role: string; side: string | null };

export function InviteUsers({ weddingId, role, side }: InviteUsersProps) {
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [inviteRole, setInviteRole] = useState<"bride_admin" | "groom_admin">("bride_admin");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const isSuperAdmin = role === "super_admin";
  const canInvite = isSuperAdmin || role === "bride_admin" || role === "groom_admin";
  const inviteSide = isSuperAdmin ? null : side;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true); setMessage(""); setError("");
    try {
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();
      if (sessionError || !session) throw new Error("Please sign in again.");
      const { data, error: invokeError } = await supabase.functions.invoke("invite-wedding-user", {
        body: {
          wedding_id: weddingId,
          email: email.trim().toLowerCase(),
          full_name: name.trim(),
          role: isSuperAdmin ? inviteRole : "guest",
          side: isSuperAdmin ? (inviteRole === "bride_admin" ? "bride" : "groom") : inviteSide,
        },
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (invokeError) throw new Error(invokeError.message);
      if (data?.error) throw new Error(data.error);
      setMessage(`Invitation sent to ${email.trim()}.`);
      setEmail(""); setName("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not send the invitation.");
    } finally { setBusy(false); }
  }

  if (!canInvite || !weddingId) return null;

  return (
    <div className="rounded-2xl border bg-white p-4 shadow-sm sm:p-5" style={{ borderColor: "var(--line)" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div><h2 className="font-semibold">Invite people</h2><p className="mt-1 text-sm" style={{ color: "var(--muted)" }}>{isSuperAdmin ? "Invite a Bride or Groom Admin to manage their family side." : `Invite guests to the ${side} side.`}</p></div>
        <button type="button" onClick={() => { setOpen(!open); setError(""); setMessage(""); }} className="inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-sm font-semibold text-white" style={{ background: "var(--ink)" }}>
          {open ? <X size={16} /> : <MailPlus size={16} />}{open ? "Close" : "Send invite"}
        </button>
      </div>
      {open && <form onSubmit={submit} className="mt-5 grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium">Full name<input required value={name} onChange={e => setName(e.target.value)} placeholder="Guest or administrator name" className="mt-1.5 w-full rounded-xl border px-3 py-2.5 font-normal outline-none focus:ring-2" style={{ borderColor: "var(--line)" }} /></label>
        <label className="text-sm font-medium">Email address<input required type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="name@example.com" className="mt-1.5 w-full rounded-xl border px-3 py-2.5 font-normal outline-none focus:ring-2" style={{ borderColor: "var(--line)" }} /></label>
        {isSuperAdmin && <label className="text-sm font-medium sm:col-span-2">Administrator role<select value={inviteRole} onChange={e => setInviteRole(e.target.value as typeof inviteRole)} className="mt-1.5 w-full rounded-xl border bg-white px-3 py-2.5" style={{ borderColor: "var(--line)" }}><option value="bride_admin">Bride Admin</option><option value="groom_admin">Groom Admin</option></select></label>}
        {error && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{error}</p>}
        {message && <p role="status" className="flex items-center gap-2 text-sm text-green-700 sm:col-span-2"><CheckCircle2 size={16}/>{message}</p>}
        <div className="sm:col-span-2"><button disabled={busy} className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60" style={{ background: "var(--gold-dark)" }}>{busy && <LoaderCircle className="animate-spin" size={15}/>}Send invitation</button><p className="mt-2 text-xs" style={{ color: "var(--muted)" }}>They’ll receive an email invitation to set up their WeddingOS access.</p></div>
      </form>}
    </div>
  );
}
