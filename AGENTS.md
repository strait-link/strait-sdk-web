# AGENTS.md: Strait web SDK (@straitlink/web)

Instructions for AI coding agents (Claude Code, Cursor, Codex, Copilot…) that add this SDK to an app or work on
this repo. Humans: see README.md.

For websites and web apps: a Strait link already opens the right page of the site. One call on page load credits
the visit to its tap; conversion events attach to it. (A website has no deferred match: `resolveDeferredLink` was
removed in 0.9.0. Deferred links after an app install are the app SDKs' job.)

## Install

```sh
npm install @straitlink/web
```

## Keys (the rule agents get wrong most)

- **Publishable key** `st_pub_live_…` (your developer page → Keys): the only key this SDK takes. It is safe in a web page.
- **Secret key** `st_live_…` (developer page → Keys): server only. Never put it in a web page or client bundle: anyone can read it and change your links.
- Never commit either key's real value to this repo, tests or examples. Use placeholders like `st_pub_live_…`.

## Receive links: the one pattern

```ts
import { reportWebOpen, trackEvent } from '@straitlink/web';

const strait = {
  publishableKey: 'st_pub_live_…',               // never the secret key
  endpoint: 'https://<your-handle>.strait.link', // the workspace's link domain (ask the human)
  // waitForConsent: true,                       // only if the site asks consent first: then setEnabled(true) on "yes"
};
await reportWebOpen(strait); // on page load; counts the visit only when the URL carries strait_click
```

Route on the page URL as usual: the link already opened the right page. `reportWebOpen` never throws and a
reload is counted once. For conversion events use `trackEvent(strait, 'purchase', { value, currency, eventId })`:
it attaches the tap id for you (don't hand-write `POST /v1/event`). Pass the same config (with
`waitForConsent` when set) to both calls and to `isEnabled(config)`.
Your user: `setUserId(user.id)` after sign-in and on every page load while signed in (memory only),
`setUserId(null)` on sign-out; later events carry it to the `app.event` webhook (emails and phone numbers are
hashed in the browser, contract B27).

## Smart app banner (optional)

```ts
import { Strait } from '@straitlink/web';
Strait.banner({ link: 'https://<your-handle>.strait.link/app', title: 'Hilltop Shoes', subtitle: 'Open this in the app' });
```

`link` must be a Strait link (that is what carries the destination through an install). The banner shows on
phones and tablets only, hides inside the customer's own app when you pass `inApp` or `appUserAgent`, and sends
nothing itself. Don't add tracking to it. (Hilltop Shoes is a made-up shop used in examples; use the
customer's own app name.)

## Stop and ask the human

These steps need a person. Don't guess, invent values or work around them; stop and ask:

- **Account and keys.** Creating the workspace (sign up at app.straitlink.in) and copying the publishable key.
  There is no signup API. Never ask for, accept or paste the secret key into web code.
- **The workspace's link domain** (`https://<handle>.strait.link`; custom domains are coming soon). Don't make one up.
- **Dashboard settings** (Android package name and SHA-256, Apple Team ID, custom scheme, link destinations).
  There is no API for app settings.
- **Real-device taps.** Proving the open needs a tap on a real phone that lands on the site.
- **Anything you would publish** (`npm publish`, a deploy, a tag): releases go out from a version tag (see PUBLISHING.md).

## Verify

Without a phone first, ask the engine what a tap on the link would do. It records nothing, sends no webhooks
and isn't billed:

```sh
curl "https://strait.link/v1/simulate?url=https%3A%2F%2F<your-handle>.strait.link%2Fapp&ua=android&publishableKey=st_pub_live_…"
```

Check `decision`, `sentTo`, `location` and the plain-English `reason`. Change the link in the dashboard and
ask again until it is right. Then prove it for real:

1. With a link whose destination is your site, tap it on a phone: the site opens with `strait_click` in the URL
   and `reportWebOpen` resolves `{ reported: true, clickId }`.
2. Reload the page: still one open (the open id comes from the tap id).
3. The dashboard shows the tap and its open.

## Working on this repo

- Test: `npm ci && npm run typecheck && npm test` (must pass before any commit; check the exit code).
- The match signature and the pure helpers are pinned by shared golden vectors
  (`test/*vectors*.json`): byte-identical copies live in every app and web SDK (the signature vectors in the
  engine too). Never edit a vector file
  here alone; vectors change only through `shared-spec/` and land in every repo together.
- The package's public identity (name, scope, owner, domain) lives only in `brand.json`; change it with
  `shared-spec/scripts/rename-brand.sh` (all SDKs) or `node scripts/brand.mjs --write`.
- Wire names are part of the contract: query params `strait_click` / `strait_link`, storage keys `strait.*`,
  headers `X-Strait-*`. Don't rename them.
- Brand: Strait (the company name is never spelt "Straight"). "Straight" and "Stamped" name the two halves of
  the product (the tap goes straight to the exact screen; every tap is recorded); the tagline is "Straight to the screen. On the record." Don't write superlatives ("best", "cheapest") or speed / match-rate numbers in
  docs or comments. iPhone links are live; iPhone install matching is live, off by default (the workspace owner switches it on), and an Estimated match. Never call it beta, experimental or opt-in.

## More

- Docs for this SDK: https://straitlink.in/docs/sdks/web/
- All docs: https://straitlink.in/docs/ · REST API: https://straitlink.in/docs/api/
- Strait from AI tools (MCP server: create links, check App Links files, trace taps): https://straitlink.in/ai/
