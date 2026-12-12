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

// GAP-9 (ADR 0001 amendment, 12 Dec 2026): `waitForConsent: true` = off until the site stores an answer.
describe('waitForConsent (ask first)', () => {
  const tap = '0f8fad5b-d9cb-469f-a165-70867728950e';
  const ask = (fetch: typeof globalThis.fetch) => ({ ...cfg(fetch), waitForConsent: true });

  it('no answer stored: sends nothing, keeps no tap, isEnabled() is false', async () => {
    const sdk = await load();
    const e = engine();
    expect(await sdk.reportWebOpen(ask(e.fetch), { url: landing })).toEqual({ reported: false, clickId: tap });
    expect(await sdk.trackEvent(ask(e.fetch), 'purchase', { clickId: tap })).toBe(false);
    expect(e.calls).toEqual([]);
    expect(sdk.isEnabled()).toBe(false);
    expect(store['strait.lastTap']).toBeUndefined();
    expect(store['strait.enabled']).toBeUndefined(); // no answer is invented
  });

  it('setEnabled(true) stores 1 and the calls go out', async () => {
    const sdk = await load();
    const e = engine();
    await sdk.reportWebOpen(ask(e.fetch), { url: landing });
    sdk.setEnabled(true);
    expect(store['strait.enabled']).toBe('1');
    expect(sdk.isEnabled()).toBe(true);
    expect((await sdk.reportWebOpen(ask(e.fetch), { url: landing })).reported).toBe(true);
    expect(await sdk.trackEvent(ask(e.fetch), 'purchase')).toBe(true);
    expect(e.calls).toEqual(['/v1/open', '/v1/event']);
  });

  it('a stored 1 wins over the option (later visits)', async () => {
    store['strait.enabled'] = '1';
    const sdk = await load();
    const e = engine();
    expect((await sdk.reportWebOpen(ask(e.fetch), { url: landing })).reported).toBe(true);
    expect(e.calls).toEqual(['/v1/open']);
  });

  it('a stored 0 wins (setEnabled(false) = refused)', async () => {
    const sdk = await load();
    const e = engine();
    sdk.setEnabled(false);
    expect(store['strait.enabled']).toBe('0');
    await sdk.reportWebOpen(cfg(e.fetch), { url: landing }); // even without the option
    expect(e.calls).toEqual([]);
  });

  it('unreadable storage + option = off; this page\'s setEnabled(true) still turns it on', async () => {
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    const sdk = await load();
    const e = engine();
    await sdk.reportWebOpen(ask(e.fetch), { url: landing });
    expect(e.calls).toEqual([]);
    expect(sdk.isEnabled()).toBe(false);
    sdk.setEnabled(true);
    expect((await sdk.reportWebOpen(ask(e.fetch), { url: landing })).reported).toBe(true);
  });

  it('option absent or false: today\'s behaviour (on by default, also with unreadable storage)', async () => {
    const sdk = await load();
    const e = engine();
    expect((await sdk.reportWebOpen(cfg(e.fetch), { url: landing })).reported).toBe(true);
    expect((await sdk.reportWebOpen({ ...cfg(e.fetch), waitForConsent: false }, { url: landing })).reported).toBe(true);
    expect(sdk.isEnabled()).toBe(true);
    expect(store['strait.enabled']).toBeUndefined();
    vi.stubGlobal('localStorage', { getItem: () => { throw new Error('blocked'); }, setItem: () => { throw new Error('blocked'); } });
    vi.resetModules();
    const fresh = await load();
    expect((await fresh.reportWebOpen(cfg(e.fetch), { url: landing })).reported).toBe(true);
    expect(e.calls).toEqual(['/v1/open', '/v1/open', '/v1/open']);
  });
});
