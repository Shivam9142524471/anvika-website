import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const ADMIN_UID = "fd61a953-9d7c-4fba-8c0e-a69b8f447d1f";
const ALLOWED_ORIGINS = new Set([
  "https://shivam9142524471.github.io",
  "https://anvikafm.netlify.app",
]);
const corsHeaders = {
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
};

function json(status: number, body: Record<string, string>, origin: string | null) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.has(origin) ? origin : "null", "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function constantTimeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aa = enc.encode(a);
  const bb = enc.encode(b);
  let diff = aa.length ^ bb.length;
  const length = Math.max(aa.length, bb.length);
  for (let i = 0; i < length; i++) diff |= (aa[i % (aa.length || 1)] ?? 0) ^ (bb[i % (bb.length || 1)] ?? 0);
  return diff === 0;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: { ...corsHeaders, "Access-Control-Allow-Origin": origin && ALLOWED_ORIGINS.has(origin) ? origin : "null" } });
  }
  if (req.method !== "POST" || !origin || !ALLOWED_ORIGINS.has(origin)) {
    return json(403, { error: "Request not allowed." }, origin);
  }

  try {
    const recoveryToken = Deno.env.get("ANVIKA_ADMIN_RECOVERY_TOKEN") ?? "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    if (recoveryToken.length < 32 || !supabaseUrl || !serviceRoleKey) {
      return json(503, { error: "Recovery is not configured. Contact the site administrator." }, origin);
    }

    const contentLength = Number(req.headers.get("content-length") ?? "0");
    if (contentLength > 5000) return json(413, { error: "Request too large." }, origin);
    const body = await req.json();
    const token = typeof body?.token === "string" ? body.token : "";
    const newPassword = typeof body?.newPassword === "string" ? body.newPassword : "";
    if (!constantTimeEqual(token, recoveryToken)) return json(401, { error: "Invalid recovery token." }, origin);
    if (newPassword.length < 12 || newPassword.length > 128) {
      return json(400, { error: "Password must be between 12 and 128 characters." }, origin);
    }

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { error } = await admin.auth.admin.updateUserById(ADMIN_UID, { password: newPassword });
    if (error) {
      console.error("ANVIKA admin password update failed:", error.message);
      return json(500, { error: "Password update failed. Contact the site administrator." }, origin);
    }
    return json(200, { success: "Admin password updated." }, origin);
  } catch (error) {
    console.error("ANVIKA recovery request failed:", error instanceof Error ? error.message : "Unknown error");
    return json(400, { error: "Invalid recovery request." }, origin);
  }
});
