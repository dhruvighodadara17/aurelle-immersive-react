/**
 * Vishvarth contact form → Google Sheets + email notification.
 *
 * Also serves the Pendyora website. Pendyora sends its own finished emails
 * (written in api/_emails.js in that project) and this script delivers them.
 * They are only accepted with the right secret: Project Settings → Script
 * Properties → EMAIL_SECRET, the same value as on the Pendyora host.
 * Requests without their own emails get the Vishvarth design, as before.
 *
 * This file isn't run by Next.js - it's reference source for a script you
 * paste directly into the spreadsheet itself. Nothing here needs a GCP
 * project, a service account, or any API key.
 *
 * Setup:
 * 1. Open the spreadsheet → Extensions → Apps Script.
 * 2. Delete the placeholder code and paste this file's contents in.
 * 3. Deploy → New deployment → type "Web app".
 *      - Execute as: Me
 *      - Who has access: Anyone
 * 4. Authorize it when prompted (it needs permission to edit this
 *    spreadsheet and to send email as you).
 * 5. Copy the deployment's "Web app" URL and set it as GOOGLE_APPS_SCRIPT_URL
 *    in .env.local (see .env.local.example).
 * 6. Whenever you edit this script, you must deploy a *new version* of the
 *    SAME deployment (Deploy → Manage deployments → pencil icon → Version:
 *    New version → Deploy) for the change to take effect on the existing
 *    URL - saving the code alone does not update what's live.
 *
 * Email notifications are sent with MailApp, which uses the Google account
 * that owns this script (the "Execute as: Me" account) - so they arrive
 * already looking like they came from a real inbox, no extra email service
 * needed. Each account gets a free daily sending quota (MailApp.getRemaining
 * DailyQuota() to check it), which is far more than a contact form needs.
 *
 * The notify address is NOT hardcoded here - it's sent in each request's
 * payload (as `notifyEmail`), set from CONTACT_NOTIFY_EMAIL in the Next.js
 * app's .env.local (see app/api/contact/route.js). That means changing who
 * gets notified only requires editing one env var and restarting the app -
 * no script edit or redeploy needed. NOTIFY_EMAIL_FALLBACK below only
 * applies if that field is ever missing from the request.
 */

var SHEET_NAME_FALLBACK = 'vishvarth_google_sheet';
var HEADERS = ['Timestamp', 'Name', 'Email', 'Company', 'Phone', 'Service', 'Budget', 'Message', 'Page', 'Came From Page', 'Traffic Source', 'Landing Page'];
var NOTIFY_EMAIL_FALLBACK = 'contact@vishvarth.com';

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var sheet = getOrCreateSheet_(data.sheetName || SHEET_NAME_FALLBACK);

    sheet.appendRow([
      new Date(),
      safeCell_(data.name),
      safeCell_(data.email),
      safeCell_(data.company),
      safeCell_(data.phone),
      safeCell_(data.service),
      safeCell_(data.budget),
      safeCell_(data.message),
      safeCell_(data.page),
      safeCell_(data.fromPage),
      safeCell_(data.trafficSource),
      safeCell_(data.landingPage),
    ]);

    // The row is the source of truth; don't let an email hiccup (quota,
    // malformed address, etc.) turn a successfully recorded enquiry into
    // an error response - but do report it back so it's visible without
    // having to dig through this project's Executions log.
    var mailError = null;
    var ownEmails = data.emails && secretMatches_(data) ? data.emails : null;
    var notifyEmail = (data.notifyEmail || NOTIFY_EMAIL_FALLBACK || '').trim();
    try {
      if (ownEmails) sendOwnEmail_(notifyEmail, ownEmails.notification, data.email);
      else sendNotificationEmail_(data);
    } catch (mailErr) {
      mailError = String(mailErr);
      console.error('Row saved, but notification email failed: ' + mailError);
    }

    // Thank-you email to the enquirer. Same rule as above: a failure here
    // never undoes the saved row, it's just reported back.
    try {
      if (ownEmails) sendOwnEmail_(data.email, ownEmails.thankYou, notifyEmail);
      else if (data.emails) throw new Error('not sent, EMAIL_SECRET is missing or does not match');
      else sendThankYouEmail_(data);
    } catch (thanksErr) {
      var thanksMsg = 'thank-you email: ' + String(thanksErr);
      mailError = mailError ? mailError + '; ' + thanksMsg : thanksMsg;
      console.error('Row saved, but ' + thanksMsg);
    }

    return jsonResponse_(mailError ? { ok: true, mailError: mailError } : { ok: true });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err) });
  }
}

