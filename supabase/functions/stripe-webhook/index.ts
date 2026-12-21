// Stripe webhook for WYDO (test mode only).
//
// Records every payment and gives the buyer their plan:
// - checkout.session.completed      a plan or extra was bought: membership + payment
// - invoice.paid                    a monthly payment: access extended
// - invoice.payment_failed          card declined: payment marked failed, membership past_due
// - customer.subscription.updated   cancel at period end, back to active, past_due
// - customer.subscription.deleted   ended: access stops
// - charge.refunded                 payment marked refunded
//
// Needs secrets STRIPE_SECRET_KEY (sk_test_) and STRIPE_WEBHOOK_SECRET (whsec_).
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.
// verify_jwt is off: Stripe can't send a Supabase token. The Stripe signature
// is checked instead, and anything unsigned is refused.
import {createClient} from 'npm:@supabase/supabase-js@2';
import {addMonths, PLANS} from './catalog.ts';
import {verify} from './signature.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth: {persistSession: false}});

type Obj = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

const text = (body: string, status = 200) => new Response(body, {status});
const iso = (unix?: number | null) => (unix ? new Date(unix * 1000).toISOString() : null);

async function stripe(path: string): Promise<Obj> {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {headers: {Authorization: `Bearer ${Deno.env.get('STRIPE_SECRET_KEY')}`}});
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error?.message ?? `Stripe ${res.status}`);
  return body;
}

/** End of the period paid for. Newer API versions keep it on the subscription item. */
const periodEnd = (sub: Obj): number | null => sub.items?.data?.[0]?.current_period_end ?? sub.current_period_end ?? null;

function statusOf(sub: Obj): 'active' | 'past_due' | 'cancelling' | 'ended' {
  if (['canceled', 'incomplete_expired', 'unpaid'].includes(sub.status)) return 'ended';
  if (sub.status === 'past_due' || sub.status === 'incomplete') return 'past_due';
  if (sub.cancel_at_period_end || sub.cancel_at) return 'cancelling';
  return 'active';
}

/** While the up-front months run, the subscription is "trialing": access lasts to the trial end. */
const accessUntil = (sub: Obj) => iso(sub.status === 'trialing' ? sub.trial_end : periodEnd(sub));

async function must<T>(p: PromiseLike<{data: T; error: {message: string} | null}>): Promise<T> {
  const {data, error} = await p;
  if (error) throw new Error(error.message);
  return data;
}

async function onCheckoutCompleted(s: Obj) {
  const item = s.metadata?.item ?? 'plan';
  const itemId = s.metadata?.item_id ?? '';
  const email = s.customer_details?.email ?? s.customer_email ?? null;
  const userId = s.metadata?.user_id || null;
  const studentRef = s.client_reference_id ?? null;
  let membershipId: string | null = null;

  if (item === 'plan') {
    const plan = PLANS.find(p => p.id === itemId);
    let row: Obj = {
      plan_id: itemId, email, user_id: userId, student_ref: studentRef, status: 'active',
      stripe_customer_id: s.customer ?? null, stripe_checkout_session_id: s.id,
    };
    if (s.subscription) {
      const sub = await stripe(`subscriptions/${s.subscription}`);
      row = {...row, stripe_subscription_id: sub.id, status: statusOf(sub), access_until: accessUntil(sub), monthly_starts_at: iso(sub.trial_end ?? null)};
    } else if (plan) {
      row.access_until = addMonths(new Date(s.created * 1000), plan.upfrontMonths || 1).toISOString();
    }
    const saved = await must(db.from('memberships').upsert(row, {onConflict: 'stripe_checkout_session_id'}).select('id').single());
    membershipId = (saved as Obj).id;
  }

  // Free (amount 0) checkouts have nothing to record as a payment.
  if (s.payment_status === 'paid' && s.amount_total > 0) {
    await must(
      db.from('payments').upsert(
        {
          stripe_ref: s.id, stripe_payment_intent_id: s.payment_intent ?? null, email, user_id: userId, student_ref: studentRef,
          membership_id: membershipId, item, item_id: itemId, amount: s.amount_total, currency: s.currency, status: 'paid',
        },
        {onConflict: 'stripe_ref'},
      ),
    );
  }
}

