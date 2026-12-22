// The requests this SDK sends against the API's own description: openapi.json, pinned from
// https://strait.link/openapi.json (scripts/openapi-drift.mjs compares the pin with the live file every day).
// Fails when reportWebOpen (POST /v1/open, reportOpen) or trackEvent (POST /v1/event, recordEvent) sends a field
// the API doesn't take, or leaves out one it requires. (Until 0.9.0 this checked MatchResult; the web deferred
// match is removed, ADR 0003.)
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reportWebOpen, setUserId, trackEvent } from '../src/index.js';

type Schema = { required?: string[]; properties?: Record<string, unknown>; $ref?: string };
const spec = JSON.parse(readFileSync(new URL('../openapi.json', import.meta.url), 'utf8')) as {
  paths: Record<string, Record<string, { operationId?: string; requestBody?: { content: Record<string, { schema: Schema }> } }>>;
  components: { schemas: Record<string, Schema> };
};
function op(operationId: string) {
  for (const [path, ms] of Object.entries(spec.paths))
    for (const [m, o] of Object.entries(ms))
      if (o.operationId === operationId) {
        let schema = o.requestBody!.content['application/json']!.schema;
        if (schema.$ref) schema = spec.components.schemas[schema.$ref.split('/').pop()!]!;
        return { path, method: m.toUpperCase(), schema };
      }
  throw new Error(`${operationId} not in openapi.json`);
}

const TAP = '8c1e7f3a-1b2c-4d5e-8f90-123456789abc';
const sent = () => {
  const f = vi.fn(async () => new Response('{}', { status: 200 }));
  return { f, body: () => JSON.parse(String((f.mock.calls[0] as unknown as [string, RequestInit])[1].body)) as Record<string, unknown> };
};
const cfg = (fetch: typeof globalThis.fetch) => ({ publishableKey: 'st_pub_test_k', endpoint: 'https://strait.link', fetch });

afterEach(() => setUserId(null)); // module state: no id leaks into later tests

beforeEach(() => {
  let store: Record<string, string> = {};
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = v),
    removeItem: (k: string) => void delete store[k],
  });
});

describe('openapi contract: the requests the web SDK sends', () => {
  it('reportWebOpen sends POST /v1/open with only fields reportOpen takes, and every required one', async () => {
    const o = op('reportOpen');
    const { f, body } = sent();
    await reportWebOpen(cfg(f as unknown as typeof fetch), { url: `https://shop.example/p?strait_click=${TAP}` });
    expect([o.method, o.path]).toEqual(['POST', '/v1/open']);
    expect(String((f.mock.calls[0] as unknown as [string])[0])).toBe('https://strait.link/v1/open');
    expect(Object.keys(body()).filter((k) => !(k in o.schema.properties!))).toEqual([]);
    expect((o.schema.required ?? []).filter((k) => !(k in body()))).toEqual([]);
  });

  it('trackEvent sends POST /v1/event with only fields recordEvent takes, and every required one', async () => {
    const o = op('recordEvent');
    const { f, body } = sent();
    setUserId('me@example.com');
    await trackEvent(cfg(f as unknown as typeof fetch), 'purchase', { value: 499, currency: 'INR', linkId: 'l1', clickId: TAP, eventId: 'o-1' });
    expect([o.method, o.path]).toEqual(['POST', '/v1/event']);
    expect(Object.keys(body()).filter((k) => !(k in o.schema.properties!))).toEqual([]);
    expect((o.schema.required ?? []).filter((k) => !(k in body()))).toEqual([]);
  });
});