function emailSecret_() {
  return PropertiesService.getScriptProperties().getProperty('EMAIL_SECRET') || '';
}

function secretMatches_(data) {
  var secret = emailSecret_();
  return secret !== '' && data.emailSecret === secret;
}

function sendOwnEmail_(to, email, replyTo) {
  MailApp.sendEmail(to, email.subject, email.text, { htmlBody: email.html, name: email.from, replyTo: replyTo });
}

// Open the web app URL in a browser to check what is live.
function doGet() {
  return jsonResponse_({
    ok: true,
    message: 'Vishvarth Google Sheets API is running!',
    pendyoraEmails: emailSecret_() ? 'ready' : 'EMAIL_SECRET is not set',
  });
}

// Stops spreadsheet formula injection: a value starting with = + - @ (or a
// tab/CR) is stored as plain text instead of being run as a formula. Only
// the sheet row uses this; the emails show the original text.
function safeCell_(value) {
  var text = String(value == null ? '' : value);
  return /^[=+\-@\t\r]/.test(text) ? "'" + text : text;
}

function sendNotificationEmail_(data) {
  var notifyEmail = (data.notifyEmail || NOTIFY_EMAIL_FALLBACK || '').trim();
  if (!notifyEmail) {
    throw new Error('No notify email configured (set CONTACT_NOTIFY_EMAIL in .env.local, or NOTIFY_EMAIL_FALLBACK here).');
  }

  var subject = 'New enquiry from ' + (data.name || 'website visitor') + (data.service ? ' — ' + data.service : '');
  var lines = [
    'Name: ' + (data.name || ''),
    'Email: ' + (data.email || ''),
    'Company: ' + (data.company || '(not provided)'),
    'Phone: ' + (data.phone || '(not provided)'),
    'Service: ' + (data.service || ''),
    'Budget: ' + (data.budget || '(not provided)'),
    'Page: ' + (data.page || ''),
    'Came from: ' + (data.fromPage || ''),
    'Source: ' + (data.trafficSource || ''),
    '',
    'Message:',
    data.message || '',
  ];

  // The plain-text body above stays as the fallback for mail clients that
  // don't render HTML; everyone else gets the branded version.
  var options = { htmlBody: buildNotificationHtml_(data), name: 'Vishvarth Website' };
  if (data.email) options.replyTo = data.email; // reply goes straight to the enquirer

  MailApp.sendEmail(notifyEmail, subject, lines.join('\n'), options);
}

// Brand colours from app/styles/style.css. Email clients ignore <style> and
// CSS variables unevenly, so everything is inline and table-based.
var EMAIL_COLORS = {
  bg: '#eeefe8',
  surface: '#ffffff',
  ink: '#0e0f0c',
  lime: '#b8e36a',
  limeSoft: '#e3f2c4',
  gray: '#55594f',
  gray2: '#7a7e73',
  line: '#dcdfd3',
  onDark: '#f4f5ef',
  onDarkMuted: '#a6aa9d',
};
var EMAIL_LOGO_URL = 'https://www.vishvarth.com/assets/logos/vishvarth-logo-240.png';