/** Find the membership for an invoice or subscription. */
async function membershipFor(subscriptionId: string | null): Promise<Obj | null> {
  if (!subscriptionId) return null;
  return await must(db.from('memberships').select('*').eq('stripe_subscription_id', subscriptionId).maybeSingle());
}

const invoiceSubscription = (inv: Obj): string | null =>
  inv.subscription ?? inv.parent?.subscription_details?.subscription ?? inv.lines?.data?.[0]?.subscription ?? null;

async function syncSubscription(subscriptionId: string) {
  const sub = await stripe(`subscriptions/${subscriptionId}`);
  await must(db.from('memberships').update({status: statusOf(sub), access_until: accessUntil(sub)}).eq('stripe_subscription_id', sub.id));
}

async function onInvoice(inv: Obj, isPaid: boolean) {
  const subId = invoiceSubscription(inv);
  // The first invoice is already recorded from the checkout session.
  if (inv.billing_reason === 'subscription_create') {
    if (subId) await syncSubscription(subId);
    return;
  }
  const m = await membershipFor(subId);
  const amount = isPaid ? inv.amount_paid : inv.amount_due;
  if (amount > 0) {
    await must(
      db.from('payments').upsert(
        {
          stripe_ref: inv.id, stripe_payment_intent_id: inv.payment_intent ?? inv.payments?.data?.[0]?.payment?.payment_intent ?? null,
          email: inv.customer_email ?? m?.email ?? null, user_id: m?.user_id ?? null, student_ref: m?.student_ref ?? null, membership_id: m?.id ?? null,
          item: 'plan', item_id: m?.plan_id ?? 'unknown', amount, currency: inv.currency, status: isPaid ? 'paid' : 'failed',
          failure_message: isPaid ? null : (inv.last_finalization_error?.message ?? 'The card was declined.'),
        },
        {onConflict: 'stripe_ref'},
      ),
    );
  }
  if (subId) await syncSubscription(subId);
}

async function onRefund(charge: Obj) {
  const pi = charge.payment_intent;
  if (!pi || !charge.refunded) return; // Partial refunds stay "paid".
  await must(db.from('payments').update({status: 'refunded'}).eq('stripe_payment_intent_id', pi));
}

Deno.serve(async req => {
  if (req.method !== 'POST') return text('Use POST.', 405);
  const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? '';
  const key = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
  if (!secret || !/^(sk|rk)_test_/.test(key)) return text('Webhook not set up (test keys only).', 503);

  const body = await req.text();
  if (!(await verify(req.headers.get('stripe-signature') ?? '', body, secret))) return text('Bad signature.', 400);
  const event = JSON.parse(body) as Obj;
  if (event.livemode) return text('Live events are ignored for now.', 200);

  // Already handled? Stripe retries, so answer OK without doing it twice.
  const {data: seen} = await db.from('stripe_events').select('id').eq('id', event.id).maybeSingle();
  if (seen) return text('Already handled.');

  const o = event.data.object as Obj;
  try {
    switch (event.type) {
      case 'checkout.session.completed':
      case 'checkout.session.async_payment_succeeded':
        await onCheckoutCompleted(o);
        break;
      case 'invoice.paid':
        await onInvoice(o, true);
        break;
      case 'invoice.payment_failed':
        await onInvoice(o, false);
        break;
      case 'customer.subscription.updated':
      case 'customer.subscription.deleted':
        await syncSubscription(o.id);
        break;
      case 'charge.refunded':
        await onRefund(o);
        break;
      default:
        return text(`Ignored ${event.type}.`);
    }
  } catch (e) {
    console.error(event.type, event.id, e);
    // 500 makes Stripe retry later.
    return text(`Failed: ${e instanceof Error ? e.message : String(e)}`, 500);
  }
  await db.from('stripe_events').insert({id: event.id, type: event.type});
  return text('OK');
});
