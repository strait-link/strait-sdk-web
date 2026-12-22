import { describe, expect, it } from 'vitest';
import * as sdk from '../src/index.js';

// Removed in 0.9.0 (ADR 0003, deprecated since 0.8.3): Strait saves deferred-match details only on the iPhone
// tap page, so a website could never match. The call and the types that only served it are gone.
describe('0.9.0: the web deferred match is removed', () => {
  it('exports only the calls that work on the web', () => {
    for (const gone of ['resolveDeferredLink', 'replyReferralCode']) expect(gone in sdk).toBe(false);
    expect(Object.keys(sdk.Strait).sort()).toEqual(['banner', 'isEnabled', 'reportWebOpen', 'setEnabled', 'setUserId', 'trackEvent']);
  });
});
