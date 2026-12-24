import { getStore } from "@netlify/blobs";
import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";

const STORE = getStore({ name: "anvika-gallery", region: "us-east-2", consistency: "strong" });
const CATEGORIES = [
  "Hospital Housekeeping", "Office Deep Cleaning", "Security Services",
  "Manpower Services", "Glass & Floor Cleaning", "Hospital Facility Management",
  "Machine & Equipment Maintenance"
];
const SESSION_SECONDS = 12 * 60 * 60;
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_BATCH_BYTES = 4 * 1024 * 1024;
const COOKIE = "anvika_admin_session";
const DEFAULT_SETTINGS = {
  heroEyebrow: "Reliable people. Better-managed spaces.",
  heroTitle: "Your Space, Our Responsibility.",
  heroText: "Professional integrated facility management for hospitals, offices and commercial establishments. We focus on clean, organised and well-maintained environments.",
  aboutText: "ANVIKA Integrated Facility Management is a service-focused business based in Bokaro, Jharkhand. We aim to support healthcare institutions, offices and commercial establishments with dependable housekeeping, manpower and facility management services.",
  ctaTitle: "Looking for dependable facility support?",
  ctaText: "Tell us about your facility and the services you need.",
  phone: "+91 82280 15480",
  email: "Info.anvikafm@gmail.com",
  address: "Chas, Bokaro Steel City, Jharkhand – 827013, India",
  businessName: "ANVIKA",
  metaTitle: "ANVIKA | Integrated Facility Management",
  metaDescription: "Professional housekeeping, manpower and integrated facility management services in Bokaro, Jharkhand.",
  services: [
    { title: "Housekeeping & Cleaning", description: "Routine cleaning and housekeeping support for hospitals, offices and commercial spaces, based on the agreed scope of work.", icon: "✦" },
    { title: "Manpower Supply", description: "Staffing support for facility operations, housekeeping and other agreed support roles.", icon: "♙" },
    { title: "Integrated Facility Management", description: "Coordinated day-to-day facility support to help clients maintain smooth and efficient operations.", icon: "▦" }
  ]
};
const SETTINGS_KEY = "site/settings";

function json(data, status = 200, extra = {}) {
  return new Response(JSON.stringify(data), { status, headers: {
    "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff", ...extra
  }});
}
function secret() { return Netlify.env.get("ANVIKA_SESSION_SECRET") || ""; }
function sign(value) { return createHmac("sha256", secret()).update(value).digest("base64url"); }
function cookieValue(req) {
  const raw = req.headers.get("cookie") || "";
  const match = raw.match(new RegExp("(?:^|;\\s*)" + COOKIE + "=([^;]+)"));
  return match ? decodeURIComponent(match[1]) : "";
}
function isAuthenticated(req) {
  if (!secret()) return false;
  const token = cookieValue(req);
  const parts = token.split(".");
  if (parts.length !== 2) return false;
  const expires = parts[0];
  const supplied = parts[1];
  if (!/^\d+$/.test(expires) || Number(expires) < Math.floor(Date.now() / 1000)) return false;
  const expected = sign(expires);
  const a = Buffer.from(supplied); const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}
function cookie(token, maxAge) {
  return COOKIE + "=" + encodeURIComponent(token) + "; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=" + maxAge;
}
function sameOrigin(req) {
  const origin = req.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === new URL(req.url).host; } catch { return false; }
}
function safeText(value, max = 100) { return String(value || "").trim().slice(0, max); }
function validCategory(value) { return CATEGORIES.includes(value); }