function escapeHtml_(value) {
  return String(value == null ? '' : value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildNotificationHtml_(data) {
  var c = EMAIL_COLORS;
  var font = "'DM Sans', -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
  var headFont = "'Bricolage Grotesque', 'DM Sans', -apple-system, 'Segoe UI', Arial, sans-serif";
  var name = escapeHtml_(data.name || 'Website visitor');
  var email = escapeHtml_(data.email || '');
  var received = Utilities.formatDate(new Date(), 'Asia/Kolkata', "d MMM yyyy, h:mm a 'IST'");

  var sheetUrl = '';
  try {
    sheetUrl = SpreadsheetApp.getActiveSpreadsheet().getUrl();
  } catch (e) {
    /* not bound to a spreadsheet - just skip the button */
  }

  function row(label, value, href) {
    var shown = value ? escapeHtml_(value) : '<span style="color:' + c.gray2 + ';">Not provided</span>';
    if (value && href) {
      shown = '<a href="' + escapeHtml_(href) + '" style="color:' + c.ink + ';text-decoration:underline;">' + shown + '</a>';
    }
    return (
      '<tr>' +
      '<td style="padding:12px 0;border-bottom:1px solid ' + c.line + ';width:120px;vertical-align:top;font:600 13px/1.5 ' + font + ';color:' + c.gray2 + ';text-transform:uppercase;letter-spacing:.04em;">' + label + '</td>' +
      '<td style="padding:12px 0;border-bottom:1px solid ' + c.line + ';vertical-align:top;font:500 15px/1.5 ' + font + ';color:' + c.ink + ';">' + shown + '</td>' +
      '</tr>'
    );
  }

  function button(label, href, dark) {
    var bg = dark ? c.ink : c.lime;
    var fg = dark ? c.onDark : c.ink;
    return (
      '<a href="' + escapeHtml_(href) + '" style="display:inline-block;margin:0 8px 8px 0;padding:12px 22px;border-radius:999px;background:' + bg + ';color:' + fg + ';font:600 14px/1 ' + font + ';text-decoration:none;white-space:nowrap;">' + label + '</a>'
    );
  }

  var replySubject = encodeURIComponent('Re: your enquiry to Vishvarth' + (data.service ? ' (' + data.service + ')' : ''));
  var phoneDigits = String(data.phone || '').replace(/[^\d+]/g, '');

  return (
    '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;padding:0;background:' + c.bg + ';">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + c.bg + ';">' +
    '<tr><td align="center" style="padding:32px 16px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">' +

    // Header
    '<tr><td style="background:' + c.ink + ';border-radius:20px 20px 0 0;padding:28px 32px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>' +
    // Same light "logo plate" the site's footer uses - the logo has dark
    // lettering, so it needs a light backing on the dark header.
    '<td><span style="display:inline-block;background:#faf9f6;border-radius:12px;padding:10px 14px;"><img src="' + EMAIL_LOGO_URL + '" width="96" alt="Vishvarth" style="display:block;border:0;height:auto;max-width:96px;"></span></td>' +
    '<td align="right"><span style="display:inline-block;padding:6px 12px;border-radius:999px;background:' + c.lime + ';color:' + c.ink + ';font:700 12px/1 ' + font + ';letter-spacing:.06em;text-transform:uppercase;">New enquiry</span></td>' +
    '</tr></table>' +
    '<h1 style="margin:28px 0 6px;font:700 28px/1.2 ' + headFont + ';color:' + c.onDark + ';">' + name + '</h1>' +
    '<p style="margin:0;font:400 15px/1.5 ' + font + ';color:' + c.onDarkMuted + ';">' +
    (data.service ? 'is interested in <strong style="color:' + c.lime + ';font-weight:600;">' + escapeHtml_(data.service) + '</strong> &middot; ' : '') +
    received + '</p>' +
    '</td></tr>' +

    // Body
    '<tr><td style="background:' + c.surface + ';padding:28px 32px 8px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
    row('Email', data.email, data.email ? 'mailto:' + data.email : '') +
    row('Phone', data.phone, phoneDigits ? 'tel:' + phoneDigits : '') +
    row('Company', data.company) +
    row('Budget', data.budget) +
    row('Came from', data.fromPage) +
    row('Source', data.trafficSource) +
    '</table>' +
    '<p style="margin:28px 0 10px;font:600 13px/1.5 ' + font + ';color:' + c.gray2 + ';text-transform:uppercase;letter-spacing:.04em;">Project description</p>' +
    '<div style="background:' + c.limeSoft + ';border-radius:14px;padding:18px 20px;font:400 15px/1.65 ' + font + ';color:' + c.ink + ';white-space:pre-wrap;">' + escapeHtml_(data.message || '') + '</div>' +
    '</td></tr>' +

    // Actions
    '<tr><td style="background:' + c.surface + ';padding:20px 32px 20px;border-radius:0 0 20px 20px;">' +
    (email ? button('Reply to ' + escapeHtml_((data.name || '').split(' ')[0] || 'enquirer'), 'mailto:' + data.email + '?subject=' + replySubject, false) : '') +
    (sheetUrl ? button('Open Google Sheet', sheetUrl, true) : '') +
    '</td></tr>' +

    // Footer
    '<tr><td style="padding:20px 32px;text-align:center;font:400 12px/1.6 ' + font + ';color:' + c.gray2 + ';">' +
    'Sent from the contact form' + (data.page ? ' on <a href="' + escapeHtml_(data.page) + '" style="color:' + c.gray + ';">' + escapeHtml_(data.page) + '</a>' : '') + '.<br>' +
    'Hitting Reply in your mail app goes straight to the enquirer.' +
    '</td></tr>' +

    '</table></td></tr></table></body></html>'
  );
}

function getOrCreateSheet_(sheetName) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS);
  } else if (sheet.getLastColumn() < HEADERS.length) {
    // Sheet was created before newer columns were added: extend its header
    // row so the new values line up under a named column.
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
  }
  return sheet;
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

