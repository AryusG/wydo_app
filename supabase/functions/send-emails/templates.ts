/**
 * Every email the app sends, in one place. Plain TypeScript with no imports,
 * so the same file runs in the app (the admin preview) and in the Supabase
 * Edge Function that sends them. The function keeps a copy:
 * supabase/functions/send-emails/templates.ts. Run `npm run sync:emails`
 * after editing this file; a test fails if the two drift apart.
 *
 * Every value from the data is escaped before it goes into the HTML.
 */

export const APP_URL = 'https://app.wydo.uk';

export type TemplateId = 'welcome' | 'receipt' | 'payment_failed' | 'recording_reviewed' | 'practice_reminder' | 'call_reminder';

/** What each template needs. Fields marked optional have a sensible fallback. */
export type TemplateData = {
  welcome: {name?: string};
  receipt: {name?: string; item: string; amount: string; date: string; receiptUrl?: string; isTrial?: boolean; trialEnds?: string};
  payment_failed: {name?: string; item: string; amount: string; updateUrl?: string};
  recording_reviewed: {name?: string; lesson: string; passed: boolean; note?: string; link?: string};
  practice_reminder: {name?: string; days: number; nextStep?: string; link?: string};
  call_reminder: {name?: string; title: string; when: string; meetUrl?: string};
};

export type Rendered = {subject: string; text: string; html: string};

