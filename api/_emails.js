// The two emails sent on each sign-up. Edit the wording and design here, then push.
// The Google Apps Script only delivers them. The leading underscore stops Vercel
// from serving this file as an endpoint. Email apps need inline styles and tables.

const SITE = "https://www.pendyora.com";
const PAPER = "#fcf0e6", BLUSH = "#f6dfce", UMBER = "#43200d", SOFT = "#7d5a45", BRONZE = "#844a10", LIGHT = "#fff9f2";
const DISPLAY = "Marcellus,Optima,Georgia,serif", BODY = "Figtree,'Segoe UI',Helvetica,Arial,sans-serif";

const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const page = (preview, content, footer) => `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"></head>
<body style="margin:0;padding:0;background:${PAPER};">
<div style="display:none;max-height:0;overflow:hidden;">${preview}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${PAPER};"><tr><td align="center" style="padding:36px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;">
<tr><td align="center" style="padding:0 0 28px;font:400 34px/1.2 ${DISPLAY};color:${UMBER};"><a href="${SITE}" style="color:${UMBER};text-decoration:none;">Pendyora</a></td></tr>
<tr><td style="background:${BLUSH};padding:44px 32px;border-radius:14px;">${content}</td></tr>
<tr><td align="center" style="padding:26px 20px 0;font:400 13px/1.7 ${BODY};color:${SOFT};">${footer}</td></tr>
</table></td></tr></table></body></html>`;

const heading = (text) => `<h1 style="margin:0 0 16px;font:400 30px/1.25 ${DISPLAY};color:${UMBER};">${text}</h1>`;
const para = (text) => `<p style="margin:0 0 16px;font:400 16px/1.65 ${BODY};color:${UMBER};">${text}</p>`;
const button = (label, href) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:28px;"><tr><td style="background:${BRONZE};border-radius:8px;"><a href="${esc(href)}" style="display:inline-block;padding:15px 28px;font:500 16px/1.3 ${BODY};color:${LIGHT};text-decoration:none;">${label}</a></td></tr></table>`;

// To the customer
export function thankYou({ name }) {
  const first = name.split(/\s+/)[0];
  return {
    from: "Pendyora",
    subject: `Welcome to Pendyora, ${first}`,
    text: `Hi ${first},

Thank you for joining us. You will be among the first to hear about our new pieces in gold and diamond.

Explore the collection: ${SITE}/#shop

If you have a question, or would rather not hear from us, just reply to this email.

Pendyora
${SITE}`,
    html: page(
      "You will be among the first to hear about our new pieces.",
      heading(`Welcome, ${esc(first)}`)
        + para("Thank you for joining us. You will be among the first to hear about our new pieces in gold and diamond.")
        + para("Until then, take a closer look at the collection.")
        + button("Explore the collection", `${SITE}/#shop`),
      `If you have a question, or would rather not hear from us, just reply to this email.<br><a href="${SITE}" style="color:${SOFT};">www.pendyora.com</a>`,
    ),
  };
}

// To you
export function notification({ name, email, phone, page: from }) {
  const time = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" });
  const row = (label, value, href) => `<tr><td style="padding:13px 12px 13px 0;border-bottom:1px solid #dfbfa8;font:400 14px/1.5 ${BODY};color:${SOFT};width:76px;">${label}</td><td style="padding:13px 0;border-bottom:1px solid #dfbfa8;font:400 16px/1.5 ${BODY};color:${UMBER};word-break:break-word;">${href ? `<a href="${esc(href)}" style="color:${UMBER};">${esc(value)}</a>` : esc(value)}</td></tr>`;
  return {
    from: "Pendyora website",
    subject: `New Pendyora sign-up: ${name}`,
    text: `Name: ${name}\nMobile: ${phone}\nEmail: ${email}\nTime: ${time} IST\nPage: ${from}\n\nReply to this email to write to ${name}.`,
    html: page(
      `${esc(name)}, ${esc(phone)}`,
      heading("New sign-up")
        + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${row("Name", name)}${row("Mobile", phone, `tel:${phone.replace(/[^\d+]/g, "")}`)}${row("Email", email, `mailto:${email}`)}${row("Time", `${time} IST`)}</table>`,
      `Reply to this email to write to ${esc(name)}.`,
    ),
  };
}
