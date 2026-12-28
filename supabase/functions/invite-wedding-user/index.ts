import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { ...cors, "Content-Type": "application/json" },
  });
  if (req.method !== "POST") return json({ error: "Method not allowed" }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
  const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader = req.headers.get("Authorization") ?? "";
  const token = authHeader.replace(/^Bearer\s+/i, "");
  if (!token) return json({ error: "Authentication required" }, 401);

  const callerClient = createClient(url, anonKey, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user: caller }, error: authError } = await callerClient.auth.getUser();
  if (authError || !caller) return json({ error: "Invalid or expired session" }, 401);

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const body = await req.json().catch(() => null);
  const weddingId = body?.wedding_id;
  const email = String(body?.email ?? "").trim().toLowerCase();
  const fullName = String(body?.full_name ?? "").trim();
  const requestedRole = body?.role;
  const requestedSide = body?.side;
  if (!weddingId || !/^\S+@\S+\.\S+$/.test(email) || !fullName || fullName.length > 120) {
    return json({ error: "Enter a valid email address and full name." }, 400);
  }

  const { data: actor, error: actorError } = await admin.from("users")
    .select("role,side,wedding_id,is_active").eq("id", caller.id).maybeSingle();
  if (actorError || !actor?.is_active || actor.wedding_id !== weddingId) {
    return json({ error: "Active wedding administrator access is required." }, 403);
  }

  let targetRole: "bride_admin" | "groom_admin" | "guest";
  let targetSide: "bride" | "groom";
  if (actor.role === "super_admin") {
    if (requestedRole !== "bride_admin" && requestedRole !== "groom_admin") {
      return json({ error: "Super Admins can invite Bride Admins or Groom Admins." }, 403);
    }
    targetRole = requestedRole;
    targetSide = requestedRole === "bride_admin" ? "bride" : "groom";
  } else if (actor.role === "bride_admin" || actor.role === "groom_admin") {
    targetRole = "guest";
    targetSide = actor.role === "bride_admin" ? "bride" : "groom";
    if (requestedRole !== "guest" || requestedSide !== targetSide) {
      return json({ error: "You can only invite guests to your own family side." }, 403);
    }
  } else {
    return json({ error: "You are not allowed to invite users." }, 403);
  }

  const targetTable = targetRole === "guest" ? "guest_users" : "users";
  const { data: duplicate } = await admin.from(targetTable).select("id")
    .eq("wedding_id", weddingId).ilike("email", email).maybeSingle();
  if (duplicate) return json({ error: "This email already has access to this wedding." }, 409);

  const redirectTo = Deno.env.get("INVITE_REDIRECT_URL") ?? "https://tejsinghani-mohit.github.io/WeddingOS/";
  const { data: invited, error: inviteError } = await admin.auth.admin.inviteUserByEmail(email, {
    redirectTo,
    data: { full_name: fullName, wedding_id: weddingId, invited_role: targetRole, invited_side: targetSide },
  });
  if (inviteError || !invited.user) return json({ error: inviteError?.message ?? "Could not create invitation." }, 400);

  const profile = targetRole === "guest"
    ? await admin.from("guest_users").insert({ id: invited.user.id, wedding_id: weddingId, email, full_name: fullName, side: targetSide, is_active: true })
    : await admin.from("users").insert({ id: invited.user.id, wedding_id: weddingId, email, full_name: fullName, role: targetRole, side: targetSide, is_active: true });

  if (profile.error) {
    await admin.auth.admin.deleteUser(invited.user.id);
    return json({ error: `Invitation could not be provisioned: ${profile.error.message}` }, 500);
  }

  await admin.from("audit_logs").insert({
    wedding_id: weddingId, actor_user_id: caller.id, action: "user_invited",
    entity_type: targetRole === "guest" ? "guest_user" : "admin_user",
    entity_id: invited.user.id,
    details: { email, role: targetRole, side: targetSide },
  });

  return json({ success: true, invited_role: targetRole, invited_side: targetSide });
});
