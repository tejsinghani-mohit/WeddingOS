import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { ...cors, "Content-Type": "application/json" },
});

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\\s+/i, "");
  if (!token) return json({ error: "Authentication required" }, 401);

  const callerClient = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user: caller }, error: authError } = await callerClient.auth.getUser();
  if (authError || !caller) return json({ error: "Invalid or expired session" }, 401);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const body = await req.json().catch(() => null);
  if (!body || !["create", "update", "delete"].includes(body.action)) return json({ error: "Invalid operation." }, 400);

  const { data: actor } = await admin.from("users").select("role,wedding_id,is_active").eq("id", caller.id).maybeSingle();
  if (!actor?.is_active || actor.role !== "super_admin" || !actor.wedding_id || actor.wedding_id !== body.wedding_id) {
    return json({ error: "Active Super Admin access is required." }, 403);
  }
  const weddingId = actor.wedding_id;
  const audit = async (action: string, id: string, details: Record<string, unknown>) => {
    await admin.from("audit_logs").insert({ wedding_id: weddingId, actor_user_id: caller.id, action, entity_type: "admin_user", entity_id: id, details });
  };

  if (body.action === "create") {
    const email = String(body.email ?? "").trim().toLowerCase();
    const fullName = String(body.full_name ?? "").trim();
    const role = body.role;
    const side = body.side;
    if (!(email.includes("@") && email.lastIndexOf(".") > email.indexOf("@") + 1) || !fullName || fullName.length > 120 ||
      !["super_admin", "bride_admin", "groom_admin"].includes(role) ||
      !["bride", "groom", "both"].includes(side)) return json({ error: "Enter valid admin details, role and side." }, 400);

    const { data: duplicate } = await admin.from("users").select("id").eq("wedding_id", weddingId).ilike("email", email).maybeSingle();
    if (duplicate) return json({ error: "An admin with this email already exists." }, 409);
    const redirectTo = Deno.env.get("INVITE_REDIRECT_URL") ?? "https://tejsinghani-mohit.github.io/WeddingOS/";
    const { data: invited, error } = await admin.auth.admin.inviteUserByEmail(email, {
      redirectTo, data: { full_name: fullName, wedding_id: weddingId, invited_role: role, invited_side: side },
    });
    if (error || !invited.user) return json({ error: error?.message ?? "Invitation failed." }, 400);
    const { error: profileError } = await admin.from("users").insert({
      id: invited.user.id, email, full_name: fullName, wedding_id: weddingId, role, side, is_active: true,
    });
    if (profileError) {
      await admin.auth.admin.deleteUser(invited.user.id);
      return json({ error: `Admin profile could not be created: ${profileError.message}` }, 500);
    }
    await audit("admin_created", invited.user.id, { email, role, side });
    return json({ success: true, message: `Invitation sent to ${email}.` });
  }

  const targetId = String(body.target_user_id ?? "");
  if (!targetId) return json({ error: "Admin account is required." }, 400);
  const { data: target } = await admin.from("users").select("id,email,full_name,role,side,is_active,wedding_id").eq("id", targetId).eq("wedding_id", weddingId).maybeSingle();
  if (!target) return json({ error: "Admin account not found." }, 404);

  if (body.action === "delete") {
    if (targetId === caller.id) return json({ error: "You cannot delete your own account." }, 400);
    if (target.role === "super_admin" && target.is_active) {
      const { count } = await admin.from("users").select("id", { count: "exact", head: true })
        .eq("wedding_id", weddingId).eq("role", "super_admin").eq("is_active", true);
      if ((count ?? 0) <= 1) return json({ error: "The last active Super Admin cannot be deleted." }, 409);
    }
    await admin.from("users").delete().eq("id", targetId).eq("wedding_id", weddingId);
    const { error } = await admin.auth.admin.deleteUser(targetId);
    if (error) {
      return json({ error: `Profile was removed, but Auth deletion failed: ${error.message}. Please retry or contact support.` }, 500);
    }
    await audit("admin_deleted", targetId, { email: target.email, role: target.role });
    return json({ success: true, message: "Admin account permanently deleted." });
  }

  const fullName = String(body.full_name ?? "").trim();
  const email = String(body.email ?? "").trim().toLowerCase();
  const role = body.role;
  const side = body.side;
  const isActive = body.is_active;
  if (!fullName || fullName.length > 120 || !/^\\S+@\\S+\\.\\S+$/.test(email) ||
    !["super_admin", "bride_admin", "groom_admin"].includes(role) ||
    !["bride", "groom", "both"].includes(side) || typeof isActive !== "boolean") {
    return json({ error: "Enter valid name, email, role, side and status." }, 400);
  }
  if (targetId === caller.id && !isActive) return json({ error: "You cannot deactivate your own account." }, 400);
  if (target.role === "super_admin" && target.is_active && (!isActive || role !== "super_admin")) {
    const { count } = await admin.from("users").select("id", { count: "exact", head: true })
      .eq("wedding_id", weddingId).eq("role", "super_admin").eq("is_active", true);
    if ((count ?? 0) <= 1) return json({ error: "The last active Super Admin cannot be deactivated or demoted." }, 409);
  }
  if (email !== target.email.toLowerCase()) {
    const { data: duplicate } = await admin.from("users").select("id").eq("wedding_id", weddingId).ilike("email", email).neq("id", targetId).maybeSingle();
    if (duplicate) return json({ error: "Another admin already uses this email." }, 409);
    const { error } = await admin.auth.admin.updateUserById(targetId, { email });
    if (error) return json({ error: `Could not update Auth email: ${error.message}` }, 400);
  }
  const { error } = await admin.from("users").update({ full_name: fullName, email, role, side, is_active: isActive }).eq("id", targetId).eq("wedding_id", weddingId);
  if (error) return json({ error: error.message }, 400);
  await audit("admin_updated", targetId, { email, role, side, is_active: isActive });
  return json({ success: true, message: "Admin details updated." });
});
