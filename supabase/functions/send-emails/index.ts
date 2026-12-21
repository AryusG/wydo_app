// send-emails: drains public.email_outbox.
//
// Called every minute by pg_cron (see migration 0009) with the header
// x-cron-secret. It claims a batch of due emails, renders each one from
// templates.ts and, depending on EMAIL_MODE:
//   log        (default) renders and marks it "logged". Nothing is sent.
//   allowlist  sends only to addresses in EMAIL_ALLOWLIST; the rest are "skipped".
//   live       sends to everyone.
// Sending uses Resend (RESEND_API_KEY). Without a key, nothing is ever sent.
//
// Secrets (Edge Functions > Secrets): EMAIL_CRON_SECRET (required),
// EMAIL_MODE, EMAIL_ALLOWLIST (comma-separated), EMAIL_FROM, RESEND_API_KEY.
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase.

import {createClient} from 'npm:@supabase/supabase-js@2';
import {render, type TemplateId} from './templates.ts';

type Mode = 'log' | 'allowlist' | 'live';

const env = (k: string) => Deno.env.get(k)?.trim() || undefined;
const MODE: Mode = (['log', 'allowlist', 'live'] as const).find(m => m === env('EMAIL_MODE')) ?? 'log';
const FROM = env('EMAIL_FROM') ?? 'WYDO School <hello@wydo.uk>';
const ALLOWLIST = new Set((env('EMAIL_ALLOWLIST') ?? '').split(',').map(s => s.trim().toLowerCase()).filter(Boolean));
const RESEND_KEY = env('RESEND_API_KEY');
const SECRET = env('EMAIL_CRON_SECRET');
const MAX_ATTEMPTS = 5;

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {auth: {persistSession: false}});

type Row = {id: string; to_email: string; template: TemplateId; data: Record<string, unknown>; attempts: number};

/** Constant-time compare, so the secret can't be guessed a character at a time. */
function sameSecret(a: string, b: string): boolean {
  const x = new TextEncoder().encode(a);
  const y = new TextEncoder().encode(b);
  let diff = x.length ^ y.length;
  for (let i = 0; i < Math.max(x.length, y.length); i++) diff |= (x[i] ?? 0) ^ (y[i] ?? 0);
  return diff === 0;
}

async function sendWithResend(row: Row, subject: string, html: string, text: string): Promise<string> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${RESEND_KEY}`,
      'Content-Type': 'application/json',
      // Resend drops a repeat with the same key, so a retry never sends twice.
      'Idempotency-Key': row.id,
    },
    body: JSON.stringify({from: FROM, to: [row.to_email], subject, html, text}),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(body as {message?: string}).message ?? 'error'}`);
  return (body as {id?: string}).id ?? '';
}

async function handle(row: Row) {
  let subject: string | null = null;
  try {
    const email = render(row.template, row.data as never);
    subject = email.subject;
    const mayGo = MODE === 'live' || (MODE === 'allowlist' && ALLOWLIST.has(row.to_email.toLowerCase()));
    if (!mayGo || !RESEND_KEY) {
      const status = MODE === 'allowlist' && RESEND_KEY ? 'skipped' : 'logged';
      await db.from('email_outbox').update({status, subject, sent_at: new Date().toISOString(), error: null}).eq('id', row.id);
      return status;
    }
    const providerId = await sendWithResend(row, email.subject, email.html, email.text);
    await db.from('email_outbox').update({status: 'sent', subject, provider_id: providerId, sent_at: new Date().toISOString(), error: null}).eq('id', row.id);
    return 'sent';
  } catch (e) {
    const giveUp = row.attempts >= MAX_ATTEMPTS;
    // Back off: 2, 4, 8, 16 minutes.
    const retryAt = new Date(Date.now() + 2 ** row.attempts * 60_000).toISOString();
    await db
      .from('email_outbox')
      .update({status: giveUp ? 'failed' : 'queued', subject, error: String((e as Error).message ?? e).slice(0, 500), send_after: retryAt})
      .eq('id', row.id);
    return giveUp ? 'failed' : 'retry';
  }
}

Deno.serve(async req => {
  if (!SECRET || !sameSecret(req.headers.get('x-cron-secret') ?? '', SECRET)) {
    return new Response('Forbidden', {status: 403});
  }
  const {data, error} = await db.rpc('claim_emails', {p_limit: 20});
  if (error) return Response.json({error: error.message}, {status: 500});
  const results: Record<string, number> = {};
  for (const row of (data ?? []) as Row[]) {
    const r = await handle(row);
    results[r] = (results[r] ?? 0) + 1;
  }
  return Response.json({mode: MODE, hasProvider: Boolean(RESEND_KEY), ...results});
});
