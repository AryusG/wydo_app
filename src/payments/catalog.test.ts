import mine from './catalog.ts?raw';
import server from '../../supabase/functions/stripe-checkout/catalog.ts?raw';
import webhook from '../../supabase/functions/stripe-webhook/catalog.ts?raw';
import {describe, expect, it} from 'vitest';
import {defaultSales} from '../data/sales';
import {addMonths, checkoutParams, EXTRAS, isAllowedOrigin, PLANS} from './catalog';

const origin = 'https://app.wydo.uk';
const now = new Date('2026-12-21T09:00:00Z');
const ok = (r: ReturnType<typeof checkoutParams>) => {
  if ('error' in r) throw new Error(r.error);
  return r.params;
};

describe('Stripe price list', () => {
  it('the Edge Function copy matches this file (run npm run sync:stripe)', () => {
    expect(server).toBe(mine);
    expect(webhook).toBe(mine);
  });

  it('the app shows the same plans and prices Stripe charges', () => {
    expect(defaultSales.plans.map(({isOn: _, ...p}) => p)).toEqual(PLANS);
    expect(defaultSales.extras).toEqual(EXTRAS);
  });

  it('12-week challenge: £450 today, then £39/month starting in 3 months', () => {
    const p = ok(checkoutParams({item: 'plan', id: 'pl-challenge', origin}, now));
    expect(p.mode).toBe('subscription');
    expect(p['line_items[0][price_data][unit_amount]']).toBe('45000');
    expect(p['line_items[0][price_data][recurring][interval]']).toBeUndefined();
    expect(p['line_items[1][price_data][unit_amount]']).toBe('3900');
    expect(p['line_items[1][price_data][recurring][interval]']).toBe('month');
    expect(p['line_items[0][price_data][currency]']).toBe('gbp');
    expect(p['subscription_data[trial_end]']).toBe(String(Date.UTC(2027, 2, 21, 9) / 1000));
  });

  it('Challenge + mentoring: £750 today, then £69/month', () => {
    const p = ok(checkoutParams({item: 'plan', id: 'pl-mentor', origin}, now));
    expect(p['line_items[0][price_data][unit_amount]']).toBe('75000');
    expect(p['line_items[1][price_data][unit_amount]']).toBe('6900');
    expect(p['subscription_data[trial_end]']).toBeDefined();
  });

  it('Monthly: £49/month from today, no trial', () => {
    const p = ok(checkoutParams({item: 'plan', id: 'pl-monthly', origin}, now));
    expect(p.mode).toBe('subscription');
    expect(p['line_items[0][price_data][unit_amount]']).toBe('4900');
    expect(p['line_items[0][price_data][recurring][interval]']).toBe('month');
    expect(p['line_items[1][quantity]']).toBeUndefined();
    expect(p['subscription_data[trial_end]']).toBeUndefined();
  });

  it.each(EXTRAS.map(e => [e.id, e.price]))('extra %s is a one-off payment of £%d', (id, price) => {
    const p = ok(checkoutParams({item: 'extra', id, origin}, now));
    expect(p.mode).toBe('payment');
    expect(p['line_items[0][price_data][unit_amount]']).toBe(String(price * 100));
    expect(p['line_items[0][price_data][recurring][interval]']).toBeUndefined();
  });

  it('keeps the student and email, and returns to /checkout', () => {
    const p = ok(checkoutParams({item: 'plan', id: 'pl-monthly', origin, studentId: 'st-ava', email: 'parent@example.com'}, now));
    expect(p.client_reference_id).toBe('st-ava');
    expect(p['metadata[item_id]']).toBe('pl-monthly');
    expect(p.customer_email).toBe('parent@example.com');
    expect(p['metadata[user_id]']).toBeUndefined();
    const signedIn = ok(checkoutParams({item: 'plan', id: 'pl-challenge', origin, userId: 'u-123'}, now));
    expect(signedIn['metadata[user_id]']).toBe('u-123');
    expect(signedIn['subscription_data[metadata][user_id]']).toBe('u-123');
    expect(p.success_url).toBe('https://app.wydo.uk/checkout?session_id={CHECKOUT_SESSION_ID}');
    expect(p.cancel_url).toBe('https://app.wydo.uk/checkout?cancelled=1&plan=pl-monthly');
  });

  it('refuses unknown items and return addresses', () => {
    expect(checkoutParams({item: 'plan', id: 'pl-free-money', origin})).toEqual({error: 'Unknown plan.'});
    expect(checkoutParams({item: 'extra', id: 'nope', origin})).toEqual({error: 'Unknown extra.'});
    expect('error' in checkoutParams({item: 'plan', id: 'pl-monthly', origin: 'https://evil.example'})).toBe(true);
    expect(isAllowedOrigin('https://wydo.abc.workers.dev')).toBe(true);
    expect(isAllowedOrigin('http://localhost:5173')).toBe(true);
    expect(isAllowedOrigin('https://app.wydo.uk.evil.com')).toBe(false);
    expect(isAllowedOrigin('https://app.wydo.uk/path')).toBe(false);
  });

  it('adds calendar months without overflowing short months', () => {
    expect(addMonths(new Date('2026-11-30T00:00:00Z'), 3).toISOString()).toBe('2027-02-28T00:00:00.000Z');
  });
});
