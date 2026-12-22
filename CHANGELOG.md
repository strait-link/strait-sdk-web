# Changelog

## 0.9.0 (22 Dec 2026)

**Breaking: `resolveDeferredLink` is removed** (deprecated since 0.8.3, ADR 0003; backlog K099). A website can't
get a deferred match (Strait saves the details only on the iPhone tap page, for app installs), so since 0.8.3 it sent
nothing and always returned `matched: false`. Gone with it: `Strait.resolveDeferredLink`, `replyReferralCode`, the
`MatchResult`, `MatchInfo` and `DeviceFields` types, and `StraitConfig.device`.

Migration (nothing it did is lost):
- Delete any `resolveDeferredLink(...)` call and the code that waited on `matched`. The link already opens the right
  page: route on the URL. Call `reportWebOpen(config)` on page load to credit the visit to its tap.
- Delete `device: {...}` from your config and any `replyReferralCode` / `MatchResult` / `MatchInfo` / `DeviceFields`
  import. TypeScript names each one at compile time; plain JS would throw `TypeError: ... is not a function`.
- Deferred links after an app install are the app SDKs' job (iOS, Android, React Native, Flutter, Capacitor, Unity).

Also in this release:
- `waitForConsent` (contract B31, shared-spec ADR 0015): add `waitForConsent: true` to the config of `reportWebOpen`
  and `trackEvent` and they send nothing until the visitor agreed (`setEnabled(true)`, kept in `localStorage`).
  `isEnabled(config)` reads it the same way. Default `false`: nothing changes for sites that don't set it. Every
  Strait SDK now has this option.
- The OpenAPI contract test and the daily drift check now cover the two requests the SDK sends (`POST /v1/open`,
  `POST /v1/event`) instead of the removed `/v1/match` reply.
- Conformance vectors v19 carried (B29 screen notes and B30 update-link keeping are n/a on the web, contract B23).
- Docs: iPhone install matching is live (proven on a real iPhone 13, iOS 26.1, 22 Dec 2026) and stays off by
  default until the workspace owner switches it on. AGENTS.md leads with `reportWebOpen` instead of the removed call.

## 0.8.7 (10 Nov 2026)

- `setUserId` lower-cases an email the same way in every Strait SDK and the engine (contract B27 v16, shared-spec
  ADR 0011): letter by letter, with no language rules, `İ` → `i̇` (i + U+0307) and `Σ` → `σ` (never the word-final `ς`).
  Only an email with a capital `Σ` at the end of a word hashes differently (JavaScript gave `ς` there). ASCII emails keep their hash. Conformance vectors v16.

## 0.8.6 (10 Nov 2026)

- `setUserId` hashes more ways of writing a phone number, so none leaves the page raw (contract B27 v15, shared-spec
  ADR 0010): `(+91) 98765 43210`, `00 91 …`, no-break spaces, invisible direction marks, Unicode dashes and the
  minus sign, `/`, `tel:` links, full-width digits and Indian / Arabic digits. An id with `＠` is hashed like one
  with `@`. **The hashed form of a phone now keeps its `+`:** `+91 98765 43210` and `0091 98765 43210` are sent as
  `sha256("+919876543210")` (E.164, as most apps store it); `98765 43210` stays `sha256("9876543210")`.
  Conformance vectors v15.

## 0.8.5 (10 Nov 2026)

- `setUserId(id)` (also `Strait.setUserId`; contract B27, shared-spec ADR 0009, ADR 0004): call it after your
  sign-in and on every page load while the visitor is signed in, `setUserId(null)` on sign-out. Later
  `trackEvent` calls carry the id to your `app.event` webhook (`userId`, `userIdHashed`), so you can join Strait
  events to your own users and see which campaigns bring paying ones. Emails and phone numbers are hashed in the
  browser (SHA-256) and never leave the page raw. Memory only (nothing in `localStorage`), never logged, never on
  `reportWebOpen`, cleared and not sent while switched off. Conformance vectors v14 (`userId` group, now tested
  here). `openapi.json`: `/v1/event` takes `userId` / `userIdHashed`.

## 0.8.4 (9 Nov 2026)

- `/v1/open` now sends `sdkVersion` as `web/0.8.4` instead of a bare `0.8.4` (contract B25, shared-spec ADR 0007),
  the same `<sdk>/<version>` form every other Strait SDK sends since today, so the dashboard's "older SDK" notice and
  support can tell a web visit from an app on the same version number. Same field; the `SDK_VERSION` export stays the
  plain number. Analytics grouped by SDK version show web visits as `web/0.8.4` from this release (`0.8.3` before).
  No other change.

## 0.8.3 (9 Nov 2026)

