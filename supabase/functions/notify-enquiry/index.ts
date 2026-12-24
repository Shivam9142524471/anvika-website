import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const SUPABASE_URL = Deno.env.get("SUPABASE_URL");
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
const TO_EMAIL = "info.anvikafm@gmail.com";
const FROM_EMAIL = "ANVIKA Website <onboarding@resend.dev>";
const ALLOWED_ORIGIN = "https://shivam9142524471.github.io";
const MAX_BODY_BYTES = 12_000;

const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Cache-Control": "no-store",
  "X-Content-Type-Options": "nosniff",
};

function json(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json; charset=utf-8" },
  });
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (origin !== ALLOWED_ORIGIN) return json(403, { error: "Origin not allowed" });
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json(405, { error: "Method not allowed" });
  if (!req.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return json(415, { error: "JSON request required" });
  }
  const declaredLength = Number(req.headers.get("content-length") ?? "0");
  if (declaredLength > MAX_BODY_BYTES) return json(413, { error: "Request too large" });
  if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
    console.error("notify-enquiry server configuration is incomplete");
    return json(503, { error: "Email service is temporarily unavailable" });
  }

  try {
    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return json(413, { error: "Request too large" });
    }
    const body = JSON.parse(rawBody);
    if (String(body.website ?? "").trim()) return json(200, { success: true });
    const name = String(body.name ?? "").trim().slice(0, 120);
    const phone = String(body.phone ?? "").replace(/\D/g, "");
    const email = String(body.email ?? "").trim().toLowerCase().slice(0, 254);
    const organisation = String(body.organisation ?? "").trim().slice(0, 180);
    const requirement = String(body.requirement ?? "").trim().slice(0, 3000);
    const emailOk = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email);
    if (name.length < 2 || !/^\d{10}$/.test(phone) || !emailOk ||
        organisation.length < 2 || requirement.length < 10 || requirement.length > 3000) {
      return json(400, { error: "Please provide valid enquiry details" });
    }

    // Persistent, atomic per-IP rate limit. Only the server-side service role can call this RPC.
    const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-real-ip") ?? "unknown";
    const ipHash = await sha256(ip);
    const admin = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: allowed, error: limitError } = await admin.rpc("anvika_allow_enquiry", {
      p_ip_hash: ipHash,
      p_limit: 5,
      p_window_seconds: 600,
    });
    if (limitError) {
      console.error("Enquiry rate limit check failed:", limitError.message);
      return json(503, { error: "Enquiry service is temporarily unavailable" });
    }
    if (allowed !== true) return json(429, { error: "Too many attempts. Please try again in a few minutes." });

    // Persist only after validation and rate limiting. Public clients have no INSERT policy.
    const { error: insertError } = await admin.from("enquiries").insert({
      name, phone, email, organisation, requirement,
    });
    if (insertError) {
      console.error("Enquiry save failed:", insertError.message);
      return json(500, { error: "Your enquiry could not be saved. Please try again." });
    }

    const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
    })[ch]!);
    const html = `
      <h2>New ANVIKA Website Enquiry</h2>
      <p><b>Name:</b> ${escapeHtml(name)}</p>
      <p><b>Phone:</b> ${escapeHtml(phone)}</p>
      <p><b>Email:</b> ${escapeHtml(email)}</p>
      <p><b>Organisation:</b> ${escapeHtml(organisation)}</p>
      <p><b>Requirement:</b><br>${escapeHtml(requirement).replace(/\n/g, "<br>")}</p>
    `;
    let emailSent = false;
    if (RESEND_API_KEY) {
      try {
        const response = await fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            from: FROM_EMAIL,
            to: [TO_EMAIL],
            subject: `New ANVIKA enquiry from ${name}`,
            html,
            reply_to: email,
          }),
        });
        if (response.ok) emailSent = true;
        else console.error("Resend notification failed with status:", response.status);
      } catch (notificationError) {
        console.error("Resend notification request failed:", notificationError instanceof Error ? notificationError.message : "Unknown error");
      }
    } else {
      console.warn("RESEND_API_KEY is not configured; enquiry saved without email notification.");
    }
    return json(200, { success: true, emailSent });
  } catch (error) {
    console.error("notify-enquiry failed:", error instanceof Error ? error.message : "Unknown error");
    return json(400, { error: "Invalid request" });
  }
});