var CONTACT_PHONE = '+91 93270 98995';
var CONTACT_HOURS = 'Monday – Friday, 10:00 – 19:00 IST';
var SITE_URL = 'https://www.vishvarth.com';

function sendThankYouEmail_(data) {
  var to = String(data.email || '').trim();
  if (!to) return; // the API route requires it, so this is just a guard
  var replyTo = (data.notifyEmail || NOTIFY_EMAIL_FALLBACK || '').trim();
  var firstName = String(data.name || '').trim().split(/\s+/)[0] || 'there';

  var text = [
    'Hi ' + firstName + ',',
    '',
    'Thanks for reaching out to Vishvarth. We\'ve received your enquiry' + (data.service ? ' about ' + data.service : '') + ' and a member of our team will get back to you as soon as we can.',
    '',
    'Your message:',
    data.message || '',
    '',
    'If you need to add anything, just reply to this email.',
    '',
    'Vishvarth',
    SITE_URL,
    CONTACT_PHONE + ' · ' + CONTACT_HOURS,
  ].join('\n');

  var options = { htmlBody: buildThankYouHtml_(data, firstName, replyTo), name: 'Vishvarth' };
  if (replyTo) options.replyTo = replyTo; // replies come back to the team, not the script owner

  MailApp.sendEmail(to, 'Thanks for contacting Vishvarth, ' + firstName, text, options);
}