- Deprecated: `resolveDeferredLink` is not available on the web and will be removed in 0.9.0 (ADR 0003). Strait
  saves the details a deferred match needs only on the iPhone tap page, for app installs, so a website could never
  match. It now sends no request (no `/v1/match`, so no empty install row per visitor) and always returns
  `{ matched: false, matchMethod: 'none', reason: 'not_available_on_web' }`, with one console warning per page.
  The export and its signature stay, so nothing breaks. Use instead: the link already opens the right page;
  `reportWebOpen` on page load credits the visit to its tap and `trackEvent` attaches it. `replyReferralCode`,
  `DeviceFields` and `StraitConfig.device` only served it: deprecated too.
- README: the quick start reports the open (`reportWebOpen`); new section "Deferred match: not on the web". The
  example app reports the open instead of asking for a deferred link.

## 0.8.2 (9 Nov 2026)

- Docs (README, `resolveDeferredLink` doc comment): no longer promises `matched: true` to a browser that "tapped one of your
  links shortly before". Strait saves the device details a deferred match needs only on the iPhone tap page (the Get the app
  step, for app installs), never for a tap sent to a website, so a website gets `matched: false` (`no_candidate`). To credit a
  website visit to its tap, use `reportWebOpen`. No behaviour change.

## 0.8.1 (8 Nov 2026)

- README: starts with a guided setup section (no `strait init` for this platform yet: a website needs no generated files, or the Strait MCP `get_started` prompt), before the manual quick start.

## 0.8.0 (7 Nov 2026)

- New: the deferred check (`/v1/match`) and web open reports (`/v1/open`) now send this SDK's version
  (`sdkVersion`, e.g. `0.7.0`), so the engine can store it with the recorded open and support can see which
  version a visitor had. No app version is sent from the web. Conversion events and the opt-out path send
  neither, and an engine that doesn't know the field ignores it.
- New: `trackEvent(config, name, extra?)`, conversion / revenue events from the web, the same contract as
  the app SDKs (`POST /v1/event`, platform `web`; `extra`: `value`, `currency`, `linkId`, `clickId`,
  `eventId`). It attaches the tap this browser came from (remembered by `reportWebOpen` or a matched
  `resolveDeferredLink` as `strait.lastTap` in `localStorage`, 7 days). Input the engine would refuse is
  not sent (false + a console warning). Sends nothing while `setEnabled(false)`, and switching off deletes
  the remembered tap. Also `Strait.trackEvent`. ADR 0002.

- New: `setEnabled(false)`, an opt-out switch for consent flows (DPDP, GDPR). While off,
  `resolveDeferredLink` and `reportWebOpen` send nothing; the one-time deferred check is not used up, so
  it runs on the first call after `setEnabled(true)`. Kept in `localStorage` (`strait.enabled`) across
  visits; `isEnabled()` reads it. Default on. The banner makes no requests and is unchanged. ADR 0001.
- New: a matched `MatchResult` has `match: { method, confidence }`, how the engine matched and how sure it
  is (e.g. `fingerprint` / `probable`); absent when not matched or the engine doesn't send it (engine ADR
  0081). New exported type `MatchInfo`. Pinned `openapi.json` refreshed from https://strait.link/openapi.json.
- `MatchResult.test?: true` (types only): the engine's test-mode flag (4 Nov 2026, engine ADR 0071). It
  is set only on a debug re-check (`record: false`), which this SDK never sends, so nothing changes at
  runtime.

## 0.7.0 (26 Oct 2026)

- `reportWebOpen(config, opts?)`: on page load, a URL carrying `strait_click` (the tap id the engine
  adds to web landings, engine ADR 0064) is reported as one open joined to that tap
  (`POST /v1/open`, platform `web`, openId `web-<tap id>` so reloads count once). Without
  `strait_click` nothing is reported. Needs the engine change (live since 26 Oct 2026).

## 0.6.3

- README: the iPhone install matching row says Opt-in (off until you choose it; proven on iPhone
  simulators) instead of Beta, the same words as the platform status page. No code change.
- Test copy of the shared conformance vectors updated to v9 (B14 `deviceClass` group).

## 0.6.2

The first npm release since 0.6.1 (B-SDK-07). Everything below was on main but unpublished.

- Security (TM-07): `resolveDeferredLink` refuses a non-https `endpoint` (plain http only for
  localhost, 127.0.0.1 and ::1): it sends no request, logs a console warning and returns no match.
- Fix (SDK-22): `resolveDeferredLink` marks its one-time check done only after a 2xx reply. A
  503 (server waking up), 429 or network error used to burn the check for good, so that browser
  never got its deferred link; now the next visit retries.

- Packaging: the tarball holds only `dist/`, README, LICENSE and package.json (CHANGELOG.md is no
  longer shipped; read it on GitHub), and `prepublishOnly` rebuilds `dist/` before every publish.
