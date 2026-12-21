// Stripe webhook signature check, with WebCrypto only (works in Deno and Node).

export async function hmacHex(secret: string, payload: string): Promise<string> {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), {name: 'HMAC', hash: 'SHA-256'}, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', k, new TextEncoder().encode(payload));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('');
}

function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

/** Stripe's signature check: t=timestamp,v1=hex(HMAC(secret, `${t}.${body}`)), within 5 minutes. */
export async function verify(header: string, body: string, secret: string, now = Date.now()): Promise<boolean> {
  const parts = header.split(',').map(p => p.split('=') as [string, string]);
  const t = parts.find(([k]) => k === 't')?.[1];
  const sigs = parts.filter(([k]) => k === 'v1').map(([, v]) => v);
  if (!t || !sigs.length || Math.abs(now / 1000 - Number(t)) > 300) return false;
  const want = await hmacHex(secret, `${t}.${body}`);
  return sigs.some(s => safeEqual(s, want));
}

