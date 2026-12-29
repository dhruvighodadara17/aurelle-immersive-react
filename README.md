# pendyora-immersive-react

## Email sign-up

The form posts to `/api/subscribe` (`api/subscribe.js`), which forwards to a Google Apps Script that adds a row to the sheet and sends the emails. Copy `.env.example` to `.env.local` and fill in the values. The function needs a host that runs `/api` functions, such as Vercel, with the same variables set there.
