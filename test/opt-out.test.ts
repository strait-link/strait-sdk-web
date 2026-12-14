import { beforeEach, describe, expect, it, vi } from 'vitest';

// Opt-out (td2-27, ADR 0001): setEnabled(false) = no /v1/open, no /v1/event, kept across page
// loads in localStorage (`strait.enabled`); setEnabled(true) resumes.

const device = { screenWidth: 393, pixelRatio: 3, language: 'en-IN', timezone: 'Asia/Kolkata' };
const landing = 'https://shop.example/p/42?strait_click=0f8fad5b-d9cb-469f-a165-70867728950e';
let store: Record<string, string>;
beforeEach(() => {
  store = {};
  vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => void (store[k] = v) });
  vi.resetModules(); // each import below is a fresh page load
});
const load = () => import('../src/index.js');
function engine() {
  const calls: string[] = [];
  const fetch = (async (url: string) => {
    calls.push(new URL(url).pathname);
    return { ok: true, json: async () => ({ matched: true, longUrl: 'https://app/x', matchMethod: 'exact_ext' }) };
  }) as unknown as typeof globalThis.fetch;
  return { fetch, calls };
}
const cfg = (fetch: typeof globalThis.fetch) => ({ publishableKey: 'st_pub_test_x', endpoint: 'https://acme.strait.link', device, fetch });

describe('setEnabled (opt-out)', () => {
  it('disabled: sends nothing (no open report)', async () => {
    const sdk = await load();
    const e = engine();
    sdk.setEnabled(false);
    expect(await sdk.reportWebOpen(cfg(e.fetch), { url: landing })).toEqual({ reported: false, clickId: '0f8fad5b-d9cb-469f-a165-70867728950e' });
    expect(e.calls).toEqual([]);
  });

  it('persists across page loads', async () => {
    (await load()).setEnabled(false);
    vi.resetModules();
    const sdk = await load(); // next visit, same localStorage
    const e = engine();
    expect(sdk.isEnabled()).toBe(false);
    await sdk.reportWebOpen(cfg(e.fetch), { url: landing });
    expect(e.calls).toEqual([]);
  });

  it('setEnabled(true) resumes: open reports are sent', async () => {
    const sdk = await load();
    const e = engine();
    sdk.setEnabled(false);
    await sdk.reportWebOpen(cfg(e.fetch), { url: landing });
    sdk.setEnabled(true);
    expect(sdk.isEnabled()).toBe(true);
    expect((await sdk.reportWebOpen(cfg(e.fetch), { url: landing })).reported).toBe(true);
    expect(e.calls).toEqual(['/v1/open']);
  });
});

// B31 (shared-spec ADR 0015): waitForConsent = nothing is sent until the visitor answered.
describe('waitForConsent', () => {
  const waiting = (fetch: typeof globalThis.fetch) => ({ ...cfg(fetch), waitForConsent: true });

  it('no answer yet: no open report, no event', async () => {
    const sdk = await load();
    const e = engine();
    expect(sdk.isEnabled({ waitForConsent: true })).toBe(false);
    expect(await sdk.reportWebOpen(waiting(e.fetch), { url: landing })).toEqual({ reported: false, clickId: '0f8fad5b-d9cb-469f-a165-70867728950e' });
    expect(await sdk.trackEvent(waiting(e.fetch), 'purchase', { eventId: 'ord_1' })).toBe(false);
    expect(e.calls).toEqual([]);
    expect(sdk.isEnabled()).toBe(true); // without the option: on, as before
  });

  it('setEnabled(true) is the consent, kept for the next page load; a refusal is kept too', async () => {
    (await load()).setEnabled(true);
    vi.resetModules();
    const sdk = await load();
    const e = engine();
    expect((await sdk.reportWebOpen(waiting(e.fetch), { url: landing })).reported).toBe(true);
    sdk.setEnabled(false);
    vi.resetModules();
    expect((await load()).isEnabled({ waitForConsent: true })).toBe(false);
  });

  it('blocked storage: no answer = off; an answer given on this page counts for this page', async () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    const sdk = await load();
    expect(sdk.isEnabled({ waitForConsent: true })).toBe(false);
    sdk.setEnabled(true);
    expect(sdk.isEnabled({ waitForConsent: true })).toBe(true);
  });
});
