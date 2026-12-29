import { notification, thankYou } from "./_emails.js";

// Receives the email sign-up and forwards it to the Google Apps Script web app, which adds
// a row to the sheet and sends the notification and thank-you emails. Runs as a Vercel
// function when deployed, and through vite.config.js in dev and preview.
// The script URL stays on the server.

const WINDOW = 10 * 60 * 1000, LIMIT = 5, hits = new Map();
const reply = (status, body) => Response.json(body, { status });

// Best effort: serverless instances do not share memory
function limited(ip) {
  const now = Date.now();
  for (const [key, times] of hits) if (now - times.at(-1) > WINDOW) hits.delete(key);
  const recent = (hits.get(ip) || []).filter((t) => now - t < WINDOW);
  if (recent.length >= LIMIT) return true;
  hits.set(ip, [...recent, now]);
  return false;
}

export async function POST(request) {
  let data;
  try {
    const raw = await request.text();
    if (raw.length > 5000) return reply(413, { error: "Request too large" });
    data = JSON.parse(raw);
  } catch { /* handled below */ }
  if (!data || typeof data !== "object") return reply(400, { error: "Invalid request" });

  // Hidden field only bots fill in: look successful, store nothing
  if (data.website) return reply(200, { ok: true });

  const email = typeof data.email === "string" ? data.email.trim() : "";
  if (email.length > 254 || !/^[^\s@,;<>"]+@[^\s@,;<>"]+\.[^\s@,;<>"]+$/.test(email)) return reply(400, { error: "Invalid email" });

  const text = (v) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim() : "");
  const name = text(data.name), phone = text(data.phone);
  if (!name || name.length > 80) return reply(400, { error: "Invalid name" });
  if (phone.length > 20 || !/^\+?(?:[\s()-]*\d){7,15}$/.test(phone)) return reply(400, { error: "Invalid mobile number" });

  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim() || "unknown";
  if (limited(ip)) return reply(429, { error: "Too many requests" });

  const url = process.env.GOOGLE_APPS_SCRIPT_URL;
  if (!url) {
    console.error("[subscribe] GOOGLE_APPS_SCRIPT_URL is not set");
    return reply(503, { error: "Sign-up is not connected" });
  }

  const page = typeof data.page === "string" && /^https?:\/\//.test(data.page) ? data.page.slice(0, 500) : "";
  const person = { name, email, phone, page };
  const secret = process.env.EMAIL_SECRET;
  if (!secret) console.warn("[subscribe] EMAIL_SECRET is not set, so the script sends its default emails");

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        ...person,
        service: "Pendyora updates",
        message: "Signed up on the Pendyora website to hear about new pieces first.",
        sheetName: process.env.GOOGLE_SHEETS_SHEET_NAME || undefined,
        notifyEmail: process.env.CONTACT_NOTIFY_EMAIL || undefined,
        ...(secret && { emailSecret: secret, emails: { notification: notification(person), thankYou: thankYou(person) } }),
      }),
      signal: AbortSignal.timeout(25000),
    });
    // Apps Script can answer 200 with an HTML error page, so insist on its own { ok: true }
    const result = JSON.parse(await res.text());
    if (result.ok !== true) throw new Error(result.error || `HTTP ${res.status}`);
    if (result.mailError) console.warn("[subscribe] row saved, but an email failed:", result.mailError);
    return reply(200, { ok: true });
  } catch (err) {
    console.error("[subscribe] failed:", err?.message || err);
    return reply(502, { error: "Could not sign up" });
  }
}