function buildThankYouHtml_(data, firstName, replyTo) {
  var c = EMAIL_COLORS;
  var font = "'DM Sans', -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
  var headFont = "'Bricolage Grotesque', 'DM Sans', -apple-system, 'Segoe UI', Arial, sans-serif";

  function step(num, title, body) {
    return (
      '<tr>' +
      '<td style="width:44px;padding:0 0 18px;vertical-align:top;">' +
      '<span style="display:inline-block;width:30px;height:30px;line-height:30px;text-align:center;border-radius:999px;background:' + c.lime + ';color:' + c.ink + ';font:700 14px/30px ' + font + ';">' + num + '</span>' +
      '</td>' +
      '<td style="padding:4px 0 18px;vertical-align:top;">' +
      '<p style="margin:0 0 2px;font:600 15px/1.4 ' + font + ';color:' + c.ink + ';">' + title + '</p>' +
      '<p style="margin:0;font:400 14px/1.55 ' + font + ';color:' + c.gray + ';">' + body + '</p>' +
      '</td></tr>'
    );
  }

  function summaryRow(label, value) {
    if (!value) return '';
    return (
      '<tr>' +
      '<td style="padding:8px 0;width:110px;vertical-align:top;font:600 12px/1.5 ' + font + ';color:' + c.gray2 + ';text-transform:uppercase;letter-spacing:.04em;">' + label + '</td>' +
      '<td style="padding:8px 0;vertical-align:top;font:500 14px/1.5 ' + font + ';color:' + c.ink + ';">' + escapeHtml_(value) + '</td>' +
      '</tr>'
    );
  }

  var replyLink = replyTo
    ? '<a href="mailto:' + escapeHtml_(replyTo) + '" style="color:' + c.ink + ';text-decoration:underline;">' + escapeHtml_(replyTo) + '</a>'
    : 'this email';

  return (
    '<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>' +
    '<body style="margin:0;padding:0;background:' + c.bg + ';">' +
    // Inbox preview line
    '<div style="display:none;max-height:0;overflow:hidden;">We\'ve received your enquiry and will get back to you soon.</div>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:' + c.bg + ';">' +
    '<tr><td align="center" style="padding:32px 16px;">' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;">' +

    // Header
    '<tr><td style="background:' + c.ink + ';border-radius:20px 20px 0 0;padding:28px 32px 32px;">' +
    '<a href="' + SITE_URL + '" style="display:inline-block;background:#faf9f6;border-radius:12px;padding:10px 14px;"><img src="' + EMAIL_LOGO_URL + '" width="96" alt="Vishvarth" style="display:block;border:0;height:auto;max-width:96px;"></a>' +
    '<h1 style="margin:28px 0 8px;font:700 30px/1.2 ' + headFont + ';color:' + c.onDark + ';">Thank you, ' + escapeHtml_(firstName) + '!</h1>' +
    '<p style="margin:0;font:400 16px/1.55 ' + font + ';color:' + c.onDarkMuted + ';">We\'ve received your enquiry' +
    (data.service ? ' about <strong style="color:' + c.lime + ';font-weight:600;">' + escapeHtml_(data.service) + '</strong>' : '') +
    ' and we\'re already looking forward to hearing more about your project.</p>' +
    '</td></tr>' +

    // What happens next
    '<tr><td style="background:' + c.surface + ';padding:30px 32px 12px;">' +
    '<p style="margin:0 0 18px;font:700 20px/1.3 ' + headFont + ';color:' + c.ink + ';">What happens next</p>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
    step('1', 'We review your enquiry', 'Someone from our team reads through your project details.') +
    step('2', 'We get in touch', 'We\'ll reply by email or phone as soon as we can, usually within business hours.') +
    step('3', 'We plan it together', 'A short call to understand your goals, timeline and budget, then a clear proposal.') +
    '</table>' +
    '</td></tr>' +

    // Summary
    '<tr><td style="background:' + c.surface + ';padding:8px 32px 28px;">' +
    '<div style="background:' + c.limeSoft + ';border-radius:14px;padding:18px 20px;">' +
    '<p style="margin:0 0 6px;font:600 12px/1.5 ' + font + ';color:' + c.gray + ';text-transform:uppercase;letter-spacing:.04em;">Your enquiry</p>' +
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0">' +
    summaryRow('Service', data.service) +
    summaryRow('Company', data.company) +
    summaryRow('Budget', data.budget) +
    '</table>' +
    '<p style="margin:10px 0 0;font:400 14px/1.6 ' + font + ';color:' + c.ink + ';white-space:pre-wrap;">' + escapeHtml_(data.message || '') + '</p>' +
    '</div>' +
    '<p style="margin:18px 0 0;font:400 14px/1.6 ' + font + ';color:' + c.gray + ';">Want to add something? Just reply to ' + replyLink + '.</p>' +
    '</td></tr>' +

    // CTA
    '<tr><td style="background:' + c.surface + ';padding:0 32px 30px;border-radius:0 0 20px 20px;">' +
    '<a href="' + SITE_URL + '/projects" style="display:inline-block;margin:0 8px 8px 0;padding:12px 22px;border-radius:999px;background:' + c.ink + ';color:' + c.onDark + ';font:600 14px/1 ' + font + ';text-decoration:none;white-space:nowrap;">See our work</a>' +
    '<a href="' + SITE_URL + '/blogs" style="display:inline-block;margin:0 8px 8px 0;padding:12px 22px;border-radius:999px;background:' + c.lime + ';color:' + c.ink + ';font:600 14px/1 ' + font + ';text-decoration:none;white-space:nowrap;">Read our blog</a>' +
    '</td></tr>' +

    // Footer
    '<tr><td style="padding:22px 32px;text-align:center;font:400 12px/1.7 ' + font + ';color:' + c.gray2 + ';">' +
    '<strong style="color:' + c.gray + ';">Vishvarth</strong> &middot; Web &amp; mobile app development<br>' +
    '<a href="tel:' + CONTACT_PHONE.replace(/[^\d+]/g, '') + '" style="color:' + c.gray + ';">' + CONTACT_PHONE + '</a> &middot; ' + CONTACT_HOURS + '<br>' +
    '<a href="' + SITE_URL + '" style="color:' + c.gray + ';">www.vishvarth.com</a><br><br>' +
    'You\'re receiving this because you submitted the contact form on our website.' +
    '</td></tr>' +

    '</table></td></tr></table></body></html>'
  );
}
