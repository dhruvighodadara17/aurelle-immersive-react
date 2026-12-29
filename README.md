# pendyora-immersive-react

## Email sign-up

The form posts to `/api/subscribe` (`api/subscribe.js`), which forwards to a Google Apps Script that adds a row to the sheet and sends the emails. Copy `.env.example` to `.env.local` and fill in the values. The function needs a host that runs `/api` functions, such as Vercel, with the same variables set there.

The wording and design of both emails are in `api/_emails.js`. The script itself is `google-apps-script/contact-form.gs`: after changing it, paste it into Apps Script and deploy a new version of the same deployment. `EMAIL_SECRET` must be the same on the host and in the script's Script Properties.
