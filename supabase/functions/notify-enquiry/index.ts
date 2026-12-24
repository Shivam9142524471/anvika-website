import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY");
const TO_EMAIL = "info.anvikafm@gmail.com";
const FROM_EMAIL = "ANVIKA Website <onboarding@resend.dev>";

const ALLOWED_ORIGIN = "https://shivam9142524471.github.io";
const corsHeaders = {
  "Access-Control-Allow-Origin": ALLOWED_ORIGIN,
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
  "Cache-Control": "no-store",
};

serve(async (req) => {
  const origin = req.headers.get("Origin");
  if (origin !== ALLOWED_ORIGIN) return new Response("Origin not allowed", { status: 403, headers: corsHeaders });
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return new Response("Method not allowed", { status: 405, headers: corsHeaders });
  if (!req.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    return new Response(JSON.stringify({ error: "JSON request required" }), { status: 415, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
  const contentLength = Number(req.headers.get("content-length") ?? "0");
  if (contentLength > 12000) return new Response(JSON.stringify({ error: "Request too large" }), { status: 413, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  if (!RESEND_API_KEY) return new Response(JSON.stringify({ error: "Email service is not configured" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  try {
    const body = await req.json();
    const name = String(body.name ?? "").trim().slice(0, 120);
    const phone = String(body.phone ?? "").replace(/\D/g, "");
    const email = String(body.email ?? "").trim().toLowerCase().slice(0, 254);
    const organisation = String(body.organisation ?? "").trim().slice(0, 180);
    const requirement = String(body.requirement ?? "").trim().slice(0, 3000);
    const emailOk = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(email);
    if (name.length < 2 || name.length > 120 || !/^\d{10}$/.test(phone) || !emailOk || organisation.length < 2 || requirement.length < 10) {
      return new Response(JSON.stringify({ error: "Name and valid phone are required" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[ch]!);
    const html = `
      <h2>New ANVIKA Website Enquiry</h2>
      <p><b>Name:</b> ${escapeHtml(name)}</p>
      <p><b>Phone:</b> ${escapeHtml(phone)}</p>
      <p><b>Email:</b> ${escapeHtml(email)}</p>
      <p><b>Organisation:</b> ${escapeHtml(organisation || "Not provided")}</p>
      <p><b>Requirement:</b><br>${escapeHtml(requirement || "Not provided").replace(/\n/g, "<br>")}</p>
    `;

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
    const result = await response.json();
    if (!response.ok) {
      console.error("Resend error:", result);
      return new Response(JSON.stringify({ error: "Notification email could not be sent" }), { status: 502, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }
    return new Response(JSON.stringify({ success: true, id: result.id }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (error) {
    console.error("notify-enquiry failed:", error);
    return new Response(JSON.stringify({ error: "Invalid request" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
