// Stripe Checkout for WYDO (test mode only).
//
// POST {action: 'create', item, id, email?, studentId?, origin} -> {url}
// POST {action: 'status', sessionId}                            -> what was paid
// POST {action: 'cancel' | 'resume', membershipId}              -> stop or restart the monthly payments
//
// A signed-in caller's token (sent by supabase.functions.invoke) tags the
// payment with their account. Cancel and resume need the owner or an admin.
//
// Needs the secret STRIPE_SECRET_KEY (Supabase > Edge Functions > Secrets).
// Refuses to run with a live key until WYDO is ready to take real money.
// Public: no login yet, so verify_jwt is off. It can only make checkouts for
// the fixed prices in catalog.ts.
import {createClient} from 'npm:@supabase/supabase-js@2';
import {checkoutParams, EXTRAS, PLANS, type CheckoutRequest} from './catalog.ts';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth: {persistSession: false}});

/** The signed-in user from the Authorization header, or null for guests and the publishable key. */
async function userFrom(req: Request): Promise<{id: string; email: string | null} | null> {
  const token = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ?? '';
  if (!token || token.startsWith('sb_')) return null;
  const {data} = await db.auth.getUser(token);
  return data.user ? {id: data.user.id, email: data.user.email ?? null} : null;
}

async function isAdmin(userId: string): Promise<boolean> {
  const {data} = await db.from('profiles').select('role').eq('id', userId).maybeSingle();
  return data?.role === 'admin' || data?.role === 'teacher';
}

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {status, headers: {...cors, 'Content-Type': 'application/json'}});

async function stripe(path: string, key: string, init: {method: 'GET' | 'POST' | 'DELETE'; form?: Record<string, string>}) {
  const res = await fetch(`https://api.stripe.com/v1/${path}`, {
    method: init.method,
    headers: {Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded'},
    body: init.form ? new URLSearchParams(init.form) : undefined,
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body?.error?.message ?? `Stripe error ${res.status}`);
  return body;
}

Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', {headers: cors});
  if (req.method !== 'POST') return json({error: 'Use POST.'}, 405);

  const key = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
  if (!key) return json({error: 'Payments are not set up yet: STRIPE_SECRET_KEY is missing.'}, 503);
  if (!/^(sk|rk)_test_/.test(key)) return json({error: 'Only Stripe test keys are allowed for now.'}, 503);

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return json({error: 'Send JSON.'}, 400);
  }

  try {
    if (body.action === 'create') {
      const user = await userFrom(req);
      const r: CheckoutRequest = {
        item: body.item === 'extra' ? 'extra' : 'plan',
        id: String(body.id ?? ''),
        userId: user?.id,
        email: typeof body.email === 'string' && body.email ? body.email : (user?.email ?? undefined),
        studentId: typeof body.studentId === 'string' ? body.studentId : undefined,
        origin: String(body.origin ?? ''),
      };
      const built = checkoutParams(r);
      if ('error' in built) return json({error: built.error}, 400);
      const session = await stripe('checkout/sessions', key, {method: 'POST', form: built.params});
      return json({url: session.url, id: session.id});
    }

    if (body.action === 'status') {
      const id = String(body.sessionId ?? '');
      if (!/^cs_test_\w+$/.test(id)) return json({error: 'Not a test checkout.'}, 400);
      const s = await stripe(`checkout/sessions/${id}?expand[]=subscription`, key, {method: 'GET'});
      const itemId = s.metadata?.item_id;
      const name = PLANS.find(p => p.id === itemId)?.name ?? EXTRAS.find(e => e.id === itemId)?.name ?? itemId;
      const sub = s.subscription && typeof s.subscription === 'object' ? s.subscription : null;
      return json({
        id: s.id,
        status: s.status,
        paymentStatus: s.payment_status,
        mode: s.mode,
        item: s.metadata?.item,
        itemId,
        name,
        studentId: s.client_reference_id,
        email: s.customer_details?.email ?? null,
        amountTotal: s.amount_total,
        currency: s.currency,
        subscription: sub ? {id: sub.id, status: sub.status, trialEnd: sub.trial_end} : null,
      });
    }

    if (body.action === 'cancel' || body.action === 'resume') {
      const user = await userFrom(req);
      if (!user) return json({error: 'Sign in first.'}, 401);
      const {data: m} = await db.from('memberships').select('id, user_id, stripe_subscription_id').eq('id', String(body.membershipId ?? '')).maybeSingle();
      if (!m?.stripe_subscription_id) return json({error: 'No monthly payments to change.'}, 404);
      if (m.user_id !== user.id && !(await isAdmin(user.id))) return json({error: 'Not yours to change.'}, 403);
      // Cancel at the end of the paid time, so nobody loses what they paid for.
      // The webhook updates the membership when Stripe confirms.
      const sub = await stripe(`subscriptions/${m.stripe_subscription_id}`, key, {
        method: 'POST',
        form: {cancel_at_period_end: body.action === 'cancel' ? 'true' : 'false'},
      });
      return json({status: sub.status, cancelAtPeriodEnd: sub.cancel_at_period_end});
    }

    return json({error: 'Unknown action.'}, 400);
  } catch (e) {
    return json({error: e instanceof Error ? e.message : String(e)}, 502);
  }
});
