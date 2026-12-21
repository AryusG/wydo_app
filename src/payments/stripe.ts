import {supabase} from '../lib/supabase';
import type {CheckoutRequest} from './catalog';

/**
 * Talks to the stripe-checkout Edge Function on Supabase. The browser only
 * ever holds the publishable key; the secret key lives on the server.
 */
const base = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;
export const isStripeTestMode = String(import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY ?? '').startsWith('pk_test_');

export type CheckoutStatus = {
  id: string;
  status: 'open' | 'complete' | 'expired';
  paymentStatus: 'paid' | 'unpaid' | 'no_payment_required';
  mode: 'payment' | 'subscription';
  item: 'plan' | 'extra';
  itemId: string;
  name: string;
  studentId: string | null;
  email: string | null;
  amountTotal: number;
  currency: string;
  subscription: {id: string; status: string; trialEnd: number | null} | null;
};

async function call<T>(body: Record<string, unknown>): Promise<T> {
  if (!base) throw new Error('Payments are not connected in this build.');
  // Signed in: send the user's token so the payment is tagged with their account.
  const session = supabase ? (await supabase.auth.getSession()).data.session : null;
  const auth: Record<string, string> = session?.access_token ? {Authorization: `Bearer ${session.access_token}`} : {};
  const res = await fetch(`${base}/functions/v1/stripe-checkout`, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', ...(key ? {apikey: key} : {}), ...auth} as Record<string, string>,
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({error: `Payment server error ${res.status}`}));
  if (!res.ok || data.error) throw new Error(data.error ?? `Payment server error ${res.status}`);
  return data as T;
}

/** Stops the monthly payments at the end of the paid time (or starts them again). Owner or admin only. */
export function setMonthlyPayments(membershipId: string, isOn: boolean): Promise<{status: string; cancelAtPeriodEnd: boolean}> {
  return call({action: isOn ? 'resume' : 'cancel', membershipId});
}

/** Makes a Stripe Checkout Session and returns its URL to send the buyer to. */
export async function startCheckout(req: Omit<CheckoutRequest, 'origin'>): Promise<string> {
  const {url} = await call<{url: string}>({action: 'create', ...req, origin: window.location.origin});
  return url;
}

export function checkoutStatus(sessionId: string): Promise<CheckoutStatus> {
  return call<CheckoutStatus>({action: 'status', sessionId});
}