- Smart app banner restyled to the Strait design system v5, light and dark: a warm surface bar
  (`#FFFFFF` / `#191613`), the one orange button (`#FF6A13`, ink text 6.8:1, radius 8), 15 / 13 px
  text (nothing under 12 px), a 2 px focus ring, 44 px tap targets on touch screens, hover and
  press states, no transition under reduced motion, and a border in forced-colours mode. A custom
  `accent` now also sets the hover / press colours, and its text colour is picked for contrast
  (ink or white) unless `accentText` is given.
- The Strait design tokens v5 (colours light / dark, fonts, radius, shadows, motion) are generated
  into `src/tokens.ts` by `scripts/tokens.mjs` from the brand repo. The banner's colours are written
  into `src/banner.ts` by the same script (it keeps no imports), and the tests check they agree.
- Public API kept small (SDK-23, decision record: shared-spec `docs/adr/0001-sdk-public-api-surface.md`):
  `tokens` and `readableOn`, added on main after 0.6.1 and never published, stay internal. The
  exports are the same as 0.6.1. `src/tokens.ts` is no longer compiled into `dist/`.
- `examples/banner.html`: a preview page for every banner option (sample data: Hilltop Shoes).
- README: the common Strait SDK header (logo, promise, badges, links), a platform features table
  with the iPhone beta truth, and a "Docs and support" section.
- Test copy of the shared conformance vectors updated to v8 (B22 page.link `classifyUrl` cases).
  The web SDK carries the vectors only; no code change.

## 0.6.1

- **Package renamed** to `@straitlink/web` (npm scope `@straitlink`; it was `@strait/sdk-web`, never
  published to npm). Update imports: `from '@straitlink/web'`. The GitHub repo name is unchanged.
  The code is otherwise identical to 0.6.0. Tag v0.6.0 (cut before the rename) still carries the old
  name `@strait/sdk-web` in its package.json, so install v0.6.1 or later for the new import path.

## 0.6.0

- Referral codes (preview; shared-spec/proposals/referral-code.md, B21): a matched
  `resolveDeferredLink` result carries `referralCode` only when the engine sent a valid
  one (an invalid or unmatched code is dropped). New export `replyReferralCode`.
- **Smart app banner** for mobile web: `banner({ link, title, subtitle, icon, theme })`,
  also as `Strait.banner(...)`. A dismissible bar on phones and tablets whose button
  is a plain link to your Strait link, so the tap opens the app on the right screen,
  or the store with the destination kept through the install. Hidden on desktop and
  inside your own app (`inApp`, `appUserAgent`, or a React Native / flutter_inappwebview
  WebView bridge). Closing it keeps it hidden for `dismissDays` (default 30), stored
  in `localStorage` under `strait.banner.dismissed`; blocked storage is handled.
  The banner makes no requests of its own (apart from loading your `icon`) and sets no cookies. Shadow DOM, so your page's CSS
  and the banner's don't mix. `src/banner.ts` has no imports; `dist/banner.js` is
  about 2.6 KB gzipped (about 1.8 KB minified), held under 3 KB by a test.
- New exports: `banner`, `isMobile`, `BANNER_KEY`, `Strait`, types `BannerOptions`, `BannerHandle`.
- Dev: jsdom for the banner tests.

## 0.5.2

- Carries the shared conformance vectors v6 (contract B18). No code changes: B18
  (strip the query and fragment from open reports and the offline queue) does not
  apply to the web SDK, which sends no open reports and keeps no queue; it calls
  `/v1/match` only, with coarse device fields and no URL.

## 0.5.1

- Installable straight from GitHub: `npm install github:bazingga08/strait-sdk-web#v0.5.1`.
  The build now runs as a `prepare` script (was `prepack`), so npm compiles `dist/`
  when it installs from a git URL. No code changes.

## 0.5.0

- **Renamed to Strait** (breaking, clean break). The package is now
  `@strait/sdk-web` and the config type is `StraitConfig`. Publishable keys use
  the `st_pub_live_` / `st_pub_test_` prefix. The once-per-browser storage key is
  now `strait_match_done` (the old key is ignored). Shared vectors use the
  `strait_click` / `strait_link` params. No aliases for the old names are kept.

## 0.1.0

- `resolveDeferredLink` (deferred match, at most once per browser), device
  collection, golden-vector signature parity with every SDK.
- Identifies the workspace by its publishable key (`publishableKey`).
- Carries the shared conformance vectors (v2).

### Packaging

- Publish-ready: complete package metadata (repository, homepage, bugs, keywords),
  `exports` map with types, `sideEffects: false`, MIT `LICENSE`. Only `dist/`,
  README, LICENSE and this changelog ship (no tests, fixtures or source maps).
- The package name, npm scope and URLs come from `brand.json` (applied by
  `scripts/brand.mjs`), so the brand switch is one command.
- Tag `vX.Y.Z` → GitHub Actions runs the tests and publishes to npm with
  provenance (see PUBLISHING.md). Nothing publishes until `NPM_TOKEN` is set and
  the brand is marked final.
