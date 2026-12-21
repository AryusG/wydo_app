import {describe, expect, it} from 'vitest';
import {hmacHex, verify} from '../../supabase/functions/stripe-webhook/signature';

const secret = 'whsec_test_123';
const body = '{"id":"evt_1","type":"invoice.paid"}';
const now = 1_800_000_000_000;
const t = now / 1000;

describe('Stripe webhook signature', () => {
  it('accepts a correctly signed event', async () => {
    const v1 = await hmacHex(secret, `${t}.${body}`);
    expect(await verify(`t=${t},v1=${v1}`, body, secret, now)).toBe(true);
  });
  it('refuses a changed body, a wrong secret, an old timestamp or no signature', async () => {
    const v1 = await hmacHex(secret, `${t}.${body}`);
    expect(await verify(`t=${t},v1=${v1}`, body + ' ', secret, now)).toBe(false);
    expect(await verify(`t=${t},v1=${v1}`, body, 'whsec_other', now)).toBe(false);
    expect(await verify(`t=${t},v1=${v1}`, body, secret, now + 10 * 60_000)).toBe(false);
    expect(await verify('', body, secret, now)).toBe(false);
  });
});