export default async (req) => {
  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action") || "list";
    if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: { Allow: "GET, POST, PATCH, DELETE, OPTIONS" } });

    if (action === "login" && req.method === "POST") {
      if (!sameOrigin(req)) return json({ error: "Invalid request origin." }, 403);
      const body = await req.json();
      const adminPassword = Netlify.env.get("ANVIKA_ADMIN_PASSWORD") || "";
      if (!adminPassword || !secret()) return json({ error: "Admin credentials are not configured in Netlify yet." }, 503);
      const supplied = Buffer.from(String(body.password || ""));
      const expected = Buffer.from(adminPassword);
      if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) return json({ error: "Incorrect password." }, 401);
      const expires = String(Math.floor(Date.now() / 1000) + SESSION_SECONDS);
      return json({ ok: true }, 200, { "Set-Cookie": cookie(expires + "." + sign(expires), SESSION_SECONDS) });
    }
    if (action === "logout" && req.method === "POST") {
      if (!sameOrigin(req)) return json({ error: "Invalid request origin." }, 403);
      return json({ ok: true }, 200, { "Set-Cookie": cookie("", 0) });
    }
    if (action === "admin-check" && req.method === "GET") {
      return json({ authenticated: isAuthenticated(req) });
    }

    if (action === "settings" && req.method === "GET") {
      const saved = await STORE.get(SETTINGS_KEY, { type: "json" });
      return json({ settings: { ...DEFAULT_SETTINGS, ...(saved || {}) } });
    }

    if (action === "list" && req.method === "GET") {
      const result = await STORE.list({ prefix: "meta/" });
      const photos = [];
      for (const item of result.blobs) {
        const record = await STORE.get(item.key, { type: "json" });
        if (record && record.id && record.active !== false) photos.push(record);
      }
      photos.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      return json({ photos });
    }

    if (action === "image" && req.method === "GET") {
      const id = safeText(url.searchParams.get("id"), 80);
      if (!/^[a-f0-9-]{36}$/i.test(id)) return new Response("Not found", { status: 404 });
      const meta = await STORE.get("meta/" + id, { type: "json" });
      if (!meta || meta.active === false) return new Response("Not found", { status: 404 });
      const image = await STORE.get("image/" + id, { type: "arrayBuffer" });
      if (!image) return new Response("Not found", { status: 404 });
      return new Response(image, { headers: {
        "Content-Type": meta.contentType || "application/octet-stream",
        "Cache-Control": "public, max-age=3600", "X-Content-Type-Options": "nosniff",
        "Content-Disposition": "inline"
      }});
    }

    if (!isAuthenticated(req)) return json({ error: "Authentication required." }, 401);
    if (!sameOrigin(req)) return json({ error: "Invalid request origin." }, 403);

    if (action === "settings" && req.method === "POST") {
      const incoming = await req.json();
      const textFields = ["heroEyebrow", "heroTitle", "heroText", "aboutText", "ctaTitle", "ctaText", "phone", "email", "address", "businessName", "metaTitle", "metaDescription"];
      const updated = { ...DEFAULT_SETTINGS };
      const existing = await STORE.get(SETTINGS_KEY, { type: "json" });
      Object.assign(updated, existing || {});
      for (const key of textFields) updated[key] = safeText(incoming[key], key === "aboutText" || key === "heroText" || key === "metaDescription" ? 1200 : 220);
      if (Array.isArray(incoming.services)) {
        if (incoming.services.length > 20) return json({ error: "You can manage up to 20 services." }, 400);
        updated.services = incoming.services.map((item) => ({
          title: safeText(item.title, 80), description: safeText(item.description, 500), icon: safeText(item.icon, 8) || "✦"
        })).filter(item => item.title && item.description);
      }
      if (!updated.businessName || !updated.phone || !updated.email || !updated.address) return json({ error: "Business name, phone, email and address are required." }, 400);
      await STORE.setJSON(SETTINGS_KEY, updated);
      return json({ ok: true, settings: updated });
    }

    if (action === "upload" && req.method === "POST") {
      const form = await req.formData();
      const category = safeText(form.get("category"), 80);
      if (!validCategory(category)) return json({ error: "Choose a valid photo category." }, 400);
      const files = form.getAll("photos").filter(x => x && typeof x.arrayBuffer === "function");
      if (!files.length || files.length > 10) return json({ error: "Select between 1 and 10 photos." }, 400);
      if (files.reduce((total, file) => total + file.size, 0) > MAX_BATCH_BYTES) return json({ error: "The combined size of photos in one upload must be 4 MB or less." }, 413);
      const saved = [];
      for (const file of files) {
        if (!["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) return json({ error: "Only JPG, PNG, WEBP and GIF images are allowed." }, 400);
        if (file.size > MAX_FILE_BYTES) return json({ error: "Each photo must be 4 MB or smaller." }, 400);
        const id = randomUUID();
        const title = safeText(form.get("title"), 100) || safeText(file.name.replace(/\.[^.]+$/, ""), 100) || "ANVIKA Facility Photo";
        await STORE.set("image/" + id, new Uint8Array(await file.arrayBuffer()));
        const record = { id, title, category, contentType: file.type, createdAt: Date.now(), active: true };
        await STORE.setJSON("meta/" + id, record);
        saved.push(record);
      }
      return json({ ok: true, photos: saved });
    }

    if (action === "edit" && req.method === "PATCH") {
      const body = await req.json();
      const id = body.id, title = body.title, category = body.category;
      if (!/^[a-f0-9-]{36}$/i.test(String(id || "")) || !validCategory(category)) return json({ error: "Invalid photo or category." }, 400);
      const key = "meta/" + id;
      const record = await STORE.get(key, { type: "json" });
      if (!record || record.active === false) return json({ error: "Photo not found." }, 404);
      record.title = safeText(title, 100) || "ANVIKA Facility Photo";
      record.category = category;
      await STORE.setJSON(key, record);
      return json({ ok: true, photo: record });
    }

    if (action === "delete" && req.method === "DELETE") {
      const id = safeText(url.searchParams.get("id"), 80);
      if (!/^[a-f0-9-]{36}$/i.test(id)) return json({ error: "Invalid photo ID." }, 400);
      await STORE.delete("image/" + id);
      await STORE.delete("meta/" + id);
      return json({ ok: true });
    }
    return json({ error: "Method not allowed." }, 405, { Allow: "GET, POST, PATCH, DELETE, OPTIONS" });
  } catch (error) {
    console.error("ANVIKA gallery error", error);
    return json({ error: "Something went wrong. Please try again." }, 500);
  }
};