/** Why someone gets each email. Receipts and account emails always go; the rest follow the student's settings. */
export const TEMPLATE_INFO: Record<TemplateId, {label: string; when: string; setting: 'always' | 'updates' | 'reminders'}> = {
  welcome: {label: 'Welcome', when: 'When someone makes an account.', setting: 'always'},
  receipt: {label: 'Receipt', when: 'When a payment or a trial starts.', setting: 'always'},
  payment_failed: {label: 'Payment failed', when: 'When a card is declined, so they can update it.', setting: 'always'},
  recording_reviewed: {label: 'Video reviewed', when: 'When you pass a recording or send it back.', setting: 'updates'},
  practice_reminder: {label: 'Practice reminder', when: 'After 3 days without opening the app, at most once a week.', setting: 'reminders'},
  call_reminder: {label: 'Call reminder', when: 'The day before a group or 1:1 call.', setting: 'reminders'},
};

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Only https links, and only from data we trust the shape of. Anything else falls back to the app. */
export function safeUrl(url: string | undefined, fallback = APP_URL): string {
  return url && /^https:\/\/[^\s<>"']+$/.test(url) ? url : fallback;
}

const hello = (name?: string) => (name && name.trim() ? `Hi ${name.trim().split(/\s+/)[0]},` : 'Hi there,');

type Part = {kind: 'p'; text: string} | {kind: 'button'; label: string; url: string} | {kind: 'quote'; text: string} | {kind: 'small'; text: string};

function build(subject: string, parts: Part[]): Rendered {
  const text = parts
    .map(p => (p.kind === 'button' ? `${p.label}: ${p.url}` : p.kind === 'quote' ? `"${p.text}"` : p.text))
    .concat(['', 'WYDO School', `${APP_URL}/settings to change which emails you get.`])
    .join('\n\n');

  const body = parts
    .map(p => {
      switch (p.kind) {
        case 'p':
          return `<p style="margin:0 0 16px;font-size:16px;line-height:24px;color:#1b1830">${escapeHtml(p.text)}</p>`;
        case 'small':
          return `<p style="margin:0 0 16px;font-size:14px;line-height:20px;color:#5b5873">${escapeHtml(p.text)}</p>`;
        case 'quote':
          return `<p style="margin:0 0 16px;padding:12px 16px;border-radius:8px;background:#f1eefc;font-size:16px;line-height:24px;color:#1b1830">${escapeHtml(p.text)}</p>`;
        case 'button':
          return `<p style="margin:8px 0 24px"><a href="${escapeHtml(p.url)}" style="display:inline-block;padding:12px 20px;border-radius:999px;background:#351eca;color:#ffffff;font-size:16px;font-weight:600;text-decoration:none">${escapeHtml(p.label)}</a></p>`;
      }
    })
    .join('');

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title></head>
<body style="margin:0;padding:0;background:#f7f6fb;font-family:Inter,-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f7f6fb"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px"><tr><td style="padding:32px">
<p style="margin:0 0 24px;font-size:14px;font-weight:700;letter-spacing:.04em;color:#351eca">WYDO SCHOOL</p>
${body}
</td></tr></table>
<p style="margin:16px 0 0;font-size:12px;line-height:18px;color:#8a879c">WYDO School · <a href="${APP_URL}/settings" style="color:#8a879c">Change which emails you get</a></p>
</td></tr></table></body></html>`;

  return {subject, text, html};
}

export function render<T extends TemplateId>(template: T, data: TemplateData[T]): Rendered {
  const d = data as TemplateData[TemplateId] & Record<string, unknown>;
  switch (template) {
    case 'welcome': {
      return build('Welcome to WYDO School', [
        {kind: 'p', text: hello(d.name as string)},
        {kind: 'p', text: "You're in. Start by trying the piece you want to play. If a part feels hard, the guide will help you find what to work on."},
        {kind: 'button', label: 'Open the app', url: APP_URL},
        {kind: 'small', text: 'Reply to this email if you get stuck. A real person reads it.'},
      ]);
    }
    case 'receipt': {
      const r = data as TemplateData['receipt'];
      const parts: Part[] = [
        {kind: 'p', text: hello(r.name)},
        r.isTrial
          ? {kind: 'p', text: `Your trial of ${r.item} has started.${r.trialEnds ? ` You won't be charged until ${r.trialEnds}, and you can cancel before then.` : ''}`}
          : {kind: 'p', text: `Thanks for your payment of ${r.amount} for ${r.item} on ${r.date}.`},
      ];
      if (r.isTrial) parts.push({kind: 'small', text: `After the trial: ${r.amount}.`});
      if (r.receiptUrl) parts.push({kind: 'button', label: 'View receipt', url: safeUrl(r.receiptUrl)});
      parts.push({kind: 'small', text: 'Keep this email for your records.'});
      return build(r.isTrial ? `Your ${r.item} trial has started` : `Receipt for ${r.item}`, parts);
    }
    case 'payment_failed': {
      const f = data as TemplateData['payment_failed'];
      return build(`Your payment for ${f.item} didn't go through`, [
        {kind: 'p', text: hello(f.name)},
        {kind: 'p', text: `We couldn't take ${f.amount} for ${f.item}. This usually means the card has expired or the bank declined it.`},
        {kind: 'button', label: 'Update card', url: safeUrl(f.updateUrl, `${APP_URL}/settings`)},
        {kind: 'small', text: "We'll try again in a few days. Your access stays on while you sort it out."},
      ]);
    }
    case 'recording_reviewed': {
      const v = data as TemplateData['recording_reviewed'];
      const parts: Part[] = [
        {kind: 'p', text: hello(v.name)},
        {kind: 'p', text: v.passed ? `Your recording of ${v.lesson} passed. Well done!` : `Your recording of ${v.lesson} has been reviewed. It's not there yet, but you're close.`},
      ];
      if (v.note) parts.push({kind: 'quote', text: v.note});
      if (!v.passed) parts.push({kind: 'small', text: 'Have a look at the note, practise the part it mentions, then record it again.'});
      parts.push({kind: 'button', label: v.passed ? 'See what’s next' : 'Watch and try again', url: safeUrl(v.link)});
      return build(v.passed ? `Passed: ${v.lesson}` : `Your ${v.lesson} recording has a note`, parts);
    }
    case 'practice_reminder': {
      const p = data as TemplateData['practice_reminder'];
      return build('Ten minutes on the cello today?', [
        {kind: 'p', text: hello(p.name)},
        {kind: 'p', text: `It's been ${p.days} days since you last practised. A short session today keeps it in your hands.`},
        ...(p.nextStep ? [{kind: 'quote', text: `Up next: ${p.nextStep}`} as Part] : []),
        {kind: 'button', label: 'Pick up where you left off', url: safeUrl(p.link)},
      ]);
    }
    case 'call_reminder': {
      const c = data as TemplateData['call_reminder'];
      return build(`Tomorrow: ${c.title}`, [
        {kind: 'p', text: hello(c.name)},
        {kind: 'p', text: `${c.title} is on ${c.when}.`},
        {kind: 'button', label: c.meetUrl ? 'Join on Google Meet' : 'See the calendar', url: safeUrl(c.meetUrl, `${APP_URL}/calendar`)},
        {kind: 'small', text: 'Have your cello tuned and ready a few minutes early.'},
      ]);
    }
  }
  throw new Error(`Unknown email template: ${String(template)}`);
}

/** Example data for the admin preview and the tests. */
export const SAMPLE_DATA: {[T in TemplateId]: TemplateData[T]} = {
  welcome: {name: 'Mia Chen'},
  receipt: {name: 'Mia Chen', item: '12-week challenge', amount: '£450.00', date: '21 Dec 2026', isTrial: true, trialEnds: '4 Jan 2027'},
  payment_failed: {name: 'Mia Chen', item: 'Monthly plan', amount: '£39.00'},
  recording_reviewed: {name: 'Mia Chen', lesson: 'Tarantella, bars 9-16', passed: false, note: 'Lovely tone. Keep the bow closer to the bridge in bar 12.'},
  practice_reminder: {name: 'Mia Chen', days: 3, nextStep: 'Fourth-position shifts'},
  call_reminder: {name: 'Mia Chen', title: 'Group call', when: 'Tue 22 Dec, 7:00 pm (London)', meetUrl: 'https://meet.google.com/abc-defg-hij'},
};
