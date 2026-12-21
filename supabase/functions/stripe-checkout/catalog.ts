/**
 * What WYDO sells, and how each thing becomes a Stripe Checkout Session.
 *
 * This file is the price list the server charges from. The browser never
 * sends a price, only an id, so nobody can change what they pay.
 *
 * It has no imports on purpose: the same file is copied into the Supabase
 * Edge Function (supabase/functions/stripe-checkout/ and stripe-webhook/). A test checks
 * the copies are identical, so after editing this one run
 * `npm run sync:stripe` and redeploy the function.
 *
 * Amounts are in whole pounds here and turned into pence for Stripe.
 */

export const CURRENCY = 'gbp';

export type CatalogPlan = {
  id: string;
  name: string;
  summary: string;
  /** Paid once at checkout, in pounds. 0: nothing up front. */
  upfront: number;
  /** Months the up-front payment covers before the monthly price starts. */
  upfrontMonths: number;
  /** Monthly price after that, in pounds. null: no subscription. */
  monthly: number | null;
  /** Free 1:1 starter sessions included. */
  freeSessions: number;
};

export type CatalogExtra = {
  id: string;
  kind: 'session' | 'review';
  name: string;
  /** Session length, or the longest video a review covers. */
  minutes: number;
  price: number;
};

export const PLANS: CatalogPlan[] = [
  {id: 'pl-challenge', name: '12-week challenge', summary: 'A cohort of 8, one showpiece, weekly feedback.', upfront: 450, upfrontMonths: 3, monthly: 39, freeSessions: 1},
  {id: 'pl-monthly', name: 'Monthly', summary: 'Every course at your own pace. Cancel any time.', upfront: 0, upfrontMonths: 0, monthly: 49, freeSessions: 1},
  {id: 'pl-mentor', name: 'Challenge + mentoring', summary: 'The challenge plus four 1:1 calls with a teacher.', upfront: 750, upfrontMonths: 3, monthly: 69, freeSessions: 4},
];

export const EXTRAS: CatalogExtra[] = [
  {id: 'ex-30', kind: 'session', name: '1:1 lesson', minutes: 30, price: 35},
  {id: 'ex-60', kind: 'session', name: '1:1 lesson', minutes: 60, price: 60},
  {id: 'ex-rv2', kind: 'review', name: 'Video review', minutes: 2, price: 15},
  {id: 'ex-rv5', kind: 'review', name: 'Video review', minutes: 5, price: 25},
];

export type CheckoutRequest = {
  item: 'plan' | 'extra';
  id: string;
  /** Prefills Stripe's email box. */
  email?: string;
  /** The app's student id, kept on the payment so it can be matched later. */
  studentId?: string;
  /** The signed-in buyer's account id. Set by the server from their token, never by the browser. */
  userId?: string;
  /** Where Stripe sends the buyer back to, e.g. https://app.wydo.uk */
  origin: string;
};

export const pence = (pounds: number) => Math.round(pounds * 100);

export function extraLabel(e: CatalogExtra): string {
  return e.kind === 'session' ? `${e.name}, ${e.minutes} min` : `${e.name}, up to ${e.minutes} min`;
}

/** Where Stripe may send buyers back to. Anything else is refused. */
export function isAllowedOrigin(origin: string): boolean {
  try {
    const u = new URL(origin);
    if (u.origin !== origin) return false;
    if (u.protocol === 'http:') return u.hostname === 'localhost' || u.hostname === '127.0.0.1';
    if (u.protocol !== 'https:') return false;
    return u.hostname === 'wydo.uk' || u.hostname.endsWith('.wydo.uk') || u.hostname.endsWith('.workers.dev');
  } catch {
    return false;
  }
}

/** Adds whole months to a time, the way a calendar does (31 Jan + 1 = 28/29 Feb). */
export function addMonths(at: Date, months: number): Date {
  const d = new Date(at);
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const last = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, last));
  return d;
}

/**
 * The form fields for POST /v1/checkout/sessions, or an error message.
 * - Up front + monthly: subscription mode. The up-front amount is a one-time
 *   line charged today; the monthly price starts after a trial that lasts the
 *   months the up-front payment covers.
 * - Monthly only: subscription mode, first month charged today.
 * - Up front only, and extras: payment mode.
 */
export function checkoutParams(req: CheckoutRequest, now = new Date()): {params: Record<string, string>} | {error: string} {
  if (!isAllowedOrigin(req.origin)) return {error: 'That return address is not allowed.'};
  const p: Record<string, string> = {
    success_url: `${req.origin}/checkout?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${req.origin}/checkout?cancelled=1${req.item === 'plan' ? `&plan=${encodeURIComponent(req.id)}` : ''}`,
    'metadata[item]': req.item,
    'metadata[item_id]': req.id,
  };
  if (req.studentId) {
    p.client_reference_id = req.studentId.replace(/[^\w-]/g, '').slice(0, 200);
    p['metadata[student_id]'] = p.client_reference_id;
  }
  if (req.userId) p['metadata[user_id]'] = req.userId;
  if (req.email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(req.email)) p.customer_email = req.email;

  const line = (i: number, name: string, amount: number, monthly: boolean) => {
    p[`line_items[${i}][quantity]`] = '1';
    p[`line_items[${i}][price_data][currency]`] = CURRENCY;
    p[`line_items[${i}][price_data][unit_amount]`] = String(pence(amount));
    p[`line_items[${i}][price_data][product_data][name]`] = name;
    if (monthly) p[`line_items[${i}][price_data][recurring][interval]`] = 'month';
  };

  if (req.item === 'extra') {
    const e = EXTRAS.find(x => x.id === req.id);
    if (!e) return {error: 'Unknown extra.'};
    p.mode = 'payment';
    line(0, extraLabel(e), e.price, false);
    p['payment_intent_data[metadata][item]'] = 'extra';
    p['payment_intent_data[metadata][item_id]'] = e.id;
    return {params: p};
  }

  const plan = PLANS.find(x => x.id === req.id);
  if (!plan) return {error: 'Unknown plan.'};
  if (plan.upfront <= 0 && plan.monthly == null) return {error: 'This plan is free and needs no checkout.'};

  if (plan.monthly == null) {
    p.mode = 'payment';
    line(0, `${plan.name} (${plan.upfrontMonths} months)`, plan.upfront, false);
    p['payment_intent_data[metadata][item]'] = 'plan';
    p['payment_intent_data[metadata][item_id]'] = plan.id;
    return {params: p};
  }

  p.mode = 'subscription';
  p['subscription_data[metadata][item_id]'] = plan.id;
  if (req.studentId) p['subscription_data[metadata][student_id]'] = p.client_reference_id;
  if (req.userId) p['subscription_data[metadata][user_id]'] = req.userId;
  if (plan.upfront > 0) {
    line(0, `${plan.name}: first ${plan.upfrontMonths} months`, plan.upfront, false);
    line(1, `${plan.name}: monthly`, plan.monthly, true);
    const trialEnd = addMonths(now, plan.upfrontMonths);
    p['subscription_data[trial_end]'] = String(Math.floor(trialEnd.getTime() / 1000));
    // Checkout only shows "trial" wording; say plainly what the months are.
    p['custom_text[submit][message]'] = `Today you pay £${plan.upfront} for the first ${plan.upfrontMonths} months. Then £${plan.monthly}/month, cancel any time.`;
  } else {
    line(0, `${plan.name}`, plan.monthly, true);
  }
  return {params: p};
}
